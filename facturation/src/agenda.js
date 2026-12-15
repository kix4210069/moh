// Agenda du garage : poses et rendez-vous clients.
import { isoLocal } from './data';

export const TYPES_RDV = {
  pose: { label: 'Pose', classe: 'bg-(--accent) text-(--accent-ink)', point: 'bg-(--accent)' },
  rdv: { label: 'RDV client', classe: 'bg-violet-600 text-white', point: 'bg-violet-600' },
  expertise: { label: 'Expertise', classe: 'bg-amber-500 text-white', point: 'bg-amber-500' },
  autre: { label: 'Autre', classe: 'bg-stone-600 text-white', point: 'bg-stone-600' },
};

export const STATUTS_RDV = { prevu: 'Prévu', fait: 'Fait', annule: 'Annulé' };
export const DUREES = [[30, '30 min'], [45, '45 min'], [60, '1 h'], [90, '1 h 30'], [120, '2 h'], [180, '3 h'], [240, '4 h'], [480, 'Journée']];

export const minutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const finRdv = (r) => hhmm(minutes(r.debut) + r.duree);

export const lundiDe = (d) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
export const plusJours = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export const titreRdv = (r) => [TYPES_RDV[r.type]?.label || 'RDV', r.client, r.immat].filter(Boolean).join(' · ');

export const nouveauRdv = (champs = {}) => ({
  id: `R-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  type: 'pose',
  date: isoLocal(new Date()),
  debut: '09:00',
  duree: 120,
  client: '',
  tel: '',
  immat: '',
  vehicule: '',
  vitrage: 'Pare-brise',
  lieu: 'Atelier',
  dossier: '',
  notes: '',
  statut: 'prevu',
  ...champs,
});

// Pré-remplit un rendez-vous à partir d'un dossier
export const depuisDossier = (f) => ({
  dossier: f.id,
  client: f.client?.nom || '',
  tel: f.client?.tel || '',
  immat: f.vehicule?.immat || '',
  vehicule: `${f.vehicule?.marque || ''} ${f.vehicule?.modele || ''}`.trim(),
  vitrage: f.sinistre?.vitrage || 'Pare-brise',
});

// Lien « Ajouter à Google Agenda » (sans connexion : Google ouvre l'événement pré-rempli)
export function lienGoogle(r) {
  const fmt = (date, h) => `${date.replaceAll('-', '')}T${h.replace(':', '')}00`;
  const finMin = minutes(r.debut) + r.duree;
  const dateFin = finMin >= 1440 ? isoLocal(plusJours(new Date(r.date + 'T12:00'), 1)) : r.date;
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: titreRdv(r),
    dates: `${fmt(r.date, r.debut)}/${fmt(dateFin, hhmm(finMin))}`,
    ctz: 'Europe/Paris',
    details: [r.vitrage && `Vitrage : ${r.vitrage}`, r.tel && `Tél : ${r.tel}`, r.dossier && `Dossier : ${r.dossier}`, r.notes].filter(Boolean).join('\n'),
    location: r.lieu || '',
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

// Répartit les rendez-vous qui se chevauchent sur plusieurs colonnes dans une journée
export function colonnes(liste) {
  const tries = [...liste].sort((a, b) => minutes(a.debut) - minutes(b.debut) || b.duree - a.duree);
  const res = [];
  let groupe = [];
  let finGroupe = -1;
  const fermer = () => {
    const n = Math.max(1, ...groupe.map((g) => g.col + 1));
    for (const g of groupe) res.push({ ...g, n });
    groupe = [];
  };
  for (const r of tries) {
    const d = minutes(r.debut);
    if (d >= finGroupe) { fermer(); finGroupe = -1; }
    const prises = new Set(groupe.filter((g) => minutes(g.r.debut) + g.r.duree > d).map((g) => g.col));
    let col = 0;
    while (prises.has(col)) col++;
    groupe.push({ r, col });
    finGroupe = Math.max(finGroupe, d + r.duree);
  }
  fermer();
  return res;
}

// Rendez-vous d'essai pour les dossiers d'essai, répartis sur la semaine en cours
export function rdvEssais(dossiers) {
  const lundi = lundiDe(new Date());
  const j = (n) => isoLocal(plusJours(lundi, n));
  const parImmat = Object.fromEntries(dossiers.map((f) => [f.vehicule?.immat, f]));
  const avec = (immat, champs) => nouveauRdv({ ...(parImmat[immat] ? depuisDossier(parImmat[immat]) : {}), essai: true, ...champs });
  return [
    avec('AA-001-AA', { type: 'rdv', date: j(0), debut: '10:00', duree: 30, notes: 'Constat du bris, prise des documents.' }),
    avec('BB-002-BB', { type: 'pose', date: j(1), debut: '09:00', duree: 150, notes: 'Calibrage caméra ADAS après la pose.' }),
    avec('CC-003-CC', { type: 'pose', date: j(2), debut: '14:00', duree: 90, statut: 'fait' }),
    avec('DD-004-DD', { type: 'expertise', date: j(3), debut: '11:00', duree: 60, lieu: 'Chez le client' }),
    avec('EE-005-EE', { type: 'pose', date: j(4), debut: '08:30', duree: 180 }),
    nouveauRdv({ essai: true, type: 'autre', date: j(4), debut: '16:00', duree: 60, client: 'Livraison fournisseur', vitrage: '', notes: 'Réception des pare-brise commandés.' }),
  ];
}
