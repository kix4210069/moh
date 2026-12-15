import { useState } from 'react';
import { Plus, Trash2, Save, X, Coins, Check, FileText, ShieldCheck } from 'lucide-react';
import { CATALOGUE, isoLocal, FORMULES_JETON, VITRAGES } from '../data';
import { eur, totaux } from '../utils';
import DocumentScanner from './DocumentScanner';

const vide = (id) => ({
  id,
  date: isoLocal(new Date()),
  statut: 'brouillon',
  formule: 'complet',
  client: { nom: '', adresse: '', tel: '', email: '' },
  vehicule: { immat: '', marque: '', modele: '', vin: '', dateMec: '', km: '' },
  assurance: { compagnie: '', police: '', sinistre: '', franchise: 0, fin: '', adresse: '', email: '' },
  sinistre: { date: '', lieu: '', vitrage: 'Pare-brise' },
  controle: { date: '', echeance: '', resultat: '' },
  lignes: [{ label: CATALOGUE[0].label, qte: 1, prix: CATALOGUE[0].prix }],
});

const Field = ({ label, ...props }) => (
  <div>
    <label className="label">{label}</label>
    <input className="input" {...props} />
  </div>
);

export default function InvoiceForm({ initial, numero, soldes = {}, onSave, onCancel, onJetons }) {
  const [f, setF] = useState(() => {
    const base = vide(numero);
    if (!initial) return base;
    return {
      ...initial,
      client: { ...base.client, ...initial.client },
      vehicule: { ...base.vehicule, ...initial.vehicule },
      sinistre: { ...base.sinistre, ...initial.sinistre },
      assurance: { ...base.assurance, ...initial.assurance },
      controle: { ...base.controle, ...initial.controle },
    };
  });
  // Fusionne ce que l'IA a lu : seuls les champs trouvés remplacent la saisie.
  const appliquerScan = (r) =>
    setF((p) => {
      const pris = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
      const cg = r.carteGrise || {}, as = r.assurance || {}, ct = r.controle || {};
      const immat = (cg.immat || as.immat || ct.immat || '').toUpperCase();
      return {
        ...p,
        client: { ...p.client, ...pris({ nom: cg.titulaire || as.assure, adresse: cg.adresse }) },
        vehicule: { ...p.vehicule, ...pris({ immat, marque: cg.marque, modele: cg.modele, vin: cg.vin, dateMec: cg.dateMec, km: ct.km }) },
        assurance: { ...p.assurance, ...pris({ compagnie: as.compagnie, police: as.police, fin: as.fin }) },
        controle: { ...p.controle, ...pris({ date: ct.date, echeance: ct.echeance, resultat: ct.resultat }) },
        // Les documents scannés comptent comme déposés (avancement 20 %).
        documents: { ...p.documents, ...Object.fromEntries(Object.keys(r).map((t) => [t, p.documents?.[t] || isoLocal(new Date())])) },
      };
    });
  const set = (section, key) => (e) =>
    setF({ ...f, [section]: { ...f[section], [key]: e.target.value } });
  const setLigne = (i, key, val) =>
    setF({ ...f, lignes: f.lignes.map((l, j) => (j === i ? { ...l, [key]: val } : l)) });
  const t = totaux(f);
  const nouvelle = !initial;
  const manque = nouvelle && !(soldes[f.formule] > 0);

  const submit = (e) => {
    e.preventDefault();
    if (manque) return;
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
          <button className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40" disabled={manque}>
            <Save size={16} /> {nouvelle ? 'Enregistrer · 1 jeton' : 'Enregistrer'}
          </button>
        </div>
      </div>

      {nouvelle ? (
        <section className="glass-soft rounded-2xl p-5">
          <h3 className="mb-3 flex items-center gap-2 font-semibold text-(--accent-text)"><Coins size={18} /> Formule (consomme 1 jeton)</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries(FORMULES_JETON).map(([k, j]) => {
              const Icon = k === 'simple' ? FileText : ShieldCheck;
              const actif = f.formule === k;
              const solde = soldes[k] || 0;
              return (
                <button
                  type="button"
                  key={k}
                  onClick={() => setF({ ...f, formule: k })}
                  className={`relative flex gap-3 rounded-2xl border-2 bg-white/80 p-4 text-left transition ${
                    actif ? 'border-(--accent)' : 'border-transparent hover:border-stone-200'
                  }`}
                >
                  <Icon size={20} className="mt-0.5 shrink-0 text-(--accent-text)" />
                  <span className="flex-1">
                    <span className="block font-semibold">{j.label} · {eur(j.prix)} HT</span>
                    <span className="block text-xs text-stone-500">{j.desc}</span>
                    <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${solde ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}`}>
                      {solde} jeton{solde > 1 ? 's' : ''} disponible{solde > 1 ? 's' : ''}
                    </span>
                  </span>
                  {actif && <Check size={18} className="shrink-0 text-(--accent-text)" />}
                </button>
              );
            })}
          </div>
          {manque && (
            <p className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
              Plus de jeton « {FORMULES_JETON[f.formule].court} » : achetez-en pour enregistrer cette facture.
              <button type="button" onClick={onJetons} className="btn btn-primary py-1.5">
                <Coins size={14} /> Acheter des jetons
              </button>
            </p>
          )}
        </section>
      ) : (
        f.formule && (
          <p className="text-sm text-stone-500">
            Formule : <b>{FORMULES_JETON[f.formule].label}</b> · la modification ne consomme pas de jeton.
          </p>
        )
      )}

      <DocumentScanner onAppliquer={appliquerScan} />

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <section className="glass-soft space-y-3 rounded-2xl p-5">
          <h3 className="font-semibold text-(--accent-text)">Client</h3>
          <Field label="Nom" required value={f.client.nom} onChange={set('client', 'nom')} />
          <Field label="Adresse" value={f.client.adresse} onChange={set('client', 'adresse')} />
          <Field label="Téléphone" value={f.client.tel} onChange={set('client', 'tel')} />
          <Field label="Email" type="email" value={f.client.email} onChange={set('client', 'email')} />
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
          <Field label="N° VIN" value={f.vehicule.vin} onChange={set('vehicule', 'vin')} />
          <Field label="1ʳᵉ immatriculation" type="date" value={f.vehicule.dateMec} onChange={set('vehicule', 'dateMec')} />
        </section>

        <section className="glass-soft space-y-3 rounded-2xl p-5">
          <h3 className="font-semibold text-(--accent-text)">Assurance</h3>
          <Field label="Compagnie" value={f.assurance.compagnie} onChange={set('assurance', 'compagnie')} />
          <Field label="Adresse de la compagnie" value={f.assurance.adresse} onChange={set('assurance', 'adresse')} />
          <Field label="Email gestion sinistres" type="email" value={f.assurance.email} onChange={set('assurance', 'email')} />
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
          <Field label="Assuré jusqu'au" type="date" value={f.assurance.fin} onChange={set('assurance', 'fin')} />
          <div className="border-t border-stone-200/70 pt-3" />
          <Field label="Date du sinistre" type="date" value={f.sinistre.date} onChange={set('sinistre', 'date')} />
          <Field label="Lieu du sinistre" value={f.sinistre.lieu} onChange={set('sinistre', 'lieu')} />
          <div>
            <label className="label">Vitrage endommagé</label>
            <select className="input" value={f.sinistre.vitrage} onChange={set('sinistre', 'vitrage')}>
              {VITRAGES.map((v) => <option key={v}>{v}</option>)}
            </select>
          </div>
        </section>

        <section className="glass-soft space-y-3 rounded-2xl p-5">
          <h3 className="font-semibold text-(--accent-text)">Contrôle technique</h3>
          <Field label="Date du contrôle" type="date" value={f.controle.date} onChange={set('controle', 'date')} />
          <Field label="Prochain contrôle" type="date" value={f.controle.echeance} onChange={set('controle', 'echeance')} />
          <div>
            <label className="label">Résultat</label>
            <select className="input" value={f.controle.resultat} onChange={set('controle', 'resultat')}>
              <option value="">—</option>
              <option>Favorable</option>
              <option>Contre-visite</option>
              <option>Défavorable</option>
            </select>
          </div>
          <Field label="Kilométrage" inputMode="numeric" value={f.vehicule.km} onChange={set('vehicule', 'km')} />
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
