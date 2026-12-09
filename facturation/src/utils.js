import { TVA } from './data';

export const eur = (n) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0);

export function totaux(f) {
  const ht = f.lignes.reduce((s, l) => s + Number(l.qte || 0) * Number(l.prix || 0), 0);
  const tva = ht * TVA;
  const ttc = ht + tva;
  const franchise = Math.min(Number(f.assurance?.franchise || 0), ttc);
  return { ht, tva, ttc, franchise, partAssurance: ttc - franchise };
}

export function prochainNumero(factures) {
  const annee = new Date().getFullYear();
  const n =
    Math.max(
      0,
      ...factures
        .filter((f) => f.id.startsWith(`F-${annee}-`))
        .map((f) => Number(f.id.split('-')[2]) || 0)
    ) + 1;
  return `F-${annee}-${String(n).padStart(4, '0')}`;
}
