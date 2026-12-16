// Serveur de l'application : comptes clients (email + mot de passe), sessions, et espace privé de chaque client.
//
// Sécurité :
//  - mots de passe hachés avec scrypt (sel aléatoire par compte), jamais stockés en clair ;
//  - session = jeton aléatoire de 256 bits dans un cookie HttpOnly / SameSite=Lax (Secure en production),
//    seule son empreinte SHA-256 est gardée en base ;
//  - limitation des tentatives de connexion (par adresse IP et par email) ;
//  - les requêtes qui modifient quelque chose exigent l'en-tête X-Requested-With (protection CSRF) ;
//  - chaque requête de données est limitée au compte connecté : un client ne peut pas lire l'espace d'un autre ;
//  - lien « mot de passe oublié » à usage unique, valable 1 heure.

import express from 'express';
import Database from 'better-sqlite3';
import nodemailer from 'nodemailer';
import Anthropic from '@anthropic-ai/sdk';
import { DOCS, consigne } from '../src/documents.js';
import { FORMULES_JETON, PACKS, TVA, prixPack } from '../src/data.js';
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash, createHmac, createCipheriv, createDecipheriv } from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const scrypt = promisify(scryptCb);
const ici = path.dirname(fileURLToPath(import.meta.url));
const PROD = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;
const URL_APP = process.env.URL_APP || process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`;
const FICHIER_BASE = process.env.BASE_DONNEES || path.join(ici, '..', 'donnees', 'facturation.sqlite');
const DUREE_SESSION = 30 * 24 * 3600 * 1000;
const DUREE_RESET = 3600 * 1000;
const MDP_MIN = 10;
// Comptes gestionnaires (vous) : ils voient les dossiers complets de tous les garages partenaires et leur écrivent.
const GESTIONNAIRES = new Set((process.env.GESTIONNAIRES || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean));
const estGestionnaire = (email) => GESTIONNAIRES.has(String(email).toLowerCase());
const MSG_MAX = 4000;

// ---------- Base de données ----------
fs.mkdirSync(path.dirname(FICHIER_BASE), { recursive: true });
const db = new Database(FICHIER_BASE);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS comptes (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    hash TEXT NOT NULL,
    cree_le INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    jeton TEXT PRIMARY KEY,
    compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
    expire INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS reinitialisations (
    jeton TEXT PRIMARY KEY,
    compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
    expire INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS espaces (
    compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
    cle TEXT NOT NULL,
    valeur TEXT NOT NULL,
    PRIMARY KEY (compte, cle)
  );
  CREATE TABLE IF NOT EXISTS dossiers (
    compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    valeur TEXT NOT NULL,
    PRIMARY KEY (compte, id)
  );
  -- Achats de jetons payés (Stripe) : une ligne par paiement, jamais crédité deux fois
  CREATE TABLE IF NOT EXISTS paiements (
    session TEXT PRIMARY KEY,
    compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
    formule TEXT NOT NULL,
    qte INTEGER NOT NULL,
    montant_ht REAL NOT NULL,
    montant_ttc REAL NOT NULL,
    date INTEGER NOT NULL
  );
  -- Dossiers déjà ouverts par le gestionnaire (badge « Nouveau »)
  CREATE TABLE IF NOT EXISTS dossiers_vus (
    compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
    dossier TEXT NOT NULL,
    PRIMARY KEY (compte, dossier)
  );
  -- Agenda : poses et rendez-vous clients du garage
  CREATE TABLE IF NOT EXISTS rdv (
    compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    valeur TEXT NOT NULL,
    PRIMARY KEY (compte, id)
  );
  -- Connexion Google Agenda (jeton de renouvellement chiffré) et correspondance rdv → événement Google
  CREATE TABLE IF NOT EXISTS google (
    compte TEXT PRIMARY KEY REFERENCES comptes(id) ON DELETE CASCADE,
    refresh TEXT NOT NULL,
    email TEXT,
    connecte_le INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS google_evenements (
    compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
    rdv TEXT NOT NULL,
    evenement TEXT NOT NULL,
    PRIMARY KEY (compte, rdv)
  );
  CREATE TABLE IF NOT EXISTS google_etats (
    etat TEXT PRIMARY KEY,
    compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
    expire INTEGER NOT NULL
  );
  -- Discussion entre le garage (compte) et le gestionnaire, un fil par dossier
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
    dossier TEXT NOT NULL,
    auteur TEXT NOT NULL CHECK (auteur IN ('garage', 'gestion')),
    nom TEXT NOT NULL,
    texte TEXT NOT NULL,
    auto INTEGER NOT NULL DEFAULT 0,
    date INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS messages_fil ON messages (compte, dossier, id);
  -- Dernier message lu, par fil et par côté
  CREATE TABLE IF NOT EXISTS lectures (
    compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
    dossier TEXT NOT NULL,
    cote TEXT NOT NULL,
    dernier INTEGER NOT NULL,
    PRIMARY KEY (compte, dossier, cote)
  );
`);

// Colonne ajoutée après coup : compte suspendu par le gestionnaire
if (!db.prepare('PRAGMA table_info(comptes)').all().some((c) => c.name === 'bloque')) {
  db.exec('ALTER TABLE comptes ADD COLUMN bloque INTEGER NOT NULL DEFAULT 0');
}

// ---------- Outils de sécurité ----------
const empreinte = (s) => createHash('sha256').update(s).digest('hex');
const jetonAleatoire = () => randomBytes(32).toString('base64url');

async function hacher(mdp) {
  const sel = randomBytes(16);
  const cle = await scrypt(mdp.normalize('NFKC'), sel, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `scrypt$32768$8$1$${sel.toString('base64')}$${cle.toString('base64')}`;
}
async function verifier(mdp, stocke) {
  const [, N, r, p, sel, cle] = stocke.split('$');
  const attendu = Buffer.from(cle, 'base64');
  const calcule = await scrypt(mdp.normalize('NFKC'), Buffer.from(sel, 'base64'), attendu.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024,
  });
  return timingSafeEqual(attendu, calcule);
}
// Hachage fictif pour que « email inconnu » et « mauvais mot de passe » prennent le même temps.
const HASH_LEURRE = await hacher(randomBytes(16).toString('hex'));

// Compte(s) gestionnaire créé(s) au démarrage avec ADMIN_MOT_DE_PASSE : personne d'autre ne peut s'inscrire avec ces adresses.
for (const email of GESTIONNAIRES) {
  if (db.prepare('SELECT 1 FROM comptes WHERE email = ?').get(email)) continue;
  const mdp = process.env.ADMIN_MOT_DE_PASSE || '';
  if (mdp.length < MDP_MIN) {
    console.warn(`[gestion] compte ${email} absent : définissez ADMIN_MOT_DE_PASSE (au moins ${MDP_MIN} caractères) pour le créer.`);
    continue;
  }
  db.prepare('INSERT INTO comptes (id, email, hash, cree_le) VALUES (?, ?, ?, ?)').run(jetonAleatoire(), email, await hacher(mdp), Date.now());
  console.log(`[gestion] compte gestionnaire créé : ${email}`);
}

const emailValide = (e) => typeof e === 'string' && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const mdpValide = (m) => typeof m === 'string' && m.length >= MDP_MIN && m.length <= 200;

// Limiteur simple en mémoire : n essais par fenêtre de temps et par clé.
function limiteur(max, fenetre) {
  const essais = new Map();
  setInterval(() => { const t = Date.now(); for (const [k, v] of essais) if (v.fin < t) essais.delete(k); }, 60000).unref();
  return {
    bloque(cle) { const v = essais.get(cle); return v && v.fin > Date.now() && v.n >= max; },
    echec(cle) {
      const t = Date.now(); const v = essais.get(cle);
      if (!v || v.fin < t) essais.set(cle, { n: 1, fin: t + fenetre }); else v.n++;
    },
    effacer(cle) { essais.delete(cle); },
  };
}
const limiteIP = limiteur(20, 15 * 60000);
const limiteEmail = limiteur(5, 15 * 60000);
const limiteInscription = limiteur(10, 60 * 60000);
const limiteOubli = limiteur(5, 60 * 60000);

