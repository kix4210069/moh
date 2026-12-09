import { useState } from 'react';
import { Printer, ArrowLeft } from 'lucide-react';
import { eur, totaux } from '../utils';

export default function InvoicePreview({ facture: f, entreprise: E, logo, onBack }) {
  const t = totaux(f);
  const [msg, setMsg] = useState('');
  const imprimer = () => {
    if (window.self !== window.top) {
      setMsg("L'impression n'est pas disponible dans cet aperçu en ligne : lance l'app sur ton ordinateur pour imprimer ou créer un PDF.");
      return;
    }
    try {
      window.print();
    } catch {
      setMsg("Impression indisponible ici.");
    }
  };
  return (
    <div>
      <div className="no-print mb-4 flex justify-between">
        <button onClick={onBack} className="btn btn-ghost">
          <ArrowLeft size={16} /> Retour
        </button>
        <button onClick={imprimer} className="btn btn-primary">
          <Printer size={16} /> Imprimer / PDF
        </button>
      </div>

      {msg && <p className="no-print mx-auto mb-4 max-w-3xl rounded-lg bg-amber-100 p-3 text-sm text-amber-800">{msg}</p>}
      <div className="mx-auto max-w-3xl rounded-2xl border border-stone-200 bg-white p-10 text-slate-800 shadow-xl print:shadow-none">
        <div className="flex justify-between">
          <div className="flex gap-4">
            {logo && <img src={logo} alt="" className="h-16 w-16 object-contain" />}
            <div>
            <h1 className="text-xl font-bold">{E.nom}</h1>
            <p className="text-sm text-slate-500">{E.adresse}</p>
            <p className="text-sm text-slate-500">{E.tel}</p>
            <p className="text-xs text-slate-400">
              {E.siret && `SIRET ${E.siret}`} {E.tva && `· TVA ${E.tva}`}
            </p>
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-2xl font-bold" style={{ color: 'var(--accent-text)' }}>FACTURE</h2>
            <p className="font-medium">{f.id}</p>
            <p className="text-sm text-slate-500">{new Date(f.date).toLocaleDateString('fr-FR')}</p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-3 gap-6 text-sm">
          <Bloc titre="Client" lignes={[f.client.nom, f.client.adresse, f.client.tel]} />
          <Bloc
            titre="Véhicule"
            lignes={[f.vehicule.immat, `${f.vehicule.marque} ${f.vehicule.modele}`]}
          />
          <Bloc
            titre="Assurance"
            lignes={[
              f.assurance.compagnie,
              f.assurance.police && `Police : ${f.assurance.police}`,
              f.assurance.sinistre && `Sinistre : ${f.assurance.sinistre}`,
            ]}
          />
        </div>

        <table className="mt-8 w-full text-sm">
          <thead>
            <tr className="border-b-2 text-left text-slate-500" style={{ borderColor: 'var(--accent)' }}>
              <th className="py-2">Désignation</th>
              <th className="py-2 text-right">Qté</th>
              <th className="py-2 text-right">PU HT</th>
              <th className="py-2 text-right">Total HT</th>
            </tr>
          </thead>
          <tbody>
            {f.lignes.map((l, i) => (
              <tr key={i} className="border-b border-slate-100">
                <td className="py-2">{l.label}</td>
                <td className="py-2 text-right">{l.qte}</td>
                <td className="py-2 text-right">{eur(l.prix)}</td>
                <td className="py-2 text-right">{eur(l.qte * l.prix)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 ml-auto max-w-xs space-y-1 text-sm">
          <R k="Total HT" v={eur(t.ht)} />
          <R k="TVA 20 %" v={eur(t.tva)} />
          <R k="Total TTC" v={eur(t.ttc)} cls="border-t pt-1 font-bold text-base" />
          <R k="Franchise à régler par le client" v={eur(t.franchise)} />
          <R k="Pris en charge par l'assurance" v={eur(t.partAssurance)} cls="font-semibold" />
        </div>

        <p className="mt-10 text-xs text-slate-400">
          Paiement à réception. En cas de retard, pénalités au taux légal en vigueur et indemnité
          forfaitaire de 40 € pour frais de recouvrement.
        </p>
      </div>
    </div>
  );
}

const Bloc = ({ titre, lignes }) => (
  <div>
    <p className="mb-1 text-xs font-semibold uppercase text-slate-400">{titre}</p>
    {lignes.filter(Boolean).map((l, i) => (
      <p key={i}>{l}</p>
    ))}
  </div>
);

const R = ({ k, v, cls = '' }) => (
  <div className={`flex justify-between ${cls}`}>
    <span>{k}</span>
    <span>{v}</span>
  </div>
);
