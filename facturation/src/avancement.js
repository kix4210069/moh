// État d'avancement d'un dossier, calculé à partir de ce qui a été fait.
//  20 % documents déposés (carte grise + mémo d'assurance ; contrôle technique s'il y en a un)
//  50 % cession de créance signée ET photos du vitrage remplacé
//  80 % documents envoyés à l'assurance
// 100 % paiement de l'assurance reçu

export const DOCS_REQUIS = ['carteGrise', 'assurance'];

export const ETAPES = [
  { pct: 20, cle: 'documents', label: 'Documents déposés', court: 'Documents' },
  { pct: 50, cle: 'travaux', label: 'Cession signée et photos du vitrage remplacé', court: 'Cession + photos' },
  { pct: 80, cle: 'envoi', label: "Envoyé à l'assurance", court: 'Envoyé' },
  { pct: 100, cle: 'paiement', label: "Paiement de l'assurance reçu", court: 'Payé' },
];

export const PALIERS = [0, 20, 50, 80, 100];

export function avancement(f) {
  const docs = f.documents || {};
  const fait = {
    documents: DOCS_REQUIS.every((d) => docs[d]),
    travaux: !!f.cession && (f.photos || []).length > 0,
    envoi: f.statut === 'envoyee' || f.statut === 'payee',
    paiement: f.statut === 'payee',
  };
  // Le gestionnaire peut fixer lui-même l'état du dossier (0, 20, 50, 80 ou 100 %).
  if (PALIERS.includes(f.etapeForcee)) {
    const etapes = ETAPES.map((e) => ({ ...e, fait: e.pct <= f.etapeForcee }));
    return { pct: f.etapeForcee, etapes, manque: [], prochaine: etapes.find((e) => !e.fait), force: true };
  }
  const etapes = ETAPES.map((e) => ({ ...e, fait: fait[e.cle] }));
  // On avance étape par étape : le pourcentage est celui de la dernière étape franchie sans trou.
  let pct = 0;
  for (const e of etapes) {
    if (!e.fait) break;
    pct = e.pct;
  }
  // Un dossier marqué payé ou envoyé atteint au moins ce palier, même si une pièce manque encore.
  if (fait.paiement) pct = 100;
  else if (fait.envoi) pct = Math.max(pct, 80);
  const manque = etapes.filter((e) => !e.fait && e.pct <= pct).map((e) => e.court);
  const prochaine = etapes.find((e) => !e.fait);
  return { pct, etapes, manque, prochaine };
}

// Photos du vitrage : réduites (1280 px, JPEG) pour rester légères dans le dossier.
export async function compresserPhoto(file, max = 1280, qualite = 0.75) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', qualite);
}
