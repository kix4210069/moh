// Catalogue de prestations bris de glace (prix HT, modifiables)
export const CATALOGUE = [
  { code: 'PB', label: 'Pare-brise', prix: 380 },
  { code: 'PBC', label: 'Pare-brise avec capteur pluie/caméra', prix: 620 },
  { code: 'LAR', label: 'Lunette arrière', prix: 340 },
  { code: 'VL', label: 'Vitre latérale', prix: 180 },
  { code: 'TRI', label: 'Custode / triangle', prix: 150 },
  { code: 'REP', label: "Réparation d'impact", prix: 70 },
  { code: 'ADAS', label: 'Calibrage caméra ADAS', prix: 160 },
  { code: 'KIT', label: 'Kit de collage + joint', prix: 35 },
  { code: 'MO', label: "Main d'œuvre (heure)", prix: 60 },
];

export const TVA = 0.2;

export const STATUTS = {
  brouillon: { label: 'Brouillon', cls: 'bg-stone-900/5 text-stone-600' },
  autorise: { label: 'Travaux autorisés', cls: 'bg-sky-100 text-sky-800' },
  envoyee: { label: 'Envoyée', cls: 'bg-amber-100 text-amber-800' },
  payee: { label: 'Payée', cls: 'bg-emerald-100 text-emerald-800' },
};

export const ENTREPRISE = {
  nom: 'Mon Atelier Vitrage Auto',
  adresse: '1 rue Exemple, 75000 Paris',
  siret: '000 000 000 00000',
  tva: 'FR00000000000',
  tel: '01 00 00 00 00',
  email: '',
  ville: '',
};

// Les travaux sont autorisés à partir de ce statut : la cession de créance devient disponible.
export const AUTORISE = ['autorise', 'envoyee', 'payee'];

export const VITRAGES = ['Pare-brise', 'Lunette arrière', 'Vitre latérale avant', 'Vitre latérale arrière', 'Toit vitré', 'Custode', 'Rétroviseur'];

export const DEMO = [
  {
    id: 'F-2026-0001',
    date: '2026-11-28',
    statut: 'payee',
    client: { nom: 'Jean Dupont', adresse: '12 av. de la Gare, Lyon', tel: '06 11 22 33 44' },
    vehicule: { immat: 'AB-123-CD', marque: 'Peugeot', modele: '308' },
    assurance: { compagnie: 'MAAF', police: 'P-998877', sinistre: 'S-2026-4411', franchise: 75 },
    lignes: [
      { label: 'Pare-brise avec capteur pluie/caméra', qte: 1, prix: 620 },
      { label: 'Calibrage caméra ADAS', qte: 1, prix: 160 },
      { label: 'Kit de collage + joint', qte: 1, prix: 35 },
    ],
  },
  {
    id: 'F-2026-0002',
    date: '2026-12-04',
    statut: 'envoyee',
    client: { nom: 'Sarah Martin', adresse: '5 rue Victor Hugo, Lille', tel: '07 55 66 77 88' },
    vehicule: { immat: 'EF-456-GH', marque: 'Renault', modele: 'Clio V' },
    assurance: { compagnie: 'AXA', police: 'AX-1234', sinistre: 'AX-S-7788', franchise: 0 },
    lignes: [{ label: "Réparation d'impact", qte: 2, prix: 70 }],
  },
];

