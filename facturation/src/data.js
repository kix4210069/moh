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
  brouillon: { label: 'Brouillon', cls: 'bg-white/10 text-white/70' },
  envoyee: { label: 'Envoyée', cls: 'bg-sky-500/20 text-sky-300' },
  payee: { label: 'Payée', cls: 'bg-emerald-500/20 text-emerald-300' },
};

export const ENTREPRISE = {
  nom: 'Mon Entreprise Vitrage Auto',
  adresse: '1 rue Exemple, 75000 Paris',
  siret: 'SIRET 000 000 000 00000',
  tva: 'TVA FR00000000000',
  tel: '01 00 00 00 00',
};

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
