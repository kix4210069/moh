import { useEffect, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { Search, Bell, Triangle, Settings, Coins } from 'lucide-react';
import Scene from './components/Scene';
import Dashboard from './components/Dashboard';
import InvoiceList from './components/InvoiceList';
import InvoiceForm from './components/InvoiceForm';
import InvoicePreview from './components/InvoicePreview';
import Parametres from './components/Parametres';
import Jetons from './components/Jetons';
import { THEME_DEFAUT, appliquerTheme } from './theme';
import { CATALOGUE, ENTREPRISE, genererDemo } from './data';
import { eur, prochainNumero } from './utils';

const KEY = 'factures-bris-de-glace';
const KEY_PARAMS = 'parametres-atelier';
const KEY_JETONS = 'jetons-atelier';

function chargerJetons() {
  try {
    const j = JSON.parse(localStorage.getItem(KEY_JETONS) || 'null');
    if (j && j.soldes) return j;
  } catch {
    /* stockage indisponible */
  }
  return { soldes: { simple: 0, complet: 0 }, historique: [] };
}

function chargerParametres() {
  const defaut = { entreprise: ENTREPRISE, logo: null, palette: [], theme: THEME_DEFAUT };
  try {
    const p = JSON.parse(localStorage.getItem(KEY_PARAMS) || 'null');
    if (p) return { ...defaut, ...p, entreprise: { ...ENTREPRISE, ...p.entreprise }, theme: { ...THEME_DEFAUT, ...p.theme } };
  } catch {
    /* stockage indisponible */
  }
  return defaut;
}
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
  ['factures', 'Mes dossiers'],
  ['catalogue', 'Catalogue'],
  ['jetons', 'Jetons'],
  ['parametres', 'Paramètres'],
];

export default function App() {
  const [factures, setFactures] = useState(charger);
  const [vue, setVue] = useState({ type: 'dashboard' });
  const [q, setQ] = useState('');
  const [parametres, setParametres] = useState(chargerParametres);
  const [portefeuille, setPortefeuille] = useState(chargerJetons);

  useEffect(() => {
    try {
      localStorage.setItem(KEY_JETONS, JSON.stringify(portefeuille));
    } catch {
      /* stockage indisponible */
    }
  }, [portefeuille]);

  const mouvement = (formule, qte, extra) =>
    setPortefeuille((p) => ({
      soldes: { ...p.soldes, [formule]: (p.soldes[formule] || 0) + qte },
      historique: [...p.historique, { date: new Date().toISOString(), formule, qte, ...extra }],
    }));

  useEffect(() => {
    appliquerTheme(parametres.theme);
    try {
      localStorage.setItem(KEY_PARAMS, JSON.stringify(parametres));
    } catch {
      /* stockage plein ou indisponible */
    }
  }, [parametres]);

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
    const existe = factures.some((x) => x.id === f.id);
    if (!existe) {
      if (!(portefeuille.soldes[f.formule] > 0)) return;
      mouvement(f.formule, -1, { type: 'utilisation', facture: f.id });
    }
    setFactures((all) => (existe ? all.map((x) => (x.id === f.id ? f : x)) : [...all, f]));
    setVue({ type: 'factures' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <Scene />
      <div className="flex min-h-screen">
        <div className="glass-panel flex min-h-screen w-full flex-col rounded-none border-0 p-4 sm:p-6 lg:px-10 lg:py-7">
          {/* Barre du haut */}
          <header className="no-print mb-8 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-semibold">
              {parametres.logo ? (
                <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-xl bg-white p-1">
                  <img src={parametres.logo} alt="" className="max-h-full max-w-full object-contain" />
                </span>
              ) : (
                <Triangle size={18} className="fill-(--accent) text-(--accent)" />
              )}
              <span className="max-w-[14rem] truncate">{parametres.entreprise.nom || 'Mon atelier'}</span>
            </div>
            <nav className="pill-nav order-3 w-full overflow-x-auto sm:order-none sm:w-auto">
              {ONGLETS.map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setVue({ type: k })}
                  className={`relative rounded-full px-4 py-1.5 text-sm whitespace-nowrap transition ${
                    onglet === k ? 'text-(--accent-ink)' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {onglet === k && (
                    <motion.span
                      layoutId="onglet"
                      className="absolute inset-0 rounded-full border border-stone-200 bg-(--accent) shadow-[0_0_18px_var(--accent)]"
                    />
                  )}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 rounded-full border border-white bg-white/70 px-3 py-1.5 text-sm">
                <Search size={14} className="text-stone-500" />
                <input
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    if (vue.type !== 'factures') setVue({ type: 'factures' });
                  }}
                  placeholder="Rechercher…"
                  className="w-24 bg-transparent text-stone-900 placeholder-stone-400 outline-none sm:w-32"
                />
              </label>
              <button
                title="Jetons disponibles"
                onClick={() => setVue({ type: 'jetons' })}
                className="flex items-center gap-1.5 rounded-full border border-white bg-white/70 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-white"
              >
                <Coins size={14} className="text-(--accent-text)" />
                <span title="Factures simples">{portefeuille.soldes.simple || 0}</span>
                <span className="text-stone-300">|</span>
                <span title="Dossiers complets">{portefeuille.soldes.complet || 0}</span>
              </button>
              <button title="Notifications" className="rounded-full border border-white bg-white/70 p-2">
                <Bell size={14} />
              </button>
              <button title="Paramètres" onClick={() => setVue({ type: 'parametres' })} className="rounded-full border border-white bg-white/70 p-2">
                <Settings size={14} />
              </button>
              <div className="grid h-8 w-8 place-items-center rounded-full bg-(--accent-2) text-xs font-bold text-(--accent-2-ink)">
                {(parametres.entreprise.nom.trim().slice(0, 2) || 'VA').toUpperCase()}
              </div>
            </div>
          </header>

          <AnimatePresence mode="wait">
            <motion.div
              key={vue.type + (vue.facture?.id || '')}
              className="flex flex-1 flex-col"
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
                <InvoiceForm initial={vue.facture} numero={vue.numero} soldes={portefeuille.soldes} onJetons={() => setVue({ type: 'jetons' })} onSave={save} onCancel={() => setVue({ type: 'factures' })} />
              )}
              {vue.type === 'apercu' && <InvoicePreview facture={vue.facture} entreprise={parametres.entreprise} logo={parametres.logo} onBack={() => setVue({ type: 'factures' })} />}
              {vue.type === 'jetons' && (
                <Jetons portefeuille={portefeuille} onAcheter={(formule, qte, montant) => mouvement(formule, qte, { type: 'achat', montant })} />
              )}
              {vue.type === 'parametres' && <Parametres parametres={parametres} setParametres={setParametres} />}
              {vue.type === 'catalogue' && (
                <section>
                  <h1 className="text-3xl font-semibold tracking-tight">Catalogue</h1>
                  <p className="mb-5 text-sm text-stone-500">Tarifs HT proposés lors de la saisie d'une facture</p>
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
    </MotionConfig>
  );
}
