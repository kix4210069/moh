import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Coins, FileText, ShieldCheck, Check, ShoppingCart, X, History, Info, Lock, Loader2, CreditCard } from 'lucide-react';
import { FORMULES_JETON, PACKS, TVA, prixPack } from '../data';
import { eur } from '../utils';
import { CountUp } from './Charts';

const ICONES = { simple: FileText, complet: ShieldCheck };

export default function Jetons({ portefeuille, onAcheter, modePaiement = 'demo', message }) {
  const [formule, setFormule] = useState('complet');
  const [pack, setPack] = useState(PACKS[2]);
  const [confirmer, setConfirmer] = useState(false);
  const [merci, setMerci] = useState(null);
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState('');

  const F = FORMULES_JETON[formule];
  const ht = prixPack(formule, pack);
  const sansRemise = F.prix * pack.qte;

  const acheter = async () => {
    setAttente(true);
    setErreur('');
    try {
      await onAcheter(formule, pack.qte, ht);
      if (modePaiement === 'stripe') return; // la page de paiement Stripe s'ouvre
      setConfirmer(false);
      setMerci(`${pack.qte} jeton${pack.qte > 1 ? 's' : ''} « ${F.court} » ajouté${pack.qte > 1 ? 's' : ''} à votre solde.`);
      setTimeout(() => setMerci(null), 4000);
    } catch (e) {
      setErreur(e?.message || 'Le paiement a échoué. Réessayez.');
    } finally {
      if (modePaiement !== 'stripe') setAttente(false);
    }
  };
  const LIBELLES = { achat: 'Achat', offert: "Offert à l'inscription", admin: 'Ajustement du gestionnaire' };

  return (
    <section className="space-y-6">
      {message && (
        <p className={`flex items-center gap-2 rounded-xl p-3 text-sm ${message.attente ? 'bg-sky-50 text-sky-800' : message.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
          {message.attente && <Loader2 size={16} className="animate-spin" />} {message.texte}
        </p>
      )}
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Jetons</h1>
        <p className="text-sm text-stone-500">Chaque facture créée consomme un jeton de la formule choisie. Achetez par lots pour payer moins cher.</p>
      </div>

      {/* Soldes */}
      <div className="grid gap-4 sm:grid-cols-2">
        {Object.entries(FORMULES_JETON).map(([k, f]) => {
          const Icon = ICONES[k];
          const solde = portefeuille.soldes[k] || 0;
          return (
            <motion.div key={k} whileHover={{ y: -5 }} className="glass-card flex items-center gap-4 rounded-2xl p-5">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-(--accent) to-(--accent-deep) text-(--accent-ink)">
                <Icon size={22} />
              </div>
              <div className="flex-1">
                <p className="text-sm text-stone-500">{f.label}</p>
                <p className="text-3xl font-bold tracking-tight">
                  <CountUp value={solde} /> <span className="text-base font-medium text-stone-500">jeton{solde > 1 ? 's' : ''}</span>
                </p>
              </div>
              {solde < 3 && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
                  {solde === 0 ? 'Épuisé' : 'Bientôt épuisé'}
                </span>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Boutique */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-soft space-y-5 rounded-2xl p-5 lg:col-span-8">
          <h3 className="font-semibold text-(--accent-text)">1. Choisissez la formule</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries(FORMULES_JETON).map(([k, f]) => {
              const Icon = ICONES[k];
              const actif = formule === k;
              return (
                <button
                  key={k}
                  onClick={() => setFormule(k)}
                  className={`relative rounded-2xl border-2 bg-white/80 p-4 text-left transition ${
                    actif ? 'border-(--accent) shadow-[0_8px_24px_-12px_var(--accent)]' : 'border-transparent hover:border-stone-200'
                  }`}
                >
                  {actif && (
                    <motion.span layoutId="formule-ok" className="absolute top-3 right-3 grid h-6 w-6 place-items-center rounded-full bg-(--accent) text-(--accent-ink)">
                      <Check size={14} />
                    </motion.span>
                  )}
                  <Icon size={20} className="text-(--accent-text)" />
                  <p className="mt-2 font-semibold">{f.label}</p>
                  <p className="mt-1 text-xs text-stone-500">{f.desc}</p>
                  <p className="mt-3 text-2xl font-bold">
                    {eur(f.prix)} <span className="text-sm font-medium text-stone-500">HT / facture</span>
                  </p>
                </button>
              );
            })}
          </div>

          <h3 className="pt-2 font-semibold text-(--accent-text)">2. Choisissez le nombre de jetons</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {PACKS.map((p) => {
              const actif = pack.qte === p.qte;
              const total = prixPack(formule, p);
              return (
                <motion.button
                  key={p.qte}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setPack(p)}
                  className={`relative rounded-2xl border-2 bg-white/80 p-4 text-center transition ${
                    actif ? 'border-(--accent) bg-white shadow-[0_8px_24px_-12px_var(--accent)]' : 'border-transparent hover:border-stone-200'
                  }`}
                >
                  {p.populaire && (
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-(--accent-2) px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-(--accent-2-ink)">
                      Le plus choisi
                    </span>
                  )}
                  <p className="text-3xl font-bold">{p.qte}</p>
                  <p className="text-xs text-stone-500">jeton{p.qte > 1 ? 's' : ''}</p>
                  <p className="mt-2 text-sm font-semibold">{eur(total)} HT</p>
                  <p className="text-[11px] text-stone-500">{eur(total / p.qte)} / jeton</p>
                  {p.remise > 0 && (
                    <span className="mt-2 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                      −{Math.round(p.remise * 100)} %
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Récapitulatif */}
        <div className="glass-card h-fit space-y-3 rounded-2xl p-5 lg:sticky lg:top-6 lg:col-span-4">
          <h3 className="flex items-center gap-2 font-semibold"><ShoppingCart size={18} /> Récapitulatif</h3>
          <p className="text-sm text-stone-600">
            {pack.qte} jeton{pack.qte > 1 ? 's' : ''} « {F.label} »
          </p>
          <div className="space-y-1 border-t border-stone-200 pt-3 text-sm">
            <Ligne k={`${pack.qte} × ${eur(F.prix)}`} v={eur(sansRemise)} />
            {pack.remise > 0 && <Ligne k={`Remise −${Math.round(pack.remise * 100)} %`} v={`−${eur(sansRemise - ht)}`} cls="text-emerald-700" />}
            <Ligne k="Total HT" v={eur(ht)} cls="font-semibold" />
            <Ligne k="TVA 20 %" v={eur(ht * TVA)} />
            <Ligne k="Total TTC" v={eur(ht * (1 + TVA))} cls="border-t border-stone-200 pt-2 text-lg font-bold" />
          </div>
          <p className="text-xs text-stone-500">Soit {eur(ht / pack.qte)} HT par facture.</p>
          <button onClick={() => { setErreur(''); setConfirmer(true); }} disabled={modePaiement === 'indisponible'} className="btn btn-primary w-full justify-center py-3 disabled:opacity-40">
            <Coins size={16} /> Acheter {pack.qte} jeton{pack.qte > 1 ? 's' : ''}
          </button>
          {modePaiement === 'stripe' && <p className="flex items-center justify-center gap-1.5 text-xs text-stone-500"><Lock size={12} /> Paiement sécurisé par carte bancaire (Stripe)</p>}
          {modePaiement === 'indisponible' && <p className="text-center text-xs text-amber-800">Le paiement en ligne n'est pas encore activé.</p>}
          <AnimatePresence>
            {merci && (
              <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl bg-emerald-100 p-3 text-sm text-emerald-800">
                {merci}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Historique */}
      <div className="glass-soft rounded-2xl p-5">
        <h3 className="mb-3 flex items-center gap-2 font-semibold text-(--accent-text)"><History size={18} /> Historique</h3>
        {portefeuille.historique.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">Aucun mouvement pour l'instant. Achetez un lot de jetons pour commencer.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-xs text-stone-500">
                <tr>
                  <th className="p-2 font-medium">Date</th>
                  <th className="p-2 font-medium">Mouvement</th>
                  <th className="p-2 font-medium">Formule</th>
                  <th className="p-2 text-right font-medium">Jetons</th>
                  <th className="p-2 text-right font-medium">Montant HT</th>
                </tr>
              </thead>
              <tbody>
                {[...portefeuille.historique].reverse().map((h, i) => (
                  <tr key={i} className="border-t border-stone-200/70">
                    <td className="p-2 whitespace-nowrap text-stone-600">{new Date(h.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                    <td className="p-2">{LIBELLES[h.type] || `Facture ${h.facture}`}{h.motif ? <span className="text-stone-500"> · {h.motif}</span> : null}</td>
                    <td className="p-2 text-stone-600">{FORMULES_JETON[h.formule].court}</td>
                    <td className={`p-2 text-right font-semibold ${h.qte > 0 ? 'text-emerald-700' : 'text-stone-700'}`}>
                      {h.qte > 0 ? '+' : ''}{h.qte}
                    </td>
                    <td className="p-2 text-right whitespace-nowrap">{h.montant ? eur(h.montant) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation */}
      <AnimatePresence>
        {confirmer && (
          <motion.div
            className="fixed inset-0 z-50 grid place-items-center bg-stone-900/30 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirmer(false)}
          >
            <motion.div
              initial={{ scale: 0.92, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card w-full max-w-md space-y-4 rounded-3xl p-6"
            >
              <div className="flex items-start justify-between">
                <h3 className="text-lg font-semibold">Confirmer l'achat</h3>
                <button onClick={() => setConfirmer(false)} className="text-stone-400 hover:text-stone-700"><X size={18} /></button>
              </div>
              <p className="text-sm text-stone-600">
                {pack.qte} jeton{pack.qte > 1 ? 's' : ''} « {F.label} » pour <b>{eur(ht * (1 + TVA))} TTC</b> ({eur(ht)} HT).
              </p>
              {modePaiement === 'stripe' ? (
                <p className="flex gap-2 rounded-xl bg-sky-50 p-3 text-xs text-sky-900">
                  <Lock size={16} className="shrink-0" />
                  Vous allez être redirigé vers la page de paiement sécurisée Stripe. Vos jetons sont crédités dès le paiement accepté, et la facture vous est envoyée par email.
                </p>
              ) : (
                <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                  <Info size={16} className="shrink-0" />
                  {modePaiement === 'simule' ? 'Paiement simulé (serveur de test) : les jetons sont crédités directement.' : "Version de démonstration : aucun paiement n'est encore branché, les jetons sont crédités directement."}
                </p>
              )}
              {erreur && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{erreur}</p>}
              <div className="flex justify-end gap-2">
                <button onClick={() => setConfirmer(false)} className="btn btn-ghost">Annuler</button>
                <button onClick={acheter} disabled={attente} className="btn btn-primary">
                  {attente ? <Loader2 size={16} className="animate-spin" /> : modePaiement === 'stripe' ? <CreditCard size={16} /> : <Check size={16} />}
                  {modePaiement === 'stripe' ? `Payer ${eur(ht * (1 + TVA))}` : 'Confirmer'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

const Ligne = ({ k, v, cls = '' }) => (
  <div className={`flex justify-between ${cls}`}>
    <span>{k}</span>
    <span>{v}</span>
  </div>
);