// ---------- Envoi d'emails (mot de passe oublié) ----------
const courrier = process.env.SMTP_HOTE
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOTE,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_UTILISATEUR, pass: process.env.SMTP_MOT_DE_PASSE },
    })
  : null;

async function envoyerLienReset(email, lien) {
  if (!courrier) {
    // Sans serveur d'email configuré (en local), le lien s'affiche dans la console du serveur.
    console.log(`[mot de passe oublié] ${email} → ${lien}`);
    return;
  }
  await courrier.sendMail({
    from: process.env.SMTP_EXPEDITEUR || process.env.SMTP_UTILISATEUR,
    to: email,
    subject: 'Réinitialisation de votre mot de passe',
    text: `Bonjour,\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable 1 heure) :\n${lien}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.`,
  });
}

// ---------- Sessions ----------
const COOKIE = PROD ? '__Host-session' : 'session';

function ouvrirSession(res, compte) {
  const jeton = jetonAleatoire();
  db.prepare('INSERT INTO sessions (jeton, compte, expire) VALUES (?, ?, ?)').run(empreinte(jeton), compte, Date.now() + DUREE_SESSION);
  res.cookie(COOKIE, jeton, { httpOnly: true, secure: PROD, sameSite: 'lax', path: '/', maxAge: DUREE_SESSION });
}

function lireCookie(req) {
  const brut = req.headers.cookie || '';
  for (const part of brut.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return decodeURIComponent(v.join('='));
  }
  return null;
}

function sessionCourante(req) {
  const jeton = lireCookie(req);
  if (!jeton) return null;
  const s = db.prepare(
    'SELECT s.jeton, s.expire, c.id, c.email, c.bloque FROM sessions s JOIN comptes c ON c.id = s.compte WHERE s.jeton = ?'
  ).get(empreinte(jeton));
  if (!s) return null;
  if (s.bloque) return null; // compte suspendu
  if (s.expire < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE jeton = ?').run(s.jeton);
    return null;
  }
  return s;
}

const exigerConnexion = (req, res, next) => {
  const s = sessionCourante(req);
  if (!s) return res.status(401).json({ erreur: 'Non connecté.' });
  req.compte = s;
  next();
};

// ---------- Application ----------
const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      "font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; " +
      "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  });
  if (PROD) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// Webhook Stripe : corps brut (pour vérifier la signature), avant le reste de l'API.
function signatureStripeValide(brut, entete, secret) {
  const parts = Object.fromEntries(String(entete || '').split(',').map((x) => x.split('=')).filter((x) => x.length === 2).map(([k, v]) => [k.trim(), v]));
  const v1 = String(entete || '').split(',').filter((x) => x.trim().startsWith('v1=')).map((x) => x.trim().slice(3));
  const t = Number(parts.t);
  if (!t || !v1.length || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const attendu = Buffer.from(createHmac('sha256', secret).update(`${t}.`).update(brut).digest('hex'));
  return v1.some((sig) => sig.length === attendu.length && timingSafeEqual(Buffer.from(sig), attendu));
}
app.post('/api/stripe/webhook', express.raw({ type: '*/*', limit: '1mb' }), (req, res) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !signatureStripeValide(req.body, req.get('Stripe-Signature'), secret)) return res.status(400).send('signature invalide');
  let ev;
  try { ev = JSON.parse(req.body.toString('utf8')); } catch { return res.status(400).send('json'); }
  if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type)) {
    try { crediterSession(ev.data.object); } catch (e) { console.error('Stripe (webhook) :', e.message); return res.status(500).send('erreur'); }
  }
  res.json({ recu: true });
});

// Le scan reçoit des photos ou des PDF : il a droit à des requêtes plus grosses que le reste.
const jsonPetit = express.json({ limit: '3mb' });
const jsonScan = express.json({ limit: '30mb' });
app.use('/api', (req, res, next) => (req.path === '/scan' ? jsonScan : jsonPetit)(req, res, next));

// Protection CSRF : un autre site ne peut pas envoyer cet en-tête sans autorisation CORS (que nous ne donnons pas).
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && req.get('X-Requested-With') !== 'facturation') {
    return res.status(403).json({ erreur: 'Requête refusée.' });
  }
  res.set('Cache-Control', 'no-store');
  next();
});

const ip = (req) => req.ip || 'inconnu';

app.post('/api/inscription', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const mdp = req.body?.motDePasse;
  if (limiteInscription.bloque(ip(req))) return res.status(429).json({ erreur: 'Trop de tentatives. Réessayez plus tard.' });
  limiteInscription.echec(ip(req));
  if (!emailValide(email)) return res.status(400).json({ erreur: 'Adresse email invalide.' });
  if (!mdpValide(mdp)) return res.status(400).json({ erreur: `Le mot de passe doit faire au moins ${MDP_MIN} caractères.` });
  if (estGestionnaire(email)) return res.status(403).json({ erreur: 'Cette adresse est réservée. Connectez-vous avec le mot de passe défini sur le serveur.' });
  if (db.prepare('SELECT 1 FROM comptes WHERE email = ?').get(email)) {
    return res.status(409).json({ erreur: 'Un compte existe déjà avec cette adresse. Connectez-vous ou utilisez « Mot de passe oublié ».' });
  }
  const id = jetonAleatoire();
  db.prepare('INSERT INTO comptes (id, email, hash, cree_le) VALUES (?, ?, ?, ?)').run(id, email, await hacher(mdp), Date.now());
  for (const [formule, qte] of JETONS_OFFERTS) mouvementJetons(id, formule, qte, { type: 'offert' });
  ouvrirSession(res, id);
  res.status(201).json({ compte: { id, email, gestionnaire: estGestionnaire(email) } });
});

app.post('/api/connexion', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const mdp = String(req.body?.motDePasse || '');
  if (limiteIP.bloque(ip(req)) || limiteEmail.bloque(email)) {
    return res.status(429).json({ erreur: 'Trop de tentatives. Patientez 15 minutes avant de réessayer.' });
  }
  const c = db.prepare('SELECT id, email, hash FROM comptes WHERE email = ?').get(email);
  const ok = await verifier(mdp, c ? c.hash : HASH_LEURRE);
  if (!c || !ok) {
    limiteIP.echec(ip(req));
    limiteEmail.echec(email);
    return res.status(401).json({ erreur: 'Email ou mot de passe incorrect.' });
  }
  limiteEmail.effacer(email);
  if (db.prepare('SELECT bloque FROM comptes WHERE id = ?').get(c.id).bloque) {
    return res.status(403).json({ erreur: 'Ce compte est suspendu. Contactez votre gestionnaire.' });
  }
  ouvrirSession(res, c.id);
  res.json({ compte: { id: c.id, email: c.email, gestionnaire: estGestionnaire(c.email) } });
});

app.post('/api/deconnexion', (req, res) => {
  const jeton = lireCookie(req);
  if (jeton) db.prepare('DELETE FROM sessions WHERE jeton = ?').run(empreinte(jeton));
  res.clearCookie(COOKIE, { httpOnly: true, secure: PROD, sameSite: 'lax', path: '/' });
  res.json({ ok: true });
});

app.get('/api/moi', exigerConnexion, (req, res) => {
  res.json({ compte: { id: req.compte.id, email: req.compte.email, gestionnaire: estGestionnaire(req.compte.email) } });
});

app.post('/api/mot-de-passe', exigerConnexion, async (req, res) => {
  const { ancien, nouveau } = req.body || {};
  const c = db.prepare('SELECT hash FROM comptes WHERE id = ?').get(req.compte.id);
  if (!(await verifier(String(ancien || ''), c.hash))) return res.status(400).json({ erreur: 'Mot de passe actuel incorrect.' });
  if (!mdpValide(nouveau)) return res.status(400).json({ erreur: `Le nouveau mot de passe doit faire au moins ${MDP_MIN} caractères.` });
  db.prepare('UPDATE comptes SET hash = ? WHERE id = ?').run(await hacher(nouveau), req.compte.id);
  // Déconnecte les autres appareils, garde cette session.
  db.prepare('DELETE FROM sessions WHERE compte = ? AND jeton != ?').run(req.compte.id, req.compte.jeton);
  res.json({ ok: true });
});

