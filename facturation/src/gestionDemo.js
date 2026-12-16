// Aperçu de l'espace interne (admin) dans la version sans serveur : mêmes fonctions que api.gestion,
// mais avec des garages et dossiers fictifs gardés en mémoire (rien n'est enregistré).
import { genererEssais } from './essais';
import { PACKS, prixPack } from './data';

const MIN = 60e3, H = 3600e3, J = 864e5;
const LIBELLES = { 0: 'Dossier ouvert', 20: 'Documents déposés', 50: 'Cession signée et photos', 80: "Envoyé à l'assurance", 100: "Paiement de l'assurance reçu, dossier terminé" };
let etat = null;

function initialiser() {
  const t = Date.now();
  const garages = [
    { id: 'demo-garage-martin', email: 'contact@garage-martin.test', nom: 'Garage Martin Auto', creeLe: t - 120 * J, bloque: false,
      entreprise: { adresse: '12 avenue Fictive, Lyon', tel: '04 00 00 00 01' }, soldes: { simple: 4, complet: 7 } },
    { id: 'demo-carrosserie-centre', email: 'atelier@carrosserie-centre.test', nom: 'Carrosserie du Centre', creeLe: t - 60 * J, bloque: false,
      entreprise: { adresse: '3 rue de l’Exemple, Villeurbanne', tel: '04 00 00 00 02' }, soldes: { simple: 0, complet: 3 } },
    { id: 'demo-auto-vitrage', email: 'bonjour@auto-vitrage.test', nom: 'Auto Vitrage Express', creeLe: t - 9 * J, bloque: false,
      entreprise: { adresse: '48 boulevard Test, Vénissieux', tel: '04 00 00 00 03' }, soldes: { simple: 2, complet: 1 } },
  ];
  const modeles = genererEssais([]);
  const proprietaires = [0, 1, 0, 2, 1]; // à quel garage appartient chaque dossier
  const dossiers = modeles.map((m, i) => {
    const { messages: _m, lu: _l, essai: _e, ...f } = m;
    const date = new Date(t - [0, 0, 2, 16, 25][i] * J).toISOString().slice(0, 10); // le 4e attend l'assurance depuis longtemps : à relancer
    return { compte: garages[proprietaires[i]].id, f: { ...f, id: `F-2026-0${41 + i}`, date }, vu: i >= 2, messages: [] };
  });
  const msg = (d, auteur, texte, ilYa, auto = false) =>
    d.messages.push({ id: (t - ilYa) * 1000 + d.messages.length, auteur, nom: auteur === 'gestion' ? 'Lime Pare-Brise' : garages.find((g) => g.id === d.compte).nom, texte, auto, date: t - ilYa, lu: auteur === 'gestion' || ilYa > 2 * H });
  msg(dossiers[0], 'garage', 'Bonjour, nouveau dossier déposé ce matin. Le contrôle technique arrive demain.', 25 * MIN);
  msg(dossiers[1], 'garage', 'Bonjour, documents envoyés. Le client souhaite une pose jeudi, c’est possible ?', 50 * MIN);
  msg(dossiers[2], 'gestion', 'Dossier complet (50 %), nous l’envoyons à l’assurance aujourd’hui.', 26 * H);
  msg(dossiers[2], 'garage', 'Parfait merci !', 25 * H);
  msg(dossiers[3], 'gestion', "Dossier envoyé à l'assurance. Avancement : 80 %.", 12 * J, true);
  msg(dossiers[3], 'garage', 'Vous avez un délai de réponse de l’assurance ?', 9 * J);
  msg(dossiers[4], 'gestion', "Paiement de l'assurance reçu. Dossier terminé : 100 %.", 2 * J, true);

  const ventes = [];
  const vente = (g, formule, qte, ilYa) => {
    const ht = prixPack(formule, PACKS.find((p) => p.qte === qte));
    ventes.push({ session: `demo_${ventes.length}`, compte: g.id, garage: g.nom, formule, qte, montant_ht: ht, montant_ttc: Math.round(ht * 120) / 100, date: t - ilYa });
  };
  vente(garages[0], 'complet', 25, 2 * J); vente(garages[0], 'simple', 10, 20 * J); vente(garages[1], 'complet', 10, 6 * J);
  vente(garages[2], 'complet', 1, 8 * J); vente(garages[0], 'complet', 10, 40 * J); vente(garages[1], 'complet', 10, 45 * J);
  vente(garages[0], 'complet', 25, 75 * J); vente(garages[1], 'simple', 10, 80 * J);
  etat = { garages, dossiers, ventes };
}

