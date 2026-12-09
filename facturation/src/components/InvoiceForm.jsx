import { useState } from 'react';
import { Plus, Trash2, Save, X } from 'lucide-react';
import { CATALOGUE, isoLocal } from '../data';
import { eur, totaux } from '../utils';

const vide = (id) => ({
  id,
  date: isoLocal(new Date()),
  statut: 'brouillon',
  client: { nom: '', adresse: '', tel: '' },
  vehicule: { immat: '', marque: '', modele: '' },
  assurance: { compagnie: '', police: '', sinistre: '', franchise: 0 },
  lignes: [{ label: CATALOGUE[0].label, qte: 1, prix: CATALOGUE[0].prix }],
});

const Field = ({ label, ...props }) => (
  <div>
    <label className="label">{label}</label>
    <input className="input" {...props} />
  </div>
);

export default function InvoiceForm({ initial, numero, onSave, onCancel }) {
  const [f, setF] = useState(initial ?? vide(numero));
  const set = (section, key) => (e) =>
    setF({ ...f, [section]: { ...f[section], [key]: e.target.value } });
  const setLigne = (i, key, val) =>
    setF({ ...f, lignes: f.lignes.map((l, j) => (j === i ? { ...l, [key]: val } : l)) });
  const t = totaux(f);

  const submit = (e) => {
    e.preventDefault();
    onSave({
      ...f,
      assurance: { ...f.assurance, franchise: Number(f.assurance.franchise) || 0 },
      lignes: f.lignes.map((l) => ({ ...l, qte: Number(l.qte), prix: Number(l.prix) })),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">
          {initial ? 'Modifier' : 'Nouvelle'} facture <span className="text-stone-500">{f.id}</span>
        </h2>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="btn btn-ghost">
            <X size={16} /> Annuler
          </button>
          <button className="btn btn-primary">
            <Save size={16} /> Enregistrer
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="glass-soft space-y-3 rounded-2xl p-5">
          <h3 className="font-semibold text-(--accent-text)">Client</h3>
          <Field label="Nom" required value={f.client.nom} onChange={set('client', 'nom')} />
          <Field label="Adresse" value={f.client.adresse} onChange={set('client', 'adresse')} />
          <Field label="Téléphone" value={f.client.tel} onChange={set('client', 'tel')} />
          <Field label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </section>

        <section className="glass-soft space-y-3 rounded-2xl p-5">
          <h3 className="font-semibold text-(--accent-text)">Véhicule</h3>
          <Field
            label="Immatriculation"
            required
            placeholder="AB-123-CD"
            value={f.vehicule.immat}
            onChange={(e) =>
              setF({ ...f, vehicule: { ...f.vehicule, immat: e.target.value.toUpperCase() } })
            }
          />
          <Field label="Marque" value={f.vehicule.marque} onChange={set('vehicule', 'marque')} />
          <Field label="Modèle" value={f.vehicule.modele} onChange={set('vehicule', 'modele')} />
        </section>

        <section className="glass-soft space-y-3 rounded-2xl p-5">
          <h3 className="font-semibold text-(--accent-text)">Assurance</h3>
          <Field label="Compagnie" value={f.assurance.compagnie} onChange={set('assurance', 'compagnie')} />
          <Field label="N° de police" value={f.assurance.police} onChange={set('assurance', 'police')} />
          <Field label="N° de sinistre" value={f.assurance.sinistre} onChange={set('assurance', 'sinistre')} />
          <Field
            label="Franchise (€)"
            type="number"
            min="0"
            step="0.01"
            value={f.assurance.franchise}
            onChange={set('assurance', 'franchise')}
          />
        </section>
      </div>

      <section className="glass-soft rounded-2xl p-5">
        <h3 className="mb-3 font-semibold text-(--accent-text)">Prestations</h3>
        <div className="space-y-2">
          {f.lignes.map((l, i) => (
            <div key={i} className="grid grid-cols-12 items-center gap-2">
              <input
                className="input col-span-6"
                list="catalogue"
                value={l.label}
                onChange={(e) => {
                  const item = CATALOGUE.find((c) => c.label === e.target.value);
                  setF({
                    ...f,
                    lignes: f.lignes.map((x, j) =>
                      j === i ? { ...x, label: e.target.value, ...(item && { prix: item.prix }) } : x
                    ),
                  });
                }}
              />
              <input
                className="input col-span-2"
                type="number"
                min="0"
                step="0.5"
                value={l.qte}
                onChange={(e) => setLigne(i, 'qte', e.target.value)}
              />
              <input
                className="input col-span-2"
                type="number"
                min="0"
                step="0.01"
                value={l.prix}
                onChange={(e) => setLigne(i, 'prix', e.target.value)}
              />
              <span className="col-span-1 text-right text-sm text-stone-600">{eur(l.qte * l.prix)}</span>
              <button
                type="button"
                onClick={() => setF({ ...f, lignes: f.lignes.filter((_, j) => j !== i) })}
                className="col-span-1 justify-self-end text-rose-400 hover:text-rose-300"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <datalist id="catalogue">
            {CATALOGUE.map((c) => (
              <option key={c.code} value={c.label} />
            ))}
          </datalist>
        </div>
        <button
          type="button"
          onClick={() => setF({ ...f, lignes: [...f.lignes, { label: '', qte: 1, prix: 0 }] })}
          className="btn btn-ghost mt-3"
        >
          <Plus size={16} /> Ajouter une ligne
        </button>

        <div className="mt-6 ml-auto max-w-xs space-y-1 text-sm">
          <Row k="Total HT" v={eur(t.ht)} />
          <Row k="TVA 20 %" v={eur(t.tva)} />
          <Row k="Total TTC" v={eur(t.ttc)} bold />
          <Row k="Franchise (client)" v={eur(t.franchise)} />
          <Row k="À la charge de l'assurance" v={eur(t.partAssurance)} accent />
        </div>
      </section>
    </form>
  );
}

const Row = ({ k, v, bold, accent }) => (
  <div className={`flex justify-between ${bold ? 'font-bold' : ''} ${accent ? 'text-(--accent-text)' : ''}`}>
    <span className={bold || accent ? '' : 'text-stone-500'}>{k}</span>
    <span>{v}</span>
  </div>
);