app.post('/api/mot-de-passe-oublie', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const reponse = { ok: true, message: 'Si un compte existe avec cette adresse, un lien de réinitialisation vient de lui être envoyé.' };
  if (limiteOubli.bloque(ip(req)) || limiteOubli.bloque(email)) return res.json(reponse);
  limiteOubli.echec(ip(req));
  limiteOubli.echec(email);
  const c = db.prepare('SELECT id, email FROM comptes WHERE email = ?').get(email);
  if (c) {
    const jeton = jetonAleatoire();
    db.prepare('DELETE FROM reinitialisations WHERE compte = ?').run(c.id);
    db.prepare('INSERT INTO reinitialisations (jeton, compte, expire) VALUES (?, ?, ?)').run(empreinte(jeton), c.id, Date.now() + DUREE_RESET);
    try {
      await envoyerLienReset(c.email, `${URL_APP}/?reinitialiser=${jeton}`);
    } catch (e) {
      console.error("Envoi de l'email impossible :", e.message);
    }
  }
  res.json(reponse); // Même réponse que le compte existe ou non.
});

app.post('/api/reinitialiser', async (req, res) => {
  const { jeton, nouveau } = req.body || {};
  if (!mdpValide(nouveau)) return res.status(400).json({ erreur: `Le mot de passe doit faire au moins ${MDP_MIN} caractères.` });
  const r = db.prepare('SELECT jeton, compte, expire FROM reinitialisations WHERE jeton = ?').get(empreinte(String(jeton || '')));
  if (!r || r.expire < Date.now()) return res.status(400).json({ erreur: 'Ce lien est invalide ou a expiré. Refaites une demande.' });
  db.prepare('DELETE FROM reinitialisations WHERE jeton = ?').run(r.jeton);
  db.prepare('UPDATE comptes SET hash = ? WHERE id = ?').run(await hacher(nouveau), r.compte);
  db.prepare('DELETE FROM sessions WHERE compte = ?').run(r.compte); // déconnecte tous les appareils
  ouvrirSession(res, r.compte);
  res.json({ ok: true });
});

// ---------- Espace privé du compte connecté ----------
const CLES = new Set(['parametres']); // les jetons ne sont modifiés que par le serveur

// ---------- Jetons (gérés uniquement par le serveur) ----------
const JETONS_VIDES = () => ({ soldes: { simple: 0, complet: 0 }, historique: [] });
const lireJetons = (compte) => {
  const l = db.prepare("SELECT valeur FROM espaces WHERE compte = ? AND cle = 'jetons'").get(compte);
  const j = l ? JSON.parse(l.valeur) : JETONS_VIDES();
  return { soldes: { simple: 0, complet: 0, ...j.soldes }, historique: j.historique || [] };
};
// Ajoute (ou retire) des jetons ; renvoie le nouveau portefeuille, ou null si le solde ne suffit pas.
const mouvementJetons = db.transaction((compte, formule, qte, extra = {}) => {
  const j = lireJetons(compte);
  const solde = (j.soldes[formule] || 0) + qte;
  if (solde < 0) return null;
  j.soldes[formule] = solde;
  j.historique.push({ date: new Date().toISOString(), formule, qte, ...extra });
  if (j.historique.length > 500) j.historique = j.historique.slice(-500);
  db.prepare("INSERT INTO espaces (compte, cle, valeur) VALUES (?, 'jetons', ?) ON CONFLICT(compte, cle) DO UPDATE SET valeur = excluded.valeur")
    .run(compte, JSON.stringify(j));
  return j;
});
// Jetons offerts à l'inscription, ex. JETONS_OFFERTS=simple:2,complet:1
const JETONS_OFFERTS = (process.env.JETONS_OFFERTS || '').split(',')
  .map((x) => x.trim().split(':')).filter(([f, n]) => FORMULES_JETON[f] && Number(n) > 0).map(([f, n]) => [f, Math.min(1000, Math.floor(Number(n)))]);
const MAX_ESSAIS = 5;
const idDossierValide = (id) => typeof id === 'string' && /^[\w-]{1,64}$/.test(id);

app.get('/api/espace', exigerConnexion, (req, res) => {
  const lignes = db.prepare('SELECT cle, valeur FROM espaces WHERE compte = ?').all(req.compte.id);
  const espace = Object.fromEntries(lignes.map((l) => [l.cle, JSON.parse(l.valeur)]));
  const dossiers = db.prepare('SELECT valeur FROM dossiers WHERE compte = ?').all(req.compte.id).map((l) => JSON.parse(l.valeur));
  const rdv = db.prepare('SELECT valeur FROM rdv WHERE compte = ?').all(req.compte.id).map((l) => JSON.parse(l.valeur));
  res.json({ parametres: espace.parametres || null, jetons: lireJetons(req.compte.id), dossiers, rdv });
});

app.put('/api/espace/:cle', exigerConnexion, (req, res) => {
  if (req.params.cle === 'jetons') return res.json({ ok: true, ignore: true }); // le solde se change par un achat, pas par la page
  if (!CLES.has(req.params.cle)) return res.status(404).json({ erreur: 'Inconnu.' });
  db.prepare('INSERT INTO espaces (compte, cle, valeur) VALUES (?, ?, ?) ON CONFLICT(compte, cle) DO UPDATE SET valeur = excluded.valeur')
    .run(req.compte.id, req.params.cle, JSON.stringify(req.body));
  res.json({ ok: true });
});

// Étapes que le gestionnaire peut faire avancer lui-même (80 % et 100 %)
const CHAMPS_GESTION = ['statut', 'envoiAssurance', 'paiement', 'majGestion', 'etapeForcee'];
const lireDossier = (compte, id) => {
  const l = db.prepare('SELECT valeur FROM dossiers WHERE compte = ? AND id = ?').get(compte, id);
  return l ? JSON.parse(l.valeur) : null;
};
const ecrireDossier = (compte, f) =>
  db.prepare('INSERT INTO dossiers (compte, id, valeur) VALUES (?, ?, ?) ON CONFLICT(compte, id) DO UPDATE SET valeur = excluded.valeur')
    .run(compte, f.id, JSON.stringify(f));

app.put('/api/dossiers/:id', exigerConnexion, (req, res) => {
  if (!idDossierValide(req.params.id) || req.body?.id !== req.params.id) return res.status(400).json({ erreur: 'Dossier invalide.' });
  const f = req.body;
  // Si le gestionnaire a fait avancer le dossier depuis la dernière lecture du garage, sa mise à jour l'emporte.
  const actuel = lireDossier(req.compte.id, f.id);
  if (!actuel) {
    // Nouveau dossier : il consomme un jeton de sa formule (sauf dossier d'essai, limité à quelques-uns).
    if (!FORMULES_JETON[f.formule]) return res.status(400).json({ erreur: 'Formule manquante.' });
    if (f.essai) {
      const n = db.prepare('SELECT valeur FROM dossiers WHERE compte = ?').all(req.compte.id).filter((l) => JSON.parse(l.valeur).essai).length;
      if (n >= MAX_ESSAIS) return res.status(400).json({ erreur: `${MAX_ESSAIS} dossiers d'essai au maximum.` });
    } else {
      const creer = db.transaction(() => {
        const j = mouvementJetons(req.compte.id, f.formule, -1, { type: 'utilisation', facture: f.id });
        if (!j) return false;
        ecrireDossier(req.compte.id, f);
        return true;
      });
      if (!creer()) return res.status(402).json({ erreur: `Plus de jeton « ${FORMULES_JETON[f.formule].court} ». Achetez-en pour créer ce dossier.` });
      if (f.formule === 'complet') prevenirNouveauDossier(req.compte.id, f);
      return res.json({ ok: true, jetons: lireJetons(req.compte.id) });
    }
  } else {
    // La formule et le caractère « essai » ne changent plus après la création.
    f.formule = actuel.formule;
    if (actuel.essai) f.essai = true;
    else delete f.essai;
  }
  if (actuel?.majGestion && (f.majGestion || 0) < actuel.majGestion) {
    for (const k of CHAMPS_GESTION) {
      if (actuel[k] === undefined) delete f[k];
      else f[k] = actuel[k];
    }
  }
  ecrireDossier(req.compte.id, f);
  res.json({ ok: true });
});

