import { useState } from 'react';
import { Search, Eye, Pencil, Trash2, Plus } from 'lucide-react';
import { STATUTS } from '../data';
import { eur, totaux } from '../utils';

export default function InvoiceList({ factures, q, setQ, onNew, onView, onEdit, onDelete, onStatut }) {
  const [filtre, setFiltre] = useState('tous');
  const [aSupprimer, setASupprimer] = useState(null);

  const liste = factures
    .filter((f) => filtre === 'tous' || f.statut === filtre)
    .filter((f) =>
      [f.id, f.client.nom, f.vehicule.immat, f.assurance.compagnie, f.assurance.sinistre]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase())
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  const supprimer = (id) => {
    if (aSupprimer !== id) return setASupprimer(id);
    onDelete(id);
    setASupprimer(null);
  };

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Factures</h1>
          <p className="text-sm text-white/60">{liste.length} sur {factures.length} affichées</p>
        </div>
        <button onClick={onNew} className="btn btn-primary">
          <Plus size={16} /> Nouvelle facture
        </button>
      </div>

      <div className="glass-soft rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="relative min-w-60 flex-1">
            <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-white/50" />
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
              <option key={k} value={k}>{s.label}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs text-white/50">
              <tr>
                <th className="p-3 font-medium">N°</th>
                <th className="p-3 font-medium">Date</th>
                <th className="p-3 font-medium">Client</th>
                <th className="p-3 font-medium">Véhicule</th>
                <th className="p-3 font-medium">Assurance</th>
                <th className="p-3 text-right font-medium">TTC</th>
                <th className="p-3 font-medium">Statut</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {liste.map((f) => (
                <tr key={f.id} className="border-t border-white/10 hover:bg-white/5">
                  <td className="p-3 font-medium whitespace-nowrap">{f.id}</td>
                  <td className="p-3 whitespace-nowrap text-white/70">{new Date(f.date + 'T12:00').toLocaleDateString('fr-FR')}</td>
                  <td className="p-3">{f.client.nom}</td>
                  <td className="p-3 whitespace-nowrap">
                    <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-xs">{f.vehicule.immat}</span>{' '}
                    <span className="text-white/60">{f.vehicule.marque} {f.vehicule.modele}</span>
                  </td>
                  <td className="p-3 text-white/70">{f.assurance.compagnie || '—'}</td>
                  <td className="p-3 text-right font-semibold whitespace-nowrap">{eur(totaux(f).ttc)}</td>
                  <td className="p-3">
                    <select
                      value={f.statut}
                      onChange={(e) => onStatut(f.id, e.target.value)}
                      className={`rounded-full border-0 px-2 py-1 text-xs outline-none ${STATUTS[f.statut].cls}`}
                    >
                      {Object.entries(STATUTS).map(([k, s]) => (
                        <option key={k} value={k} className="bg-stone-900 text-white">{s.label}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center justify-end gap-3 text-white/70">
                      <button title="Aperçu" onClick={() => onView(f)} className="hover:text-white"><Eye size={16} /></button>
                      <button title="Modifier" onClick={() => onEdit(f)} className="hover:text-white"><Pencil size={16} /></button>
                      <button
                        title="Supprimer"
                        onClick={() => supprimer(f.id)}
                        onBlur={() => setASupprimer(null)}
                        className={aSupprimer === f.id ? 'rounded-full bg-rose-500 px-2 py-0.5 text-xs text-white' : 'hover:text-rose-300'}
                      >
                        {aSupprimer === f.id ? 'Confirmer ?' : <Trash2 size={16} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!liste.length && (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-white/50">Aucune facture trouvée.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
