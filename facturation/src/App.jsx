import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Bell, Triangle } from 'lucide-react';
import Scene from './components/Scene';
import Dashboard from './components/Dashboard';
import InvoiceList from './components/InvoiceList';
import InvoiceForm from './components/InvoiceForm';
import InvoicePreview from './components/InvoicePreview';
import { CATALOGUE, ENTREPRISE, genererDemo } from './data';
import { eur, prochainNumero } from './utils';

const KEY = 'factures-bris-de-glace';
const ANCIENNE_DEMO = ['F-2026-0001', 'F-2026-0002'];

function charger() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    // L'ancienne démo (2 factures) est remplacée par un historique complet
    if (Array.isArray(saved) && !(saved.length <= 2 && saved.every((f) => ANCIENNE_DEMO.includes(f.id)))) return saved;
  } catch {
    /* stockage indisponible */
  }
  return genererDemo();
}

const ONGLETS = [
  ['dashboard', 'Tableau de bord'],
  ['factures', 'Factures'],
  ['catalogue', 'Catalogue'],
];

export default function App() {
  const [factures, setFactures] = useState(charger);
  const [vue, setVue] = useState({ type: 'dashboard' });
  const [q, setQ] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(factures));
    } catch {
      /* stockage indisponible */
    }
  }, [factures]);

  const onglet = vue.type === 'form' || vue.type === 'apercu' ? 'factures' : vue.type;
  const nouvelle = () => setVue({ type: 'form', numero: prochainNumero(factures) });
  const save = (f) => {
    setFactures((all) => (all.some((x) => x.id === f.id) ? all.map((x) => (x.id === f.id ? f : x)) : [...all, f]));
    setVue({ type: 'factures' });
  };

  return (
    <>
      <Scene />
      <div className="mx-auto max-w-7xl p-3 sm:p-6 lg:p-10">
        <div className="glass-panel p-4 sm:p-7">
          {/* Barre du haut */}
          <header className="no-print mb-8 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-semibold">
              <Triangle size={18} className="fill-white/20" /> {ENTREPRISE.nom.split(' ').slice(-2).join(' ')}
            </div>
            <nav className="pill-nav order-3 w-full overflow-x-auto sm:order-none sm:w-auto">
              {ONGLETS.map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setVue({ type: k })}
                  className={`relative rounded-full px-4 py-1.5 text-sm whitespace-nowrap transition ${
                    onglet === k ? 'text-white' : 'text-white/70 hover:text-white'
                  }`}
                >
                  {onglet === k && (
                    <motion.span
                      layoutId="onglet"
                      className="absolute inset-0 rounded-full border border-emerald-200/40 bg-emerald-600/60 shadow-[0_0_18px_rgba(110,231,183,0.35)]"
                    />
                  )}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-sm">
                <Search size={14} className="text-white/60" />
                <input
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    if (vue.type !== 'factures') setVue({ type: 'factures' });
                  }}
                  placeholder="Rechercher…"
                  className="w-24 bg-transparent text-white placeholder-white/50 outline-none sm:w-32"
                />
              </label>
              <button title="Notifications" className="rounded-full border border-white/20 bg-white/10 p-2">
                <Bell size={14} />
              </button>
              <div className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-orange-600 text-xs font-bold">
                VA
              </div>
            </div>
          </header>

          <AnimatePresence mode="wait">
            <motion.div
              key={vue.type + (vue.facture?.id || '')}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              {vue.type === 'dashboard' && (
                <Dashboard factures={factures} onNew={nouvelle} onList={() => setVue({ type: 'factures' })} />
              )}
              {vue.type === 'factures' && (
                <InvoiceList
                  factures={factures}
                  q={q}
                  setQ={setQ}
                  onNew={nouvelle}
                  onView={(f) => setVue({ type: 'apercu', facture: f })}
                  onEdit={(f) => setVue({ type: 'form', facture: f })}
                  onDelete={(id) => setFactures((all) => all.filter((f) => f.id !== id))}
                  onStatut={(id, statut) => setFactures((all) => all.map((f) => (f.id === id ? { ...f, statut } : f)))}
                />
              )}
              {vue.type === 'form' && (
                <InvoiceForm initial={vue.facture} numero={vue.numero} onSave={save} onCancel={() => setVue({ type: 'factures' })} />
              )}
              {vue.type === 'apercu' && <InvoicePreview facture={vue.facture} onBack={() => setVue({ type: 'factures' })} />}
              {vue.type === 'catalogue' && (
                <section>
                  <h1 className="text-3xl font-semibold tracking-tight">Catalogue</h1>
                  <p className="mb-5 text-sm text-white/60">Tarifs HT proposés lors de la saisie d'une facture</p>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {CATALOGUE.map((c) => (
                      <motion.div whileHover={{ y: -5 }} key={c.code} className="glass-card rounded-2xl p-5">
                        <p className="text-xs font-medium text-stone-500">{c.code}</p>
                        <p className="font-medium text-stone-800">{c.label}</p>
                        <p className="mt-2 text-2xl font-bold text-stone-900">{eur(c.prix)}</p>
                      </motion.div>
                    ))}
                  </div>
                </section>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}