app.delete('/api/dossiers/:id', exigerConnexion, (req, res) => {
  db.prepare('DELETE FROM dossiers WHERE compte = ? AND id = ?').run(req.compte.id, req.params.id);
  db.prepare('DELETE FROM messages WHERE compte = ? AND dossier = ?').run(req.compte.id, req.params.id);
  db.prepare('DELETE FROM lectures WHERE compte = ? AND dossier = ?').run(req.compte.id, req.params.id);
  res.json({ ok: true });
});

// ---------- Agenda ----------
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEURE_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const rdvValide = (r) =>
  r && idDossierValide(r.id) && DATE_RE.test(r.date) && HEURE_RE.test(r.debut) && Number.isInteger(r.duree) && r.duree >= 5 && r.duree <= 24 * 60;

app.put('/api/rdv/:id', exigerConnexion, (req, res) => {
  const r = req.body;
  if (r?.id !== req.params.id || !rdvValide(r)) return res.status(400).json({ erreur: 'Rendez-vous invalide.' });
  db.prepare('INSERT INTO rdv (compte, id, valeur) VALUES (?, ?, ?) ON CONFLICT(compte, id) DO UPDATE SET valeur = excluded.valeur')
    .run(req.compte.id, r.id, JSON.stringify(r));
  res.json({ ok: true });
  google.pousser(req.compte.id, r).catch((e) => console.error('Google Agenda (envoi) :', e.message));
});

app.delete('/api/rdv/:id', exigerConnexion, (req, res) => {
  db.prepare('DELETE FROM rdv WHERE compte = ? AND id = ?').run(req.compte.id, req.params.id);
  res.json({ ok: true });
  google.retirer(req.compte.id, req.params.id).catch((e) => console.error('Google Agenda (suppression) :', e.message));
});

// ---------- Google Agenda (OAuth 2.0) ----------
// Variables : GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET (console Google Cloud, « ID client OAuth », application Web),
// URI de redirection autorisée : <URL_APP>/api/google/retour. Le jeton Google est chiffré en base (AES-256-GCM).
const google = (() => {
  const ID = process.env.GOOGLE_CLIENT_ID;
  const SECRET = process.env.GOOGLE_CLIENT_SECRET;
  const actif = !!(ID && SECRET);
  const AUTH = process.env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth';
  const TOKEN = process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token';
  const API = process.env.GOOGLE_API_URL || 'https://www.googleapis.com/calendar/v3';
  const REVOKE = process.env.GOOGLE_REVOKE_URL || 'https://oauth2.googleapis.com/revoke';
  const FUSEAU = process.env.FUSEAU_HORAIRE || 'Europe/Paris';
  const RETOUR = `${URL_APP}/api/google/retour`;
  const PORTEE = 'https://www.googleapis.com/auth/calendar.events openid email';

  // Clé de chiffrement : CLE_CHIFFREMENT (64 caractères hexadécimaux) ou, à défaut, un fichier créé à côté de la base.
  const cle = (() => {
    if (/^[0-9a-f]{64}$/i.test(process.env.CLE_CHIFFREMENT || '')) return Buffer.from(process.env.CLE_CHIFFREMENT, 'hex');
    const f = path.join(path.dirname(FICHIER_BASE), 'cle-chiffrement');
    if (!fs.existsSync(f)) fs.writeFileSync(f, randomBytes(32).toString('hex'), { mode: 0o600 });
    return Buffer.from(fs.readFileSync(f, 'utf8').trim(), 'hex');
  })();
  const chiffrer = (t) => {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', cle, iv);
    const x = Buffer.concat([c.update(t, 'utf8'), c.final()]);
    return [iv, c.getAuthTag(), x].map((b) => b.toString('base64')).join('.');
  };
  const dechiffrer = (s) => {
    const [iv, tag, x] = s.split('.').map((b) => Buffer.from(b, 'base64'));
    const d = createDecipheriv('aes-256-gcm', cle, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(x), d.final()]).toString('utf8');
  };

  const acces = new Map(); // compte → { jeton, expire } (en mémoire seulement)
  async function jeton(compte) {
    const a = acces.get(compte);
    if (a && a.expire > Date.now() + 60000) return a.jeton;
    const g = db.prepare('SELECT refresh FROM google WHERE compte = ?').get(compte);
    if (!g) return null;
    const r = await fetch(TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: ID, client_secret: SECRET, refresh_token: dechiffrer(g.refresh), grant_type: 'refresh_token' }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (d.error === 'invalid_grant') { // accès retiré depuis le compte Google
        db.prepare('DELETE FROM google WHERE compte = ?').run(compte);
        acces.delete(compte);
      }
      throw new Error(`jeton refusé (${d.error || r.status})`);
    }
    acces.set(compte, { jeton: d.access_token, expire: Date.now() + (d.expires_in || 3600) * 1000 });
    return d.access_token;
  }

  async function appelGoogle(compte, methode, chemin, corps) {
    const t = await jeton(compte);
    if (!t) return null;
    const r = await fetch(API + chemin, {
      method: methode,
      headers: { Authorization: `Bearer ${t}`, ...(corps && { 'Content-Type': 'application/json' }) },
      body: corps ? JSON.stringify(corps) : undefined,
    });
    if (r.status === 404 || r.status === 410) return { absent: true };
    if (!r.ok) throw new Error(`Google a répondu ${r.status}`);
    return r.status === 204 ? {} : r.json();
  }

  const finDe = (r) => {
    const [h, m] = r.debut.split(':').map(Number);
    const d = new Date(`${r.date}T00:00:00Z`);
    d.setUTCMinutes(h * 60 + m + r.duree);
    return { date: d.toISOString().slice(0, 10), heure: d.toISOString().slice(11, 16) };
  };
  const TYPES = { pose: 'Pose', rdv: 'RDV client', expertise: 'Expertise', autre: 'RDV' };
  const versGoogle = (r) => {
    const fin = finDe(r);
    const titre = [TYPES[r.type] || 'RDV', r.client, r.immat].filter(Boolean).join(' · ');
    return {
      summary: r.statut === 'annule' ? `[Annulé] ${titre}` : titre,
      location: r.lieu || undefined,
      description: [r.vitrage && `Vitrage : ${r.vitrage}`, r.tel && `Tél : ${r.tel}`, r.dossier && `Dossier : ${r.dossier}`, r.notes].filter(Boolean).join('\n') || undefined,
      start: { dateTime: `${r.date}T${r.debut}:00`, timeZone: FUSEAU },
      end: { dateTime: `${fin.date}T${fin.heure}:00`, timeZone: FUSEAU },
      extendedProperties: { private: { facturation: '1', rdv: r.id } },
    };
  };

  return {
    actif,
    lienConnexion(compte) {
      const etat = jetonAleatoire();
      db.prepare('INSERT INTO google_etats (etat, compte, expire) VALUES (?, ?, ?)').run(empreinte(etat), compte, Date.now() + 10 * 60000);
      return `${AUTH}?${new URLSearchParams({ client_id: ID, redirect_uri: RETOUR, response_type: 'code', scope: PORTEE, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state: etat })}`;
    },
    async terminer(compte, etat, code) {
      const e = db.prepare('SELECT compte, expire FROM google_etats WHERE etat = ?').get(empreinte(String(etat || '')));
      db.prepare('DELETE FROM google_etats WHERE etat = ?').run(empreinte(String(etat || '')));
      if (!e || e.compte !== compte || e.expire < Date.now()) throw new Error('état invalide');
      const r = await fetch(TOKEN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: ID, client_secret: SECRET, code: String(code || ''), redirect_uri: RETOUR, grant_type: 'authorization_code' }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.refresh_token) throw new Error(`échange refusé (${d.error || r.status})`);
      let email = null;
      try { email = JSON.parse(Buffer.from(String(d.id_token).split('.')[1], 'base64url')).email || null; } catch { /* facultatif */ }
      db.prepare('INSERT INTO google (compte, refresh, email, connecte_le) VALUES (?, ?, ?, ?) ON CONFLICT(compte) DO UPDATE SET refresh = excluded.refresh, email = excluded.email, connecte_le = excluded.connecte_le')
        .run(compte, chiffrer(d.refresh_token), email, Date.now());
      acces.set(compte, { jeton: d.access_token, expire: Date.now() + (d.expires_in || 3600) * 1000 });
      // Envoie tout de suite les rendez-vous à venir
      const auj = new Date().toISOString().slice(0, 10);
      for (const l of db.prepare('SELECT valeur FROM rdv WHERE compte = ?').all(compte)) {
        const rdv = JSON.parse(l.valeur);
        if (rdv.date >= auj) await this.pousser(compte, rdv).catch(() => {});
      }
    },
    etat(compte) {
      const g = db.prepare('SELECT email, connecte_le FROM google WHERE compte = ?').get(compte);
      return { disponible: actif, connecte: !!g, email: g?.email || null };
    },
    async deconnecter(compte) {
      const g = db.prepare('SELECT refresh FROM google WHERE compte = ?').get(compte);
      db.prepare('DELETE FROM google WHERE compte = ?').run(compte);
      db.prepare('DELETE FROM google_evenements WHERE compte = ?').run(compte);
      acces.delete(compte);
      if (g) await fetch(`${REVOKE}?token=${encodeURIComponent(dechiffrer(g.refresh))}`, { method: 'POST' }).catch(() => {});
    },
    async pousser(compte, r) {
      if (!actif || !db.prepare('SELECT 1 FROM google WHERE compte = ?').get(compte)) return;
      const lien = db.prepare('SELECT evenement FROM google_evenements WHERE compte = ? AND rdv = ?').get(compte, r.id);
      if (lien) {
        const x = await appelGoogle(compte, 'PATCH', `/calendars/primary/events/${encodeURIComponent(lien.evenement)}`, versGoogle(r));
        if (!x?.absent) return;
      }
      const cree = await appelGoogle(compte, 'POST', '/calendars/primary/events', versGoogle(r));
      if (cree?.id) db.prepare('INSERT INTO google_evenements (compte, rdv, evenement) VALUES (?, ?, ?) ON CONFLICT(compte, rdv) DO UPDATE SET evenement = excluded.evenement').run(compte, r.id, cree.id);
    },
    async retirer(compte, id) {
      const lien = db.prepare('SELECT evenement FROM google_evenements WHERE compte = ? AND rdv = ?').get(compte, id);
      if (!lien) return;
      db.prepare('DELETE FROM google_evenements WHERE compte = ? AND rdv = ?').run(compte, id);
      if (actif) await appelGoogle(compte, 'DELETE', `/calendars/primary/events/${encodeURIComponent(lien.evenement)}`);
    },
    // Événements Google de la période (hors ceux créés par l'application), affichés à titre indicatif
    async evenements(compte, debut, fin) {
      const d = await appelGoogle(compte, 'GET', `/calendars/primary/events?${new URLSearchParams({ timeMin: debut, timeMax: fin, singleEvents: 'true', orderBy: 'startTime', maxResults: '250' })}`);
      if (!d || d.absent) return [];
      return (d.items || [])
        .filter((e) => e.status !== 'cancelled' && e.extendedProperties?.private?.facturation !== '1')
        .map((e) => ({ id: e.id, titre: e.summary || '(sans titre)', debut: e.start?.dateTime || e.start?.date, fin: e.end?.dateTime || e.end?.date, journee: !e.start?.dateTime, lieu: e.location || '' }));
    },
  };
})();

