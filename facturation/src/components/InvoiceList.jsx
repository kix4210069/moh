import { useState } from 'react';
import { Search, Eye, Pencil, Trash2, Plus, FileSignature, ListChecks, FlaskConical, X, MessagesSquare } from 'lucide-react';
import { STATUTS, AUTORISE } from '../data';
import { BarreAvancement } from './Avancement';
import { eur, totaux } from '../utils';

export default function InvoiceList({ factures, q, setQ, onNew, onView, onEdit, onDelete, onStatut, onCession, onSuivi, onEssais, onRetirerEssais, nonLus = {} }) {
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
          <h1 className="text-3xl font-semibold tracking-tight">Mes dossiers</h1>
          <p className="text-sm text-stone-500">{liste.length} sur {factures.length} dossiers affichés</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onEssais && (factures.some((f) => f.essai) ? (
            <button onClick={onRetirerEssais} className="btn btn-ghost" title="Supprime uniquement les dossiers marqués « Essai »">
              <X size={16} /> Retirer les dossiers d'essai
            </button>
          ) : (
            <button onClick={onEssais} className="btn btn-ghost" title="Ajoute 5 dossiers fictifs, un à chaque étape : 0, 20, 50, 80 et 100 %">
              <FlaskConical size={16} /> Ajouter des dossiers d'essai
            </button>
          ))}
          <button onClick={onNew} className="btn btn-primary">
            <Plus size={16} /> Nouvelle facture
          </button>
        </div>
      </div>

      <div className="glass-soft rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="relative min-w-60 flex-1">
            <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-stone-500" />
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
          <table className="w-full min-w-[900px] text-sm">
            <thead className="text-left text-xs text-stone-500">
              <tr>
                <th className="p-3 font-medium">N°</th>
                <th className="p-3 font-medium">Date</th>
                <th className="p-3 font-medium">Client</th>
                <th className="p-3 font-medium">Véhicule</th>
                <th className="p-3 font-medium">Assurance</th>
                <th className="p-3 text-right font-medium">TTC</th>
                <th className="p-3 font-medium">Avancement</th>
                <th className="p-3 font-medium">Statut</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {liste.map((f) => (
                <tr key={f.id} className="border-t border-stone-200/70 hover:bg-white/60">
                  <td className="p-3 font-medium whitespace-nowrap">
                    {f.id}
                    {f.formule && (
                      <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${f.formule === 'complet' ? 'bg-(--accent) text-(--accent-ink)' : 'bg-stone-900/5 text-stone-600'}`}>
                        {f.formule === 'complet' ? 'Dossier' : 'Simple'}
                      </span>
                    )}
                    {f.essai && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Essai</span>}
                  </td>
                  <td className="p-3 whitespace-nowrap text-stone-600">{new Date(f.date + 'T12:00').toLocaleDateString('fr-FR')}</td>
                  <td className="p-3">{f.client.nom}</td>
                  <td className="p-3 whitespace-nowrap">
                    <span className="rounded-md bg-stone-900/5 px-2 py-0.5 font-mono text-xs">{f.vehicule.immat}</span>{' '}
                    <span className="text-stone-500">{f.vehicule.marque} {f.vehicule.modele}</span>
                  </td>
                  <td className="p-3 text-stone-600">{f.assurance.compagnie || '—'}</td>
                  <td className="p-3 text-right font-semibold whitespace-nowrap">{eur(totaux(f).ttc)}</td>
                  <td className="p-3"><BarreAvancement facture={f} onClick={() => onSuivi(f)} /></td>
                  <td className="p-3">
                    <select
                      value={f.statut}
                      onChange={(e) => onStatut(f.id, e.target.value)}
                      className={`rounded-full border-0 px-2 py-1 text-xs outline-none ${STATUTS[f.statut].cls}`}
                    >
                      {Object.entries(STATUTS).map(([k, s]) => (
                        <option key={k} value={k}>{s.label}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center justify-end gap-3 text-stone-600">
                      {AUTORISE.includes(f.statut) ? (
                        <button
                          title={f.cession ? 'Cession de créance signée' : 'Cession de créance à faire signer'}
                          onClick={() => onCession(f)}
                          className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${f.cession ? 'bg-emerald-100 text-emerald-800' : 'bg-(--accent) text-(--accent-ink)'}`}
                        >
                          <FileSignature size={13} /> {f.cession ? 'Cession signée' : 'Cession'}
                        </button>
                      ) : (
                        <span title="La cession de créance sera disponible une fois les travaux autorisés" className="cursor-not-allowed opacity-30"><FileSignature size={16} /></span>
                      )}
                      <button title="Suivi du dossier" onClick={() => onSuivi(f)} className="hover:text-stone-900"><ListChecks size={16} /></button>
                      <button title={nonLus[f.id] ? `${nonLus[f.id]} message(s) non lu(s)` : 'Discussion avec le gestionnaire'} onClick={() => onSuivi(f, true)} className="relative hover:text-stone-900">
                        <MessagesSquare size={16} />
                        {nonLus[f.id] > 0 && <span className="absolute -top-2 -right-2.5 min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] leading-4 font-bold text-white">{nonLus[f.id]}</span>}
                      </button>
                      <button title="Aperçu" onClick={() => onView(f)} className="hover:text-stone-900"><Eye size={16} /></button>
                      <button title="Modifier" onClick={() => onEdit(f)} className="hover:text-stone-900"><Pencil size={16} /></button>
                      <button
                        title="Supprimer"
                        onClick={() => supprimer(f.id)}
                        onBlur={() => setASupprimer(null)}
                        className={aSupprimer === f.id ? 'rounded-full bg-rose-500 px-2 py-0.5 text-xs text-stone-900' : 'hover:text-rose-300'}
                      >
                        {aSupprimer === f.id ? 'Confirmer ?' : <Trash2 size={16} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!liste.length && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-stone-500">Aucun dossier trouvé.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
