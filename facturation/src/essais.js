// Dossiers d'essai : 5 dossiers fictifs, un à chaque étape d'avancement (0, 20, 50, 80, 100 %).
// Ils portent `essai: true` pour pouvoir être retirés d'un clic.
import { isoLocal } from './data';
import { prochainNumero } from './utils';
import { SERVEUR } from './api';

const svg = (contenu, l, h) =>
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${h}" viewBox="0 0 ${l} ${h}">${contenu}</svg>`);

// Photo fictive d'un vitrage remplacé (dessin, pas une vraie photo)
const photo = (titre, teinte) =>
  svg(
    `<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${teinte}"/><stop offset="1" stop-color="#e7eef3"/></linearGradient>
     <linearGradient id="v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe6f5"/><stop offset=".5" stop-color="#9cc7e4"/><stop offset="1" stop-color="#6fa6cf"/></linearGradient></defs>
     <rect width="640" height="480" fill="url(#c)"/>
     <path d="M80 400 Q90 250 170 170 L470 170 Q550 250 560 400 Z" fill="#3b4652"/>
     <path d="M120 380 Q135 260 195 200 L445 200 Q505 260 520 380 Z" fill="url(#v)"/>
     <path d="M210 215 L260 215 L170 370 L130 370 Z" fill="#fff" opacity=".35"/>
     <rect x="0" y="420" width="640" height="60" fill="rgba(0,0,0,.55)"/>
     <text x="24" y="458" font-family="Arial" font-size="24" fill="#fff">${titre} · photo d'essai</text>`,
    640,
    480
  );

const signature = (d) => svg(`<path d="${d}" fill="none" stroke="#1c2a44" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`, 300, 110);
const SIG_A = 'M20 70 C40 20 60 20 55 60 S80 90 100 50 S130 30 140 60 S170 80 190 45 L230 55 M200 80 L280 70';
const SIG_B = 'M25 60 Q50 15 70 60 T120 55 Q140 30 160 65 T220 50 Q250 40 275 70';

const MODELES = [
  {
    client: { nom: 'Paul Essai', adresse: '3 rue des Lilas, Nantes', tel: '06 00 00 00 01', email: 'paul.essai@exemple.fr' },
    vehicule: { immat: 'AA-001-AA', marque: 'Renault', modele: 'Clio V', vin: 'VF1ESSAI000000001', km: '42000' },
    assurance: { compagnie: 'Assureur Exemple', police: 'P-100001', sinistre: 'S-ESSAI-01', franchise: 0, adresse: '1 place de l’Exemple, Paris', email: 'sinistres@exemple.fr' },
    sinistre: { lieu: 'Nantes', vitrage: 'Pare-brise' },
    lignes: [{ label: 'Pare-brise', qte: 1, prix: 390 }, { label: 'Kit de collage + joint', qte: 1, prix: 35 }],
  },
  {
    client: { nom: 'Claire Démo', adresse: '18 avenue du Parc, Lyon', tel: '06 00 00 00 02', email: 'claire.demo@exemple.fr' },
    vehicule: { immat: 'BB-002-BB', marque: 'Peugeot', modele: '2008', vin: 'VF3ESSAI000000002', km: '61000' },
    assurance: { compagnie: 'Assureur Exemple', police: 'P-100002', sinistre: 'S-ESSAI-02', franchise: 75, adresse: '1 place de l’Exemple, Paris', email: 'sinistres@exemple.fr' },
    sinistre: { lieu: 'Lyon', vitrage: 'Pare-brise' },
    lignes: [{ label: 'Pare-brise avec capteur pluie/caméra', qte: 1, prix: 620 }, { label: 'Calibrage caméra ADAS', qte: 1, prix: 160 }],
  },
  {
    client: { nom: 'Marc Test', adresse: '7 rue Nationale, Lille', tel: '06 00 00 00 03', email: 'marc.test@exemple.fr' },
    vehicule: { immat: 'CC-003-CC', marque: 'Citroën', modele: 'C3', vin: 'VF7ESSAI000000003', km: '88000' },
    assurance: { compagnie: 'Assureur Exemple', police: 'P-100003', sinistre: 'S-ESSAI-03', franchise: 50, adresse: '1 place de l’Exemple, Paris', email: 'sinistres@exemple.fr' },
    sinistre: { lieu: 'Lille', vitrage: 'Vitre latérale avant' },
    lignes: [{ label: 'Vitre latérale avant', qte: 1, prix: 210 }],
  },
  {
    client: { nom: 'Nora Exemple', adresse: '25 boulevard de la Mer, Marseille', tel: '06 00 00 00 04', email: 'nora.exemple@exemple.fr' },
    vehicule: { immat: 'DD-004-DD', marque: 'Toyota', modele: 'Yaris', vin: 'JTDESSAI000000004', km: '35000' },
    assurance: { compagnie: 'Assureur Exemple', police: 'P-100004', sinistre: 'S-ESSAI-04', franchise: 0, adresse: '1 place de l’Exemple, Paris', email: 'sinistres@exemple.fr' },
    sinistre: { lieu: 'Marseille', vitrage: 'Lunette arrière' },
    lignes: [{ label: 'Lunette arrière', qte: 1, prix: 340 }, { label: 'Kit de collage + joint', qte: 1, prix: 35 }],
  },
  {
    client: { nom: 'Louis Fictif', adresse: '9 rue du Port, Bordeaux', tel: '06 00 00 00 05', email: 'louis.fictif@exemple.fr' },
    vehicule: { immat: 'EE-005-EE', marque: 'Volkswagen', modele: 'Golf 8', vin: 'WVWESSAI00000005', km: '52000' },
    assurance: { compagnie: 'Assureur Exemple', police: 'P-100005', sinistre: 'S-ESSAI-05', franchise: 75, adresse: '1 place de l’Exemple, Paris', email: 'sinistres@exemple.fr' },
    sinistre: { lieu: 'Bordeaux', vitrage: 'Pare-brise' },
    lignes: [{ label: 'Pare-brise avec capteur pluie/caméra', qte: 1, prix: 620 }, { label: 'Calibrage caméra ADAS', qte: 1, prix: 160 }],
  },
];