const limiteGoogle = limiteur(120, 60 * 60000);
app.get('/api/google', exigerConnexion, (req, res) => res.json(google.etat(req.compte.id)));

app.get('/api/google/connexion', exigerConnexion, (req, res) => {
  if (!google.actif) return res.status(503).type('text').send("Google Agenda n'est pas configuré sur ce serveur.");
  res.redirect(google.lienConnexion(req.compte.id));
});

app.get('/api/google/retour', exigerConnexion, async (req, res) => {
  if (req.query.error) return res.redirect('/?google=refuse');
  try {
    await google.terminer(req.compte.id, req.query.state, req.query.code);
    res.redirect('/?google=ok');
  } catch (e) {
    console.error('Google Agenda (connexion) :', e.message);
    res.redirect('/?google=erreur');
  }
});

app.delete('/api/google', exigerConnexion, async (req, res) => {
  await google.deconnecter(req.compte.id);
  res.json({ ok: true });
});

app.get('/api/google/evenements', exigerConnexion, async (req, res) => {
  const { debut, fin } = req.query;
  if (!/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(String(debut)) || !/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(String(fin))) return res.status(400).json({ erreur: 'Période invalide.' });
  if (limiteGoogle.bloque(req.compte.id)) return res.json({ evenements: [] });
  limiteGoogle.echec(req.compte.id);
  try {
    res.json({ evenements: await google.evenements(req.compte.id, debut, fin) });
  } catch (e) {
    console.error('Google Agenda (lecture) :', e.message);
    res.status(502).json({ erreur: 'Google Agenda ne répond pas pour le moment.' });
  }
});

// ---------- Discussion garage ↔ gestionnaire ----------
const lireFil = (compte, dossier) =>
  db.prepare('SELECT id, auteur, nom, texte, auto, date FROM messages WHERE compte = ? AND dossier = ? ORDER BY id').all(compte, dossier)
    .map((m) => ({ ...m, auto: !!m.auto }));
const marquerLu = (compte, dossier, cote) => {
  const d = db.prepare('SELECT MAX(id) AS m FROM messages WHERE compte = ? AND dossier = ?').get(compte, dossier).m;
  if (d) db.prepare('INSERT INTO lectures (compte, dossier, cote, dernier) VALUES (?, ?, ?, ?) ON CONFLICT(compte, dossier, cote) DO UPDATE SET dernier = excluded.dernier')
    .run(compte, dossier, cote, d);
};
// Messages de l'autre côté pas encore lus, par dossier
const nonLus = (cote, compte) => {
  const autre = cote === 'garage' ? 'gestion' : 'garage';
  const lignes = db.prepare(`
    SELECT m.compte, m.dossier, COUNT(*) AS n FROM messages m
    LEFT JOIN lectures l ON l.compte = m.compte AND l.dossier = m.dossier AND l.cote = ?
    WHERE m.auteur = ? AND m.id > COALESCE(l.dernier, 0) ${compte ? 'AND m.compte = ?' : ''}
    GROUP BY m.compte, m.dossier`).all(...[cote, autre, ...(compte ? [compte] : [])]);
  return lignes;
};
const nomGarage = (compte) => {
  const l = db.prepare("SELECT valeur FROM espaces WHERE compte = ? AND cle = 'parametres'").get(compte);
  return (l && JSON.parse(l.valeur).entreprise?.nom) || db.prepare('SELECT email FROM comptes WHERE id = ?').get(compte)?.email || 'Garage';
};
const texteValide = (t) => typeof t === 'string' && t.trim().length > 0 && t.length <= MSG_MAX;
const limiteMessages = limiteur(120, 60 * 60000);