const lire = () => { if (!etat) initialiser(); return etat; };
const attendre = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 150));
const trouver = (compte, id) => {
  const d = lire().dossiers.find((x) => x.compte === compte && x.f.id === id);
  if (!d) throw new Error('Dossier introuvable.');
  return d;
};
const nomGarage = (id) => lire().garages.find((g) => g.id === id)?.nom || 'Garage';
const fil = (d) => d.messages.map(({ lu: _lu, ...m }) => m);

export const gestionDemo = {
  dossiers: () => attendre(lire().dossiers.map((d) => {
    const dernier = d.messages.at(-1);
    return {
      compte: d.compte, garage: nomGarage(d.compte), dossier: d.f,
      nonLus: d.messages.filter((m) => m.auteur === 'garage' && !m.lu).length,
      dernier: dernier ? { texte: dernier.texte, auteur: dernier.auteur, date: dernier.date } : null,
      nouveau: !d.vu,
    };
  })),
  dossier: (compte, id) => {
    const d = trouver(compte, id);
    d.vu = true;
    d.messages.forEach((m) => { m.lu = true; });
    return attendre({ dossier: d.f, garage: nomGarage(compte), messages: fil(d) });
  },
  envoyer: (compte, id, texte) => {
    const d = trouver(compte, id);
    d.messages.push({ id: Date.now() * 1000, auteur: 'gestion', nom: 'Lime Pare-Brise', texte, date: Date.now(), lu: true });
    return attendre(fil(d));
  },
  etape: (compte, id, e) => {
    const d = trouver(compte, id);
    const auj = new Date().toISOString().slice(0, 10);
    const pct = { envoyee: 80, payee: 100 }[e] ?? (e === 'auto' ? null : Number(e));
    if (pct !== null && !(pct in LIBELLES)) return Promise.reject(new Error('Étape inconnue.'));
    const f = { ...d.f, majGestion: Date.now() };
    let texte = "État du dossier recalculé automatiquement d'après les pièces déposées.";
    if (pct === null) delete f.etapeForcee;
    else {
      f.etapeForcee = pct;
      texte = `${LIBELLES[pct]}. Avancement : ${pct} %.`;
      if (pct === 100) Object.assign(f, { statut: 'payee', envoiAssurance: f.envoiAssurance || auj, paiement: f.paiement || auj });
      else if (pct === 80) { Object.assign(f, { statut: 'envoyee', envoiAssurance: f.envoiAssurance || auj }); delete f.paiement; }
      else { f.statut = f.cession ? 'autorise' : 'brouillon'; delete f.envoiAssurance; delete f.paiement; }
    }
    d.f = f;
    d.messages.push({ id: Date.now() * 1000, auteur: 'gestion', nom: 'Lime Pare-Brise', texte, auto: true, date: Date.now(), lu: true });
    return attendre({ dossier: d.f, messages: fil(d) });
  },
  garages: () => attendre(lire().garages.map((g) => {
    const ds = lire().dossiers.filter((d) => d.compte === g.id).map((d) => d.f);
    return {
      id: g.id, email: g.email, nom: g.nom, creeLe: g.creeLe, bloque: g.bloque, soldes: g.soldes,
      dossiers: { simple: ds.filter((f) => f.formule === 'simple').length, complet: ds.filter((f) => f.formule !== 'simple').length, enCours: ds.filter((f) => f.statut !== 'payee').length, dernier: ds.map((f) => f.date).sort().at(-1) || '' },
      achatsHT: lire().ventes.filter((v) => v.compte === g.id).reduce((a, v) => a + v.montant_ht, 0),
    };
  })),
  garage: (id) => {
    const g = lire().garages.find((x) => x.id === id);
    return attendre({ garage: g, jetons: { soldes: g.soldes, historique: [] }, paiements: lire().ventes.filter((v) => v.compte === id) });
  },
  jetons: (id, formule, qte) => {
    const g = lire().garages.find((x) => x.id === id);
    if ((g.soldes[formule] || 0) + qte < 0) return Promise.reject(new Error('Le solde ne peut pas devenir négatif.'));
    g.soldes = { ...g.soldes, [formule]: (g.soldes[formule] || 0) + qte };
    return attendre({ soldes: g.soldes, historique: [] });
  },
  bloquer: (id, bloque) => {
    lire().garages.find((x) => x.id === id).bloque = !!bloque;
    return attendre({ bloque: !!bloque });
  },
  ventes: () => attendre({ ventes: lire().ventes, stripe: true }), // pas d'alerte Stripe dans la démo
  // pastille du menu : messages non lus + nouveaux dossiers
  aTraiter: () => lire().dossiers.reduce((a, d) => a + (d.vu ? 0 : 1) + d.messages.filter((m) => m.auteur === 'garage' && !m.lu).length, 0),
};