// ---------- Jeu de démonstration (historique réaliste sur ~11 mois) ----------
const NOMS = ['Jean Dupont', 'Sarah Martin', 'Karim Benali', 'Julie Bernard', 'Thomas Petit', 'Inès Moreau', 'Lucas Garnier', 'Camille Roux', 'Nadia Haddad', 'Hugo Lefèvre', 'Emma Fontaine', 'Yanis Mercier', 'Léa Chevalier', 'Mehdi Laurent', 'Chloé Girard', 'Antoine Blanc'];
const VILLES = ['Lyon', 'Lille', 'Marseille', 'Nantes', 'Toulouse', 'Bordeaux', 'Paris', 'Rennes'];
const VEHICULES = [['Peugeot', '308'], ['Renault', 'Clio V'], ['Citroën', 'C3'], ['Volkswagen', 'Golf 8'], ['Toyota', 'Yaris'], ['Dacia', 'Sandero'], ['Tesla', 'Model 3'], ['BMW', 'Série 1'], ['Renault', 'Mégane'], ['Peugeot', '2008']];
const ASSUREURS = ['MAAF', 'AXA', 'MACIF', 'Allianz', 'Groupama', 'MATMUT', 'GMF'];
const FORMULES = [
  ['PBC', 'ADAS', 'KIT'],
  ['PB', 'KIT'],
  ['REP'],
  ['VL'],
  ['LAR', 'KIT'],
  ['PB', 'KIT', 'MO'],
  ['REP', 'REP'],
  ['TRI'],
];

function prng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const isoLocal = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function genererDemo(n = 64) {
  const r = prng(42);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const today = new Date();
  const dates = Array.from({ length: n }, () => {
    const d = new Date(today);
    d.setDate(d.getDate() - Math.floor(r() * 330));
    return d;
  }).sort((a, b) => a - b);
  const compteurs = {};
  return dates.map((d) => {
    const annee = d.getFullYear();
    compteurs[annee] = (compteurs[annee] || 0) + 1;
    const age = (today - d) / 864e5;
    const statut = age > 30 ? (r() < 0.92 ? 'payee' : 'envoyee') : age > 7 ? (r() < 0.5 ? 'payee' : 'envoyee') : pick(['brouillon', 'envoyee', 'payee']);
    const [marque, modele] = pick(VEHICULES);
    const L = () => String.fromCharCode(65 + Math.floor(r() * 26));
    const lignes = {};
    for (const code of pick(FORMULES)) {
      const c = CATALOGUE.find((x) => x.code === code);
      lignes[code] = lignes[code] ? { ...lignes[code], qte: lignes[code].qte + 1 } : { label: c.label, qte: 1, prix: c.prix };
    }
    return {
      id: `F-${annee}-${String(compteurs[annee]).padStart(4, '0')}`,
      date: isoLocal(d),
      statut,
      client: { nom: pick(NOMS), adresse: `${1 + Math.floor(r() * 80)} rue de la République, ${pick(VILLES)}`, tel: `06 ${Math.floor(10 + r() * 89)} ${Math.floor(10 + r() * 89)} ${Math.floor(10 + r() * 89)} ${Math.floor(10 + r() * 89)}` },
      vehicule: { immat: `${L()}${L()}-${Math.floor(100 + r() * 899)}-${L()}${L()}`, marque, modele },
      assurance: { compagnie: pick(ASSUREURS), police: `P-${Math.floor(1e5 + r() * 9e5)}`, sinistre: `S-${annee}-${Math.floor(1000 + r() * 8999)}`, franchise: pick([0, 0, 50, 75, 100]) },
      lignes: Object.values(lignes),
    };
  });
}

// ---------- Jetons ----------
// Un jeton est consommé à la création d'une facture, selon la formule choisie.
export const FORMULES_JETON = {
  simple: {
    label: 'Facture simple',
    court: 'Simple',
    prix: 8,
    desc: "Vous éditez la facture et faites vous-même la déclaration à l'assurance.",
  },
  complet: {
    label: 'Dossier complet bris de glace',
    court: 'Dossier complet',
    prix: 25,
    desc: "Nous gérons la déclaration à l'assurance, les pièces du dossier et le suivi du règlement.",
  },
};

// Lots de jetons : plus le lot est gros, plus le jeton revient moins cher (remises modifiables)
export const PACKS = [
  { qte: 1, remise: 0 },
  { qte: 10, remise: 0.05 },
  { qte: 25, remise: 0.1, populaire: true },
  { qte: 50, remise: 0.15 },
  { qte: 100, remise: 0.2 },
];

export const prixPack = (formule, pack) =>
  Math.round(FORMULES_JETON[formule].prix * pack.qte * (1 - pack.remise) * 100) / 100;