function ajouterMessage(compte, dossier, auteur, nom, texte, auto = false) {
  const r = db.prepare('INSERT INTO messages (compte, dossier, auteur, nom, texte, auto, date) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(compte, dossier, auteur, nom, texte.trim(), auto ? 1 : 0, Date.now());
  marquerLu(compte, dossier, auteur); // on a lu ce qu'on vient d'écrire
  prevenirParEmail(compte, dossier, auteur, texte.trim());
  return r.lastInsertRowid;
}

// Email « nouveau message » à l'autre côté, au plus un toutes les 30 minutes par dossier.
const derniersEmails = new Map();
function prevenirParEmail(compte, dossier, auteur, texte) {
  if (!courrier) return;
  const cle = `${compte}/${dossier}/${auteur}`;
  if ((derniersEmails.get(cle) || 0) > Date.now() - 30 * 60000) return;
  derniersEmails.set(cle, Date.now());
  const a = auteur === 'gestion' ? [db.prepare('SELECT email FROM comptes WHERE id = ?').get(compte)?.email] : [...GESTIONNAIRES];
  const de = auteur === 'gestion' ? 'votre gestionnaire' : nomGarage(compte);
  const extrait = texte.length > 300 ? texte.slice(0, 300) + '…' : texte;
  courrier.sendMail({
    from: process.env.SMTP_EXPEDITEUR || process.env.SMTP_UTILISATEUR,
    to: a.filter(Boolean).join(','),
    subject: `Nouveau message sur le dossier ${dossier}`,
    text: `Nouveau message de ${de} sur le dossier ${dossier} :\n\n${extrait}\n\nRépondre : ${URL_APP}`,
  }).catch((e) => console.error('Email de notification impossible :', e.message));
}

// Côté garage : son propre fil, pour un de ses dossiers
app.get('/api/messages/:dossier', exigerConnexion, (req, res) => {
  if (!lireDossier(req.compte.id, req.params.dossier)) return res.status(404).json({ erreur: 'Dossier introuvable.' });
  const messages = lireFil(req.compte.id, req.params.dossier);
  marquerLu(req.compte.id, req.params.dossier, 'garage');
  res.json({ messages });
});

app.post('/api/messages/:dossier', exigerConnexion, (req, res) => {
  if (!lireDossier(req.compte.id, req.params.dossier)) return res.status(404).json({ erreur: 'Dossier introuvable.' });
  if (!texteValide(req.body?.texte)) return res.status(400).json({ erreur: 'Message vide ou trop long.' });
  if (limiteMessages.bloque(req.compte.id)) return res.status(429).json({ erreur: 'Trop de messages. Patientez un peu.' });
  limiteMessages.echec(req.compte.id);
  ajouterMessage(req.compte.id, req.params.dossier, 'garage', nomGarage(req.compte.id), req.body.texte);
  res.status(201).json({ messages: lireFil(req.compte.id, req.params.dossier) });
});

// Le garage interroge régulièrement : messages non lus et dossiers avancés par le gestionnaire.
app.get('/api/notifications', exigerConnexion, (req, res) => {
  const depuis = Number(req.query.depuis) || 0;
  const majs = db.prepare('SELECT valeur FROM dossiers WHERE compte = ?').all(req.compte.id)
    .map((l) => JSON.parse(l.valeur)).filter((f) => (f.majGestion || 0) > depuis);
  const nl = Object.fromEntries(nonLus('garage', req.compte.id).map((l) => [l.dossier, l.n]));
  let gestion;
  if (estGestionnaire(req.compte.email)) {
    const vus = new Set(db.prepare('SELECT compte, dossier FROM dossiers_vus').all().map((v) => `${v.compte}/${v.dossier}`));
    const nouveaux = db.prepare('SELECT compte, valeur FROM dossiers').all()
      .filter((l) => !vus.has(`${l.compte}/${JSON.parse(l.valeur).id}`) && !JSON.parse(l.valeur).essai).length;
    gestion = nonLus('gestion').reduce((a, l) => a + l.n, 0) + nouveaux;
  }
  res.json({ nonLus: nl, majs, jetons: lireJetons(req.compte.id), gestion, maintenant: Date.now() });
});

// ---------- Espace gestionnaire ----------
const exigerGestion = (req, res, next) =>
  exigerConnexion(req, res, () => (estGestionnaire(req.compte.email) ? next() : res.status(403).json({ erreur: 'Réservé au gestionnaire.' })));
const idCompteValide = (id) => typeof id === 'string' && /^[\w-]{10,64}$/.test(id);

app.get('/api/gestion/dossiers', exigerGestion, (req, res) => {
  const nl = new Map(nonLus('gestion').map((l) => [`${l.compte}/${l.dossier}`, l.n]));
  const noms = new Map();
  const derniers = new Map(db.prepare(`
    SELECT compte, dossier, texte, auteur, date FROM messages WHERE id IN (SELECT MAX(id) FROM messages GROUP BY compte, dossier)`).all()
    .map((m) => [`${m.compte}/${m.dossier}`, m]));
  const vus = new Set(db.prepare('SELECT compte, dossier FROM dossiers_vus').all().map((v) => `${v.compte}/${v.dossier}`));
  const dossiers = db.prepare('SELECT compte, valeur FROM dossiers').all()
    .map((l) => ({ compte: l.compte, f: JSON.parse(l.valeur) }))
    .map(({ compte, f }) => {
      if (!noms.has(compte)) noms.set(compte, nomGarage(compte));
      const { photos, cession, ...reste } = f; // la liste reste légère
      return {
        compte, garage: noms.get(compte), dossier: { ...reste, photos: (photos || []).map(() => ({})), cession: cession ? { date: cession.date } : undefined },
        nonLus: nl.get(`${compte}/${f.id}`) || 0, dernier: derniers.get(`${compte}/${f.id}`) || null,
        nouveau: !vus.has(`${compte}/${f.id}`),
      };
    });
  res.json({ dossiers });
});

const dossierGere = (req, res) => {
  const { compte, id } = req.params;
  if (!idCompteValide(compte) || !idDossierValide(id)) { res.status(400).json({ erreur: 'Dossier invalide.' }); return null; }
  const f = lireDossier(compte, id);
  if (!f) { res.status(404).json({ erreur: 'Dossier introuvable.' }); return null; }
  return f;
};

app.get('/api/gestion/dossiers/:compte/:id', exigerGestion, (req, res) => {
  const f = dossierGere(req, res);
  if (!f) return;
  const messages = lireFil(req.params.compte, f.id);
  marquerLu(req.params.compte, f.id, 'gestion');
  db.prepare('INSERT OR IGNORE INTO dossiers_vus (compte, dossier) VALUES (?, ?)').run(req.params.compte, f.id);
  res.json({ dossier: f, garage: nomGarage(req.params.compte), messages });
});

const nomGestion = () => process.env.NOM_GESTIONNAIRE || 'Votre gestionnaire';

app.post('/api/gestion/dossiers/:compte/:id/messages', exigerGestion, (req, res) => {
  const f = dossierGere(req, res);
  if (!f) return;
  if (!texteValide(req.body?.texte)) return res.status(400).json({ erreur: 'Message vide ou trop long.' });
  ajouterMessage(req.params.compte, f.id, 'gestion', nomGestion(), req.body.texte);
  res.status(201).json({ messages: lireFil(req.params.compte, f.id) });
});

// Le gestionnaire fait avancer le dossier : envoi à l'assurance (80 %) ou paiement reçu (100 %).
// Le gestionnaire a la main sur l'état du dossier : 0, 20, 50, 80 ou 100 %, ou retour au calcul automatique.
const LIBELLES_PALIERS = { 0: 'Dossier ouvert', 20: 'Documents déposés', 50: 'Cession signée et photos', 80: "Envoyé à l'assurance", 100: "Paiement de l'assurance reçu, dossier terminé" };
function appliquerEtape(f, etape) {
  const auj = new Date().toISOString().slice(0, 10);
  const pct = { envoyee: 80, payee: 100 }[etape] ?? (etape === 'auto' ? null : Number(etape));
  if (pct !== null && !(pct in LIBELLES_PALIERS)) return null;
  const maj = { ...f, majGestion: Date.now() };
  if (pct === null) {
    delete maj.etapeForcee;
    return { maj, message: "État du dossier recalculé automatiquement d'après les pièces déposées." };
  }
  maj.etapeForcee = pct;
  if (pct === 100) Object.assign(maj, { statut: 'payee', envoiAssurance: f.envoiAssurance || auj, paiement: f.paiement || auj });
  else if (pct === 80) { Object.assign(maj, { statut: 'envoyee', envoiAssurance: f.envoiAssurance || auj }); delete maj.paiement; }
  else { maj.statut = f.cession ? 'autorise' : 'brouillon'; delete maj.envoiAssurance; delete maj.paiement; }
  return { maj, message: `${LIBELLES_PALIERS[pct]}. Avancement : ${pct} %.` };
}
app.post('/api/gestion/dossiers/:compte/:id/etape', exigerGestion, (req, res) => {
  const f = dossierGere(req, res);
  if (!f) return;
  if (f.formule !== 'complet') return res.status(400).json({ erreur: 'Dossier simple : le garage gère lui-même la déclaration.' });
  const r = appliquerEtape(f, String(req.body?.etape ?? ''));
  if (!r) return res.status(400).json({ erreur: 'Étape inconnue.' });
  ecrireDossier(req.params.compte, r.maj);
  ajouterMessage(req.params.compte, f.id, 'gestion', nomGestion(), r.message, true);
  res.json({ dossier: r.maj, messages: lireFil(req.params.compte, f.id) });
});

function prevenirNouveauDossier(compte, f) {
  if (!courrier || !GESTIONNAIRES.size) return;
  courrier.sendMail({
    from: process.env.SMTP_EXPEDITEUR || process.env.SMTP_UTILISATEUR,
    to: [...GESTIONNAIRES].join(','),
    subject: `Nouveau dossier ${f.id} — ${nomGarage(compte)}`,
    text: `${nomGarage(compte)} a créé le dossier complet ${f.id}.\nClient : ${f.client?.nom || '—'} · ${f.vehicule?.immat || ''} · ${f.assurance?.compagnie || ''}\n\nOuvrir : ${URL_APP}`,
  }).catch((e) => console.error('Email nouveau dossier impossible :', e.message));
}

// ---------- Espace gestionnaire : garages, jetons, ventes ----------
app.get('/api/gestion/garages', exigerGestion, (req, res) => {
  const stats = new Map();
  for (const l of db.prepare('SELECT compte, valeur FROM dossiers').all()) {
    const f = JSON.parse(l.valeur);
    const s = stats.get(l.compte) || { simple: 0, complet: 0, enCours: 0, dernier: '' };
    if (f.essai) continue;
    s[f.formule === 'simple' ? 'simple' : 'complet']++;
    if (f.statut !== 'payee') s.enCours++;
    if (f.date > s.dernier) s.dernier = f.date;
    stats.set(l.compte, s);
  }
  const achats = new Map(db.prepare('SELECT compte, SUM(montant_ht) AS total FROM paiements GROUP BY compte').all().map((a) => [a.compte, a.total]));
  const garages = db.prepare('SELECT id, email, cree_le, bloque FROM comptes ORDER BY cree_le DESC').all()
    .filter((c) => !estGestionnaire(c.email))
    .map((c) => ({
      id: c.id, email: c.email, nom: nomGarage(c.id), creeLe: c.cree_le, bloque: !!c.bloque,
      soldes: lireJetons(c.id).soldes, dossiers: stats.get(c.id) || { simple: 0, complet: 0, enCours: 0, dernier: '' },
      achatsHT: achats.get(c.id) || 0,
    }));
  res.json({ garages });
});

app.get('/api/gestion/garages/:compte', exigerGestion, (req, res) => {
  const c = db.prepare('SELECT id, email, cree_le, bloque FROM comptes WHERE id = ?').get(req.params.compte);
  if (!c || estGestionnaire(c.email)) return res.status(404).json({ erreur: 'Garage introuvable.' });
  const p = db.prepare("SELECT valeur FROM espaces WHERE compte = ? AND cle = 'parametres'").get(c.id);
  res.json({
    garage: { id: c.id, email: c.email, nom: nomGarage(c.id), creeLe: c.cree_le, bloque: !!c.bloque, entreprise: p ? JSON.parse(p.valeur).entreprise || {} : {} },
    jetons: lireJetons(c.id),
    paiements: db.prepare('SELECT session, formule, qte, montant_ht, montant_ttc, date FROM paiements WHERE compte = ? ORDER BY date DESC').all(c.id),
  });
});

app.post('/api/gestion/garages/:compte/jetons', exigerGestion, (req, res) => {
  const c = db.prepare('SELECT id, email FROM comptes WHERE id = ?').get(req.params.compte);
  if (!c || estGestionnaire(c.email)) return res.status(404).json({ erreur: 'Garage introuvable.' });
  const { formule, motif } = req.body || {};
  const qte = Number(req.body?.qte);
  if (!FORMULES_JETON[formule] || !Number.isInteger(qte) || qte === 0 || Math.abs(qte) > 1000) return res.status(400).json({ erreur: 'Quantité invalide.' });
  const j = mouvementJetons(c.id, formule, qte, { type: 'admin', motif: String(motif || '').slice(0, 200) || (qte > 0 ? 'Jetons offerts' : 'Correction') });
  if (!j) return res.status(400).json({ erreur: 'Le solde ne peut pas devenir négatif.' });
  res.json({ jetons: j });
});

app.post('/api/gestion/garages/:compte/bloquer', exigerGestion, (req, res) => {
  const c = db.prepare('SELECT id, email FROM comptes WHERE id = ?').get(req.params.compte);
  if (!c || estGestionnaire(c.email)) return res.status(404).json({ erreur: 'Garage introuvable.' });
  const bloque = !!req.body?.bloque;
  db.prepare('UPDATE comptes SET bloque = ? WHERE id = ?').run(bloque ? 1 : 0, c.id);
  if (bloque) db.prepare('DELETE FROM sessions WHERE compte = ?').run(c.id);
  res.json({ bloque });
});

app.get('/api/gestion/ventes', exigerGestion, (req, res) => {
  const ventes = db.prepare('SELECT p.session, p.compte, p.formule, p.qte, p.montant_ht, p.montant_ttc, p.date FROM paiements p ORDER BY p.date DESC LIMIT 1000').all()
    .map((v) => ({ ...v, garage: nomGarage(v.compte) }));
  res.json({ ventes, stripe: !!STRIPE_CLE });
});

// ---------- Paiement des jetons (Stripe Checkout) ----------
// Variables : STRIPE_SECRET_KEY (sk_live_… ou sk_test_…) et STRIPE_WEBHOOK_SECRET (whsec_…),
// webhook Stripe vers <URL_APP>/api/stripe/webhook, événement checkout.session.completed.
const STRIPE_CLE = process.env.STRIPE_SECRET_KEY || '';
const STRIPE_API = process.env.STRIPE_API_URL || 'https://api.stripe.com';
const PAIEMENT_SIMULE = !PROD && process.env.PAIEMENT_SIMULE === '1'; // tests en local seulement
const limitePaiement = limiteur(20, 60 * 60000);

async function stripe(methode, chemin, params) {
  const r = await fetch(`${STRIPE_API}/v1${chemin}`, {
    method: methode,
    headers: { Authorization: `Bearer ${STRIPE_CLE}`, ...(params && { 'Content-Type': 'application/x-www-form-urlencoded' }) },
    body: params ? new URLSearchParams(params) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error?.message || `Stripe a répondu ${r.status}`);
  return d;
}

// Crédite les jetons d'une session Checkout payée (une seule fois, même si Stripe prévient plusieurs fois).
const crediterSession = db.transaction((s) => {
  if (s?.payment_status !== 'paid' || !s.metadata) return false;
  const { compte, formule } = s.metadata;
  const qte = Number(s.metadata.qte);
  if (!FORMULES_JETON[formule] || !Number.isInteger(qte) || qte <= 0) return false;
  if (!db.prepare('SELECT 1 FROM comptes WHERE id = ?').get(compte)) return false;
  const ok = db.prepare('INSERT OR IGNORE INTO paiements (session, compte, formule, qte, montant_ht, montant_ttc, date) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(s.id, compte, formule, qte, Number(s.metadata.ht) || 0, (s.amount_total || 0) / 100, Date.now()).changes === 1;
  if (ok) mouvementJetons(compte, formule, qte, { type: 'achat', montant: Number(s.metadata.ht) || 0, paiement: s.id });
  return ok;
});

app.get('/api/jetons', exigerConnexion, (req, res) => {
  res.json({ jetons: lireJetons(req.compte.id), paiement: STRIPE_CLE ? 'stripe' : PAIEMENT_SIMULE ? 'simule' : 'indisponible' });
});

app.post('/api/paiement', exigerConnexion, async (req, res) => {
  const { formule } = req.body || {};
  const pack = PACKS.find((p) => p.qte === Number(req.body?.qte));
  if (!FORMULES_JETON[formule] || !pack) return res.status(400).json({ erreur: 'Offre inconnue.' });
  const ht = prixPack(formule, pack);
  const ttc = Math.round(ht * (1 + TVA) * 100); // en centimes
  if (PAIEMENT_SIMULE && !STRIPE_CLE) {
    const id = 'simule_' + jetonAleatoire();
    crediterSession({ id, payment_status: 'paid', amount_total: ttc, metadata: { compte: req.compte.id, formule, qte: String(pack.qte), ht: String(ht) } });
    return res.json({ simule: true, jetons: lireJetons(req.compte.id) });
  }
  if (!STRIPE_CLE) return res.status(503).json({ erreur: "Le paiement en ligne n'est pas encore activé. Contactez votre gestionnaire." });
  if (limitePaiement.bloque(req.compte.id)) return res.status(429).json({ erreur: 'Trop de tentatives de paiement. Réessayez plus tard.' });
  limitePaiement.echec(req.compte.id);
  const F = FORMULES_JETON[formule];
  try {
    const s = await stripe('POST', '/checkout/sessions', {
      mode: 'payment',
      locale: 'fr',
      customer_email: req.compte.email,
      client_reference_id: req.compte.id,
      success_url: `${URL_APP}/?paiement=ok&session={CHECKOUT_SESSION_ID}`,
      cancel_url: `${URL_APP}/?paiement=annule`,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'eur',
      'line_items[0][price_data][unit_amount]': String(ttc),
      'line_items[0][price_data][product_data][name]': `${pack.qte} jeton${pack.qte > 1 ? 's' : ''} « ${F.label} »`,
      'line_items[0][price_data][product_data][description]': `${ht.toFixed(2)} € HT + TVA ${Math.round(TVA * 100)} %`,
      'invoice_creation[enabled]': 'true',
      'metadata[compte]': req.compte.id,
      'metadata[formule]': formule,
      'metadata[qte]': String(pack.qte),
      'metadata[ht]': String(ht),
    });
    res.json({ url: s.url });
  } catch (e) {
    console.error('Stripe (création du paiement) :', e.message);
    res.status(502).json({ erreur: 'Le paiement est momentanément indisponible. Réessayez.' });
  }
});

// Retour de Stripe : on vérifie la session auprès de Stripe (au cas où le webhook n'est pas encore arrivé).
app.get('/api/paiement/:session', exigerConnexion, async (req, res) => {
  if (!STRIPE_CLE || !/^cs_[\w]+$/.test(req.params.session)) return res.json({ jetons: lireJetons(req.compte.id), paye: false });
  try {
    const s = await stripe('GET', `/checkout/sessions/${req.params.session}`);
    if (s.client_reference_id !== req.compte.id) return res.status(404).json({ erreur: 'Paiement introuvable.' });
    crediterSession(s);
    const paye = !!db.prepare('SELECT 1 FROM paiements WHERE session = ?').get(s.id);
    res.json({ jetons: lireJetons(req.compte.id), paye });
  } catch (e) {
    console.error('Stripe (vérification) :', e.message);
    res.status(502).json({ erreur: 'Vérification du paiement impossible pour le moment.' });
  }
});

// ---------- Scan IA des documents (API Claude, clé ANTHROPIC_API_KEY de l'atelier) ----------
// Le serveur écrit lui-même la consigne : un client ne peut pas se servir de la clé pour autre chose.
const ia = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;
const limiteScan = limiteur(30, 60 * 60000); // 30 analyses par heure et par compte
const TYPES_FICHIER = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']);

function schemaScan(types) {
  const props = {};
  for (const t of types) {
    const champs = [...Object.keys(DOCS[t].champs), 'erreur'];
    props[t] = {
      type: 'object',
      properties: Object.fromEntries(champs.map((k) => [k, { type: 'string' }])),
      required: champs,
      additionalProperties: false,
    };
  }
  return { type: 'object', properties: props, required: types, additionalProperties: false };
}

app.get('/api/scan', exigerConnexion, (req, res) => res.json({ actif: !!ia }));

app.post('/api/scan', exigerConnexion, async (req, res) => {
  if (!ia) return res.status(503).json({ erreur: "Le scan IA n'est pas activé sur ce serveur." });
  const docs = Array.isArray(req.body?.documents) ? req.body.documents : [];
  const types = docs.map((d) => d?.type);
  if (!docs.length || docs.length > 3 || new Set(types).size !== types.length || !types.every((t) => DOCS[t])) {
    return res.status(400).json({ erreur: 'Documents invalides.' });
  }
  for (const d of docs) {
    if (!TYPES_FICHIER.has(d.media_type) || typeof d.data !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(d.data)) {
      return res.status(400).json({ erreur: 'Format de fichier non pris en charge (photo JPEG, PNG, WebP ou PDF).' });
    }
  }
  if (limiteScan.bloque(req.compte.id)) return res.status(429).json({ erreur: 'Trop d’analyses en une heure. Réessayez un peu plus tard.' });
  limiteScan.echec(req.compte.id);

  const contenu = docs.map((d) =>
    d.media_type === 'application/pdf'
      ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: d.data } }
      : { type: 'image', source: { type: 'base64', media_type: d.media_type, data: d.data } }
  );
  try {
    const reponse = await ia.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // si le modèle décline, l'API relance sur un modèle de repli
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: schemaScan(types) } },
      messages: [{ role: 'user', content: [...contenu, { type: 'text', text: consigne(types) }] }],
    });
    if (reponse.stop_reason === 'refusal') return res.status(422).json({ erreur: "Claude n'a pas pu traiter ces documents." });
    if (reponse.stop_reason === 'max_tokens') return res.status(502).json({ erreur: 'Analyse incomplète. Réessayez avec moins de documents.' });
    const texte = reponse.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    const brut = JSON.parse(texte);
    const resultat = {};
    for (const t of types) {
      const o = brut[t] || {};
      resultat[t] = Object.fromEntries(Object.keys(DOCS[t].champs).map((k) => [k, String(o[k] ?? '').trim()]));
      if (o.erreur) resultat[t].erreur = String(o.erreur);
    }
    res.json({ resultat });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error('Scan IA : clé API refusée.');
      return res.status(503).json({ erreur: "Le scan IA est mal configuré sur ce serveur (clé API refusée)." });
    }
    if (e instanceof Anthropic.RateLimitError) return res.status(429).json({ erreur: 'Le service IA est saturé. Réessayez dans une minute.' });
    if (e instanceof Anthropic.BadRequestError) {
      console.error('Scan IA : requête refusée :', e.message);
      return res.status(400).json({ erreur: 'Un document est illisible ou trop volumineux. Essayez une autre photo.' });
    }
    console.error('Scan IA :', e?.message || e);
    res.status(502).json({ erreur: "L'analyse a échoué. Réessayez." });
  }
});

app.use('/api', (req, res) => res.status(404).json({ erreur: 'Inconnu.' }));

// Erreurs (JSON trop gros, illisible…) : jamais de détail technique côté client.
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err.type === 'entity.too.large') return res.status(413).json({ erreur: 'Données trop volumineuses.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erreur: 'Requête invalide.' });
  console.error(err);
  res.status(500).json({ erreur: 'Erreur interne.' });
});

// Pour l'hébergeur : vérifie que le serveur répond.
app.get('/sante', (req, res) => res.type('text').send('ok'));

// ---------- Fichiers de l'application ----------
const dist = path.join(ici, '..', 'dist');
app.use(express.static(dist, { index: false }));
app.get('/{*chemin}', (req, res) => res.sendFile(path.join(dist, 'index.html')));

// Nettoyage des sessions et liens expirés.
setInterval(() => {
  const t = Date.now();
  db.prepare('DELETE FROM sessions WHERE expire < ?').run(t);
  db.prepare('DELETE FROM reinitialisations WHERE expire < ?').run(t);
  db.prepare('DELETE FROM google_etats WHERE expire < ?').run(t);
}, 3600 * 1000).unref();

app.listen(PORT, () => console.log(`Facturation en ligne sur ${URL_APP}`));