export function genererEssais(factures) {
  const jour = (n) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return isoLocal(d);
  };
  const instant = (n) => new Date(Date.now() - n * 864e5).toISOString();
  const liste = [...factures];
  return MODELES.map((m, etape) => {
    // etape : 0 → 0 %, 1 → 20 %, 2 → 50 %, 3 → 80 %, 4 → 100 %
    const anciennete = 0; // datés d'aujourd'hui : ils apparaissent en tête de liste
    const f = {
      ...m,
      id: prochainNumero(liste),
      essai: true,
      formule: 'complet',
      date: jour(anciennete),
      statut: etape >= 4 ? 'payee' : etape >= 3 ? 'envoyee' : etape >= 2 ? 'autorise' : 'brouillon',
      sinistre: { ...m.sinistre, date: jour(3 + etape) },
      controle: { date: '', echeance: '', resultat: '' },
    };
    if (etape >= 1) f.documents = { carteGrise: jour(anciennete), assurance: jour(anciennete), ...(etape % 2 ? {} : { controle: jour(anciennete) }) };
    if (etape >= 2) {
      f.cession = { date: instant(0), empreinte: '', signatureCedant: signature(SIG_A), signatureCessionnaire: signature(SIG_B), navigateur: 'Dossier d’essai' };
      f.photos = [{ data: photo(m.sinistre.vitrage, '#dfe8ee'), date: instant(0) }, { data: photo(`${m.sinistre.vitrage} (vue 2)`, '#e9e2d8'), date: instant(0) }];
    }
    if (etape >= 3) f.envoiAssurance = jour(0);
    if (etape >= 4) f.paiement = jour(0);
    // Quelques échanges d'exemple avec le gestionnaire (en ligne, la discussion est gardée sur le serveur)
    if (!SERVEUR && etape >= 1) {
      const t0 = Date.now() - 3 * 3600e3;
      const msg = (i, auteur, texte, auto = false) => ({ id: (t0 + i * 600e3) * 1000, auteur, nom: auteur === 'gestion' ? 'Gestionnaire' : 'Mon garage', texte, auto, date: t0 + i * 600e3 });
      f.messages = [msg(0, 'gestion', `Bonjour, nous prenons en charge le dossier ${f.id} (${m.client.nom}). Nous vous tiendrons informé ici.`)];
      if (etape === 1) f.messages.push(msg(1, 'gestion', 'Documents bien reçus (20 %). Il reste à faire signer la cession de créance au client.'));
      if (etape === 2) f.messages.push(msg(1, 'garage', 'Cession signée et photos ajoutées. Vous pouvez envoyer ?'), msg(2, 'gestion', "Parfait, le dossier est complet (50 %). Nous l'envoyons à l'assurance aujourd'hui."));
      if (etape >= 3) f.messages.push(msg(1, 'gestion', "Dossier envoyé à l'assurance. Avancement : 80 %.", true));
      if (etape === 3) f.messages.push(msg(2, 'garage', "Merci ! Vous avez un délai de réponse de l'assurance ?"), msg(3, 'gestion', 'En général 2 à 3 semaines. Nous les relançons dans 10 jours sans nouvelles.'));
      if (etape === 4) f.messages.push(msg(2, 'gestion', "Paiement de l'assurance reçu. Dossier terminé : 100 %.", true));
      // le dernier message du gestionnaire reste « non lu » pour montrer la pastille
      f.lu = { garage: f.messages.at(-2)?.id || 0 };
    }
    liste.push(f);
    return f;
  });
}
