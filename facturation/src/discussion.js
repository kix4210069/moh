// Discussion garage ↔ gestionnaire : messages prêts à l'emploi selon l'avancement du dossier.
import { DOCS } from './documents';
import { DOCS_REQUIS, avancement } from './avancement';

// Relances et points d'étape proposés au gestionnaire (il peut les modifier avant l'envoi).
export function suggestionsGestion(f) {
  const { etapes } = avancement(f);
  const fait = Object.fromEntries(etapes.map((e) => [e.cle, e.fait]));
  const docs = f.documents || {};
  const manquants = DOCS_REQUIS.filter((d) => !docs[d]).map((d) => DOCS[d].label.toLowerCase());
  const assureur = f.assurance?.compagnie || "l'assurance";
  const s = [];
  if (!(f.messages || []).length) s.push(['Prise en charge', `Bonjour, nous prenons en charge le dossier ${f.id} (${f.client?.nom || 'client'}). Nous vous tiendrons informé de chaque avancée ici.`]);
  if (!fait.documents) s.push(['Relance documents', `Bonjour, pour avancer sur le dossier ${f.id}, il nous manque : ${manquants.join(' et ')}. Pouvez-vous les déposer dans le dossier ?`]);
  else if (!f.cession) s.push(['Relance cession', `Les documents sont bien reçus (20 %). Il reste à faire signer la cession de créance au client.`]);
  if (f.cession && !(f.photos || []).length) s.push(['Relance photos', `Merci d'ajouter les photos du vitrage remplacé : sans elles, nous ne pouvons pas envoyer le dossier à ${assureur}.`]);
  if (fait.travaux && !fait.envoi) s.push(['Dossier complet', `Le dossier est complet (50 %). Nous l'envoyons à ${assureur}.`]);
  if (fait.envoi && !fait.paiement) s.push(["Relance assurance", `Nous avons relancé ${assureur} pour le dossier ${f.id}. Nous attendons leur retour et revenons vers vous dès que possible.`]);
  if (fait.paiement) s.push(['Clôture', `Le paiement de ${assureur} est arrivé : le dossier ${f.id} est clôturé. Merci pour votre confiance !`]);
  return s;
}

export const SUGGESTIONS_GARAGE = [
  ['Où en est-on ?', 'Bonjour, où en est le dossier ? Merci.'],
  ['Documents', 'Avez-vous bien reçu tous les documents ? Faut-il autre chose ?'],
  ['Assurance', "L'assurance a-t-elle répondu ?"],
];

// Messages gardés dans le dossier (version Claude / navigateur) : non lus côté garage.
export function nonLusLocal(f, cote = 'garage') {
  const vu = f.lu?.[cote] || 0;
  return (f.messages || []).filter((m) => m.auteur !== cote && m.id > vu).length;
}

export const nouveauMessage = (auteur, nom, texte, auto = false) => ({
  id: Date.now() * 1000 + Math.floor(Math.random() * 1000),
  auteur,
  nom,
  texte: texte.trim(),
  auto,
  date: Date.now(),
});
