import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingBag,
  Users,
  DollarSign,
  Clock,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  CarFront,
} from 'lucide-react';
import StatsCard from './components/StatsCard';
import InvoiceForm from './components/InvoiceForm';
import InvoicePreview from './components/InvoicePreview';
import { DEMO, STATUTS } from './data';
import { eur, totaux, prochainNumero } from './utils';

const KEY = 'factures-bris-de-glace';

function variation(factures, mois) {
  const now = new Date();
  const ref = (d) => {
    const x = new Date(now.getFullYear(), now.getMonth() - d, 1);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
  };
  const sum = (m) => factures.filter((f) => f.date.startsWith(m)).reduce((s, f) => s + mois(f), 0);
  const cur = sum(ref(0));
  const prev = sum(ref(1));
  return prev ? Math.round(((cur - prev) / prev) * 100) : cur ? 100 : 0;
}

export default function App() {
  const [factures, setFactures] = useState(() => {
    try {
      const saved = localStorage.getItem(KEY);
      return saved ? JSON.parse(saved) : DEMO;
    } catch {
      return DEMO;
    }
  });
  const [vue, setVue] = useState({ type: 'liste' });
  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState('tous');
  const [aSupprimer, setASupprimer] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(factures));
    } catch {
      /* stockage indisponible */
    }
  }, [factures]);

  const stats = useMemo(() => {
    const ca = factures.reduce((s, f) => s + totaux(f).ttc, 0);
    const attente = factures
      .filter((f) => f.statut !== 'payee')
      .reduce((s, f) => s + totaux(f).ttc, 0);
    const clients = new Set(factures.map((f) => f.client.nom.trim().toLowerCase())).size;
    return {
      ca,
      attente,
      clients,
      nb: factures.length,
      varCa: variation(factures, (f) => totaux(f).ttc),
      varNb: variation(factures, () => 1),
    };
  }, [factures]);

  const liste = factures
    .filter((f) => filtre === 'tous' || f.statut === filtre)
    .filter((f) =>
      [f.id, f.client.nom, f.vehicule.immat, f.assurance.compagnie, f.assurance.sinistre]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase())
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  const save = (f) => {
    setFactures((all) =>
      all.some((x) => x.id === f.id) ? all.map((x) => (x.id === f.id ? f : x)) : [...all, f]
    );
    setVue({ type: 'liste' });
  };

  const remove = (id) => {
    if (aSupprimer !== id) return setASupprimer(id);
    setFactures((all) => all.filter((f) => f.id !== id));
    setASupprimer(null);
  };

  const setStatut = (id, statut) =>
    setFactures((all) => all.map((f) => (f.id === id ? { ...f, statut } : f)));

  if (vue.type === 'apercu') {
    return (
      <main className="p-6">
        <InvoicePreview facture={vue.facture} onBack={() => setVue({ type: 'liste' })} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl space-y-8 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-gradient-to-br from-sky-500 to-emerald-500 p-2.5">
            <CarFront size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Facturation Bris de Glace</h1>
            <p className="text-sm text-white/50">Pare-brise, vitres & calibrage ADAS</p>
          </div>
        </div>
        {vue.type === 'liste' && (
          <button
            onClick={() => setVue({ type: 'form', numero: prochainNumero(factures) })}
            className="btn btn-primary"
          >
            <Plus size={16} /> Nouvelle facture
          </button>
        )}
      </header>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Chiffre d'affaires TTC"
          value={eur(stats.ca)}
          change={stats.varCa}
          icon={DollarSign}
          gradient="from-emerald-500 to-teal-600"
        />
        <StatsCard
          title="Factures"
          value={stats.nb}
          change={stats.varNb}
          icon={ShoppingBag}
          gradient="from-sky-500 to-indigo-600"
        />
        <StatsCard
          title="Clients"
          value={stats.clients}
          icon={Users}
          gradient="from-violet-500 to-fuchsia-600"
        />
        <StatsCard
          title="En attente de paiement"
          value={eur(stats.attente)}
          icon={Clock}
          gradient="from-amber-500 to-orange-600"
        />
      </div>

      <AnimatePresence mode="wait">
        {vue.type === 'form' ? (
          <motion.div key="form" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <InvoiceForm
              initial={vue.facture}
              numero={vue.numero}
              onSave={save}
              onCancel={() => setVue({ type: 'liste' })}
            />
          </motion.div>
        ) : (
          <motion.section
            key="liste"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="glass-card rounded-2xl p-5"
          >
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="relative flex-1">
                <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-white/40" />
                <input
                  className="input pl-9"
                  placeholder="Rechercher : n°, client, immatriculation, assurance, sinistre…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <select className="input w-auto" value={filtre} onChange={(e) => setFiltre(e.target.value)}>
                <option value="tous">Tous les statuts</option>
                {Object.entries(STATUTS).map(([k, s]) => (
                  <option key={k} value={k}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-white/40">
                  <tr>
                    <th className="p-3">N°</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Client</th>
                    <th className="p-3">Véhicule</th>
                    <th className="p-3">Assurance</th>
                    <th className="p-3 text-right">TTC</th>
                    <th className="p-3">Statut</th>
                    <th className="p-3" />
                  </tr>
                </thead>
                <tbody>
                  {liste.map((f) => (
                    <tr key={f.id} className="border-t border-white/5 hover:bg-white/5">
                      <td className="p-3 font-medium">{f.id}</td>
                      <td className="p-3 text-white/70">{new Date(f.date).toLocaleDateString('fr-FR')}</td>
                      <td className="p-3">{f.client.nom}</td>
                      <td className="p-3">
                        <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-xs">{f.vehicule.immat}</span>{' '}
                        <span className="text-white/50">{f.vehicule.marque} {f.vehicule.modele}</span>
                      </td>
                      <td className="p-3 text-white/70">{f.assurance.compagnie || '—'}</td>
                      <td className="p-3 text-right font-semibold">{eur(totaux(f).ttc)}</td>
                      <td className="p-3">
                        <select
                          value={f.statut}
                          onChange={(e) => setStatut(f.id, e.target.value)}
                          className={`rounded-full border-0 px-2 py-1 text-xs outline-none ${STATUTS[f.statut].cls}`}
                        >
                          {Object.entries(STATUTS).map(([k, s]) => (
                            <option key={k} value={k} className="bg-slate-900 text-white">
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-3 text-white/60">
                          <button title="Aperçu" onClick={() => setVue({ type: 'apercu', facture: f })} className="hover:text-sky-300">
                            <Eye size={16} />
                          </button>
                          <button title="Modifier" onClick={() => setVue({ type: 'form', facture: f })} className="hover:text-amber-300">
                            <Pencil size={16} />
                          </button>
                          <button
                            title="Supprimer"
                            onClick={() => remove(f.id)}
                            onBlur={() => setASupprimer(null)}
                            className={aSupprimer === f.id ? 'rounded bg-rose-500 px-2 text-xs text-white' : 'hover:text-rose-400'}
                          >
                            {aSupprimer === f.id ? 'Confirmer ?' : <Trash2 size={16} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!liste.length && (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-white/40">
                        Aucune facture trouvée.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  );
}
