import { useEffect, useMemo, useState } from 'react';
import { Search, Inbox, Send, Banknote, Loader2, Check, FileSignature, Camera, FolderInput } from 'lucide-react';
import Discussion from './Discussion';
import { BarreAvancement, FriseAvancement } from './Avancement';
import { DOCS } from '../documents';
import { avancement } from '../avancement';
import { suggestionsGestion } from '../discussion';
import { api } from '../api';
import { eur, totaux } from '../utils';

const dateFr = (iso) => (iso ? new Date(iso.length === 10 ? iso + 'T12:00' : iso).toLocaleDateString('fr-FR') : '');
const cleDe = (d) => `${d.compte}/${d.dossier.id}`;

// Espace gestionnaire : les dossiers complets de tous les garages partenaires, et la discussion avec chacun.
export default function Gestion() {
  const [liste, setListe] = useState(null);
  const [erreur, setErreur] = useState('');
  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState('tous');
  const [choisi, setChoisi] = useState(null); // clé compte/id

  const chargerListe = () =>
    api.gestion.dossiers().then(
      (l) => { setListe(l); setErreur(''); },
      () => setErreur('Liste des dossiers indisponible pour le moment.')
    );
  useEffect(() => {
    chargerListe();
    const t = setInterval(chargerListe, 15000);
    return () => clearInterval(t);
  }, []);

  const affiches = useMemo(() => {
    if (!liste) return [];
    return liste
      .filter((d) => {
        const pct = avancement(d.dossier).pct;
        if (filtre === 'nonlus') return d.nonLus > 0;
        if (filtre === 'encours') return pct < 100;
        if (filtre === 'termines') return pct === 100;
        return true;
      })
      .filter((d) => [d.garage, d.dossier.id, d.dossier.client?.nom, d.dossier.vehicule?.immat, d.dossier.assurance?.compagnie].join(' ').toLowerCase().includes(q.toLowerCase()))
      // non lus d'abord, puis activité la plus récente
      .sort((a, b) => (b.nonLus > 0) - (a.nonLus > 0) || (b.dernier?.date || 0) - (a.dernier?.date || 0) || b.dossier.date.localeCompare(a.dossier.date));
  }, [liste, q, filtre]);

  const totalNonLus = (liste || []).reduce((a, d) => a + d.nonLus, 0);

  return (
    <section>
      <div className="mb-5">
        <h1 className="text-3xl font-semibold tracking-tight">Gestion des dossiers</h1>
        <p className="text-sm text-stone-500">
          Dossiers complets de vos garages partenaires{liste ? ` · ${liste.length} dossier(s)` : ''}{totalNonLus ? ` · ${totalNonLus} message(s) non lu(s)` : ''}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(320px,420px)_1fr]">
        <div className="glass-soft flex max-h-[calc(100vh-180px)] flex-col rounded-2xl p-4">
          <div className="relative mb-3">
            <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-stone-500" />
            <input className="input pl-9" placeholder="Garage, n°, client, immatriculation…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="mb-3 flex flex-wrap gap-1.5 text-xs">
            {[['tous', 'Tous'], ['nonlus', 'Non lus'], ['encours', 'En cours'], ['termines', 'Terminés']].map(([k, l]) => (
              <button key={k} onClick={() => setFiltre(k)} className={`rounded-full px-3 py-1 font-medium transition ${filtre === k ? 'bg-(--accent) text-(--accent-ink)' : 'bg-stone-900/5 text-stone-600 hover:text-stone-900'}`}>{l}</button>
            ))}
          </div>
          <div className="-mx-1 flex-1 space-y-1.5 overflow-y-auto px-1">
            {erreur && <p className="p-3 text-sm text-red-700">{erreur}</p>}
            {!liste && !erreur && <p className="flex items-center gap-2 p-6 text-sm text-stone-500"><Loader2 size={16} className="animate-spin" /> Chargement…</p>}
            {liste && !affiches.length && <p className="p-6 text-center text-sm text-stone-500">Aucun dossier.</p>}
            {affiches.map((d) => {
              const actif = choisi === cleDe(d);
              return (
                <button key={cleDe(d)} onClick={() => setChoisi(cleDe(d))}
                  className={`w-full rounded-xl border p-3 text-left transition ${actif ? 'border-(--accent) bg-white shadow-sm' : 'border-transparent bg-white/50 hover:bg-white/80'}`}>
                  <div className="flex items-center gap-2">
                    <span className="flex-1 truncate text-sm font-semibold">{d.garage}</span>
                    {d.nonLus > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">{d.nonLus}</span>}
                  </div>
                  <p className="truncate text-xs text-stone-500">{d.dossier.id} · {d.dossier.client?.nom} · {d.dossier.vehicule?.immat}</p>
                  <div className="mt-1.5"><BarreAvancement facture={d.dossier} /></div>
                  {d.dernier && (
                    <p className={`mt-1 truncate text-xs ${d.nonLus ? 'font-medium text-stone-800' : 'text-stone-500'}`}>
                      {d.dernier.auteur === 'gestion' ? 'Vous : ' : ''}{d.dernier.texte}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {choisi ? (
          <DossierGere key={choisi} cle={choisi} onChange={chargerListe} />
        ) : (
          <div className="glass-soft grid min-h-80 place-items-center rounded-2xl p-10 text-center text-stone-500">
            <div>
              <Inbox size={32} className="mx-auto mb-3 text-stone-400" />
              <p>Choisissez un dossier pour voir son avancement et écrire au garage.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function DossierGere({ cle, onChange }) {
  const [compte, id] = cle.split('/');
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState('');
  const [action, setAction] = useState('');

  useEffect(() => {
    let fini = false;
    const charger = () =>
      api.gestion.dossier(compte, id).then(
        (d) => { if (!fini) { setData(d); setErreur(''); } },
        () => { if (!fini) setErreur('Dossier indisponible.'); }
      );
    charger().then(onChange); // ouvrir le fil le marque comme lu
    const t = setInterval(charger, 8000);
    return () => { fini = true; clearInterval(t); };
  }, [compte, id]); // eslint-disable-line

  if (!data) {
    return (
      <div className="glass-soft grid min-h-80 place-items-center rounded-2xl text-sm text-stone-500">
        {erreur || <span className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Chargement…</span>}
      </div>
    );
  }

  const f = data.dossier;
  const { etapes } = avancement(f);
  const fait = Object.fromEntries(etapes.map((e) => [e.cle, e.fait]));
  const docs = f.documents || {};

  const etape = async (e) => {
    setAction(e);
    setErreur('');
    try {
      const r = await api.gestion.etape(compte, id, e);
      setData((d) => ({ ...d, dossier: r.dossier, messages: r.messages }));
      onChange();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setAction('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-soft rounded-2xl p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wide text-(--accent-text) uppercase">{data.garage}</p>
            <h2 className="text-2xl font-semibold tracking-tight">Dossier {f.id}</h2>
            <p className="text-sm text-stone-500">
              {[f.client?.nom, f.vehicule?.immat, `${f.vehicule?.marque || ''} ${f.vehicule?.modele || ''}`.trim(), f.assurance?.compagnie, f.assurance?.sinistre && `sinistre ${f.assurance.sinistre}`].filter(Boolean).join(' · ')}
            </p>
          </div>
          <p className="text-sm text-stone-500">Part assurance : <b className="text-stone-800">{eur(totaux(f).partAssurance)}</b></p>
        </div>
        <FriseAvancement facture={f} />

        <div className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
          <Info icone={FolderInput} ok={fait.documents} titre="Documents"
            texte={Object.entries(DOCS).map(([t, d]) => `${docs[t] ? '✓' : '✗'} ${d.label}`).join('\n')} />
          <Info icone={FileSignature} ok={!!f.cession} titre="Cession de créance" texte={f.cession ? `Signée le ${dateFr(f.cession.date)}` : 'Pas encore signée'} />
          <Info icone={Camera} ok={(f.photos || []).length > 0} titre="Photos du vitrage" texte={`${(f.photos || []).length} photo(s)`} />
        </div>
        {(f.photos || []).length > 0 && (
          <div className="mt-3 flex gap-2 overflow-x-auto">
            {f.photos.map((p, i) => (
              <img key={i} src={p.data} alt={`Photo ${i + 1} du vitrage`} className="h-20 w-28 shrink-0 rounded-lg object-cover" />
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stone-200/70 pt-4">
          {fait.envoi ? (
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-sm text-emerald-800"><Check size={14} /> Envoyé à l'assurance{f.envoiAssurance ? ` le ${dateFr(f.envoiAssurance)}` : ''}</span>
          ) : (
            <button onClick={() => etape('envoyee')} disabled={!!action} className="btn btn-primary">
              {action === 'envoyee' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Envoyé à l'assurance (80 %)
            </button>
          )}
          {fait.paiement ? (
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-sm text-emerald-800"><Check size={14} /> Paiement reçu{f.paiement ? ` le ${dateFr(f.paiement)}` : ''}</span>
          ) : (
            <button onClick={() => etape('payee')} disabled={!!action || !fait.envoi} className="btn btn-ghost disabled:cursor-not-allowed disabled:opacity-40">
              {action === 'payee' ? <Loader2 size={16} className="animate-spin" /> : <Banknote size={16} />} Paiement reçu (100 %)
            </button>
          )}
          <span className="text-xs text-stone-500">Le garage est prévenu automatiquement dans la discussion.</span>
        </div>
        {erreur && <p className="mt-2 text-sm text-red-700">{erreur}</p>}
      </div>

      <Discussion
        titre={`Discussion avec ${data.garage}`}
        sousTitre="Tenez le garage informé des avancées et de vos relances."
        messages={data.messages}
        moi="gestion"
        suggestions={suggestionsGestion({ ...f, messages: data.messages })}
        onEnvoyer={async (t) => {
          const messages = await api.gestion.envoyer(compte, id, t);
          setData((d) => ({ ...d, messages }));
          onChange();
        }}
      />
    </div>
  );
}

function Info({ icone: Icone, ok, titre, texte }) {
  return (
    <div className={`rounded-xl border-2 bg-white/70 p-3 ${ok ? 'border-emerald-200' : 'border-dashed border-stone-300'}`}>
      <p className="mb-1 flex items-center gap-2 font-semibold"><Icone size={15} className={ok ? 'text-emerald-600' : 'text-stone-400'} /> {titre}</p>
      <p className="text-xs whitespace-pre-line text-stone-600">{texte}</p>
    </div>
  );
}
