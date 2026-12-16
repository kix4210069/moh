import { useEffect, useMemo, useState } from 'react';
import { Search, Inbox, Send, Banknote, Loader2, Check, FileSignature, Camera, FolderInput, Building2, Receipt, FolderOpen, Ban, Gift, Euro, Users, SlidersHorizontal } from 'lucide-react';
import { motion } from 'framer-motion';
import { FORMULES_JETON } from '../data';
import Discussion from './Discussion';
import { BarreAvancement, FriseAvancement } from './Avancement';
import { DOCS } from '../documents';
import { avancement, PALIERS } from '../avancement';

const NOMS_PALIERS = { 0: 'Ouvert', 20: 'Documents', 50: 'Cession + photos', 80: 'Envoyé assurance', 100: 'Payé' };
import { suggestionsGestion } from '../discussion';
import { api, SERVEUR } from '../api';
import { gestionDemo } from '../gestionDemo';
import { eur, totaux } from '../utils';

// En ligne : le serveur. Sans serveur (lien de démonstration) : garages et dossiers fictifs.
const G = SERVEUR ? api.gestion : gestionDemo;

const dateFr = (iso) => (iso ? new Date(iso.length === 10 ? iso + 'T12:00' : iso).toLocaleDateString('fr-FR') : '');
const cleDe = (d) => `${d.compte}/${d.dossier.id}`;
// À relancer : dossier pas terminé et sans nouvelle depuis 7 jours
const JOURS_RELANCE = 7;
const derniereActivite = (d) => Math.max(d.dernier?.date || 0, d.dossier.majGestion || 0, new Date(d.dossier.date).getTime() || 0);
const aRelancer = (d) => d.dossier.formule !== 'simple' && avancement(d.dossier).pct < 100 && Date.now() - derniereActivite(d) > JOURS_RELANCE * 864e5;

// Liste des dossiers de tous les garages, et la discussion avec chacun.
function DossiersGestion() {
  const [liste, setListe] = useState(null);
  const [erreur, setErreur] = useState('');
  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState('tous');
  const [garage, setGarage] = useState('');
  const [choisi, setChoisi] = useState(null); // clé compte/id

  const chargerListe = () =>
    G.dossiers().then(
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
        if (garage && d.compte !== garage) return false;
        if (filtre === 'relancer') return aRelancer(d);
        if (filtre === 'nonlus') return d.nonLus > 0;
        if (filtre === 'nouveaux') return d.nouveau;
        if (filtre === 'complets') return d.dossier.formule !== 'simple';
        if (filtre === 'simples') return d.dossier.formule === 'simple';
        if (filtre === 'encours') return pct < 100;
        if (filtre === 'termines') return pct === 100;
        return true;
      })
      .filter((d) => [d.garage, d.dossier.id, d.dossier.client?.nom, d.dossier.vehicule?.immat, d.dossier.assurance?.compagnie].join(' ').toLowerCase().includes(q.toLowerCase()))
      // non lus d'abord, puis activité la plus récente
      .sort((a, b) => (b.nonLus > 0) - (a.nonLus > 0) || b.nouveau - a.nouveau || (b.dernier?.date || 0) - (a.dernier?.date || 0) || b.dossier.date.localeCompare(a.dossier.date));
  }, [liste, q, filtre, garage]);
  const garages = useMemo(() => [...new Map((liste || []).map((d) => [d.compte, d.garage])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [liste]);

  const totalNonLus = (liste || []).reduce((a, d) => a + d.nonLus, 0);

  return (
    <section>
      <p className="mb-4 text-sm text-stone-500">
        Tous les dossiers de vos garages partenaires{liste ? ` · ${liste.length} dossier(s)` : ''}{totalNonLus ? ` · ${totalNonLus} message(s) non lu(s)` : ''}
      </p>

      <div className="grid gap-5 lg:grid-cols-[minmax(320px,420px)_1fr]">
        <div className="glass-soft flex max-h-[calc(100vh-180px)] flex-col rounded-2xl p-4">
          <div className="relative mb-3">
            <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-stone-500" />
            <input className="input pl-9" placeholder="Garage, n°, client, immatriculation…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input mb-3" value={garage} onChange={(e) => setGarage(e.target.value)} aria-label="Filtrer par garage">
            <option value="">Tous les garages ({garages.length})</option>
            {garages.map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
          </select>
          <div className="mb-3 flex flex-wrap gap-1.5 text-xs">
            {[['tous', 'Tous'], ['nouveaux', 'Nouveaux'], ['nonlus', 'Non lus'], ['relancer', 'À relancer'], ['complets', 'Complets'], ['simples', 'Simples'], ['encours', 'En cours'], ['termines', 'Terminés']].map(([k, l]) => (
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
                    {d.nouveau && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">Nouveau</span>}
                    {d.dossier.formule === 'simple' && <span className="rounded-full bg-stone-900/5 px-2 py-0.5 text-[10px] font-semibold text-stone-600">Simple</span>}
                    {d.dossier.essai && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Essai</span>}
                    {aRelancer(d) && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800">À relancer</span>}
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
      G.dossier(compte, id).then(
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
  const { etapes, pct, force } = avancement(f);
  const fait = Object.fromEntries(etapes.map((e) => [e.cle, e.fait]));
  const docs = f.documents || {};

  const etape = async (e) => {
    setAction(e);
    setErreur('');
    try {
      const r = await G.etape(compte, id, e);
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

        {f.formule === 'simple' ? (
          <p className="mt-5 border-t border-stone-200/70 pt-4 text-sm text-stone-500">Facture simple : le garage fait lui-même la déclaration à l'assurance.</p>
        ) : (
        <div className="mt-5 border-t border-stone-200/70 pt-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal size={15} /> Changer l'état du dossier</p>
          <div className="flex flex-wrap gap-1.5">
            {PALIERS.map((p) => (
              <button key={p} onClick={() => etape(String(p))} disabled={!!action || pct === p}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition ${pct === p ? 'bg-(--accent) text-(--accent-ink) shadow-sm' : 'bg-white/70 text-stone-700 hover:bg-white'}`}>
                {action === String(p) ? <Loader2 size={14} className="animate-spin" /> : pct === p && <Check size={14} />}
                {p} % <span className="text-xs font-normal opacity-75">{NOMS_PALIERS[p]}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-stone-500">
            Le garage est prévenu automatiquement dans la discussion.
            {force && <button onClick={() => etape('auto')} disabled={!!action} className="font-medium text-(--accent-text) underline">Revenir au calcul automatique (d'après les pièces)</button>}
          </p>
        </div>
        )}
        {erreur && <p className="mt-2 text-sm text-red-700">{erreur}</p>}
      </div>

      <Discussion
        titre={`Discussion avec ${data.garage}`}
        sousTitre="Tenez le garage informé des avancées et de vos relances."
        messages={data.messages}
        moi="gestion"
        suggestions={suggestionsGestion({ ...f, messages: data.messages })}
        onEnvoyer={async (t) => {
          const messages = await G.envoyer(compte, id, t);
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

// ---------- Espace gestionnaire : onglets Dossiers / Garages / Ventes ----------
export default function Gestion({ section, changer }) {
  const [ongletLocal, setOngletLocal] = useState('dossiers');
  const onglet = section || ongletLocal;
  const setOnglet = changer || setOngletLocal;
  const [chiffres, setChiffres] = useState(null);
  useEffect(() => {
    let fini = false;
    const charger = () =>
      Promise.all([G.garages(), G.dossiers(), G.ventes()]).then(([g, d, v]) => {
        if (fini) return;
        const mois = new Date().toISOString().slice(0, 7);
        setChiffres({
          garages: g.filter((x) => !x.bloque).length,
          enCours: d.filter((x) => !x.dossier.essai && x.dossier.statut !== 'payee').length,
          nouveaux: d.filter((x) => x.nouveau && !x.dossier.essai).length,
          nonLus: d.reduce((a, x) => a + x.nonLus, 0),
          caMois: v.ventes.filter((x) => new Date(x.date).toISOString().slice(0, 7) === mois).reduce((a, x) => a + x.montant_ht, 0),
        });
      }, () => {});
    charger();
    const t = setInterval(charger, 30000);
    return () => { fini = true; clearInterval(t); };
  }, []);

  const cartes = [
    ['Garages actifs', chiffres?.garages, Users],
    ['Dossiers en cours', chiffres?.enCours, FolderOpen],
    ['Nouveaux dossiers', chiffres?.nouveaux, Inbox],
    ['Messages non lus', chiffres?.nonLus, Send],
    ['Ventes du mois (HT)', chiffres ? eur(chiffres.caMois) : undefined, Euro],
  ];
  return (
    <section>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{section ? { dossiers: 'Dossiers reçus', garages: 'Garages partenaires', ventes: 'Ventes' }[onglet] : 'Gestion'}</h1>
          <p className="text-sm text-stone-500">Espace interne : les dossiers de tous vos garages partenaires arrivent ici.</p>
        </div>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        {cartes.map(([l, v, I], i) => (
          <motion.div key={l} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass-card rounded-2xl p-4">
            <p className="flex items-center gap-2 text-xs text-stone-500"><I size={14} className="text-(--accent-text)" /> {l}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">{v ?? '…'}</p>
          </motion.div>
        ))}
      </div>
      {!section && <div className="mb-5 flex w-fit rounded-full bg-stone-900/5 p-1 text-sm font-medium">
        {[['dossiers', 'Dossiers', FolderOpen], ['garages', 'Garages', Building2], ['ventes', 'Ventes', Receipt]].map(([k, l, I]) => (
          <button key={k} onClick={() => setOnglet(k)} className={`relative flex items-center gap-2 rounded-full px-4 py-1.5 transition ${onglet === k ? 'text-stone-900' : 'text-stone-500 hover:text-stone-800'}`}>
            {onglet === k && <motion.span layoutId="onglet-gestion" className="absolute inset-0 rounded-full bg-white shadow-sm" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
            <I size={15} className="relative" /> <span className="relative">{l}</span>
          </button>
        ))}
      </div>}
      {onglet === 'dossiers' && <DossiersGestion />}
      {onglet === 'garages' && <Garages />}
      {onglet === 'ventes' && <Ventes />}
    </section>
  );
}

function Garages() {
  const [liste, setListe] = useState(null);
  const [q, setQ] = useState('');
  const [ouvert, setOuvert] = useState(null);
  const charger = () => G.garages().then(setListe, () => setListe([]));
  useEffect(() => { charger(); }, []);
  const affiches = (liste || []).filter((g) => `${g.nom} ${g.email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
      <div className="glass-soft rounded-2xl p-4">
        <div className="relative mb-3">
          <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-stone-500" />
          <input className="input pl-9" placeholder="Nom du garage ou email…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {!liste ? <p className="flex items-center gap-2 p-6 text-sm text-stone-500"><Loader2 size={16} className="animate-spin" /> Chargement…</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="text-left text-xs text-stone-500">
                <tr><th className="p-2 font-medium">Garage</th><th className="p-2 font-medium">Inscrit le</th><th className="p-2 text-right font-medium">Dossiers</th><th className="p-2 text-right font-medium">En cours</th><th className="p-2 text-right font-medium">Jetons S / C</th><th className="p-2 text-right font-medium">Achats HT</th></tr>
              </thead>
              <tbody>
                {affiches.map((g) => (
                  <tr key={g.id} onClick={() => setOuvert(g.id)} className={`cursor-pointer border-t border-stone-200/70 transition hover:bg-white/70 ${ouvert === g.id ? 'bg-white' : ''} ${g.bloque ? 'opacity-50' : ''}`}>
                    <td className="p-2"><p className="font-medium">{g.nom}{g.bloque && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[10px] text-red-800">Suspendu</span>}</p><p className="text-xs text-stone-500">{g.email}</p></td>
                    <td className="p-2 text-stone-600">{new Date(g.creeLe).toLocaleDateString('fr-FR')}</td>
                    <td className="p-2 text-right">{g.dossiers.simple + g.dossiers.complet}</td>
                    <td className="p-2 text-right">{g.dossiers.enCours}</td>
                    <td className="p-2 text-right font-semibold">{g.soldes.simple || 0} / {g.soldes.complet || 0}</td>
                    <td className="p-2 text-right">{eur(g.achatsHT)}</td>
                  </tr>
                ))}
                {!affiches.length && <tr><td colSpan={6} className="p-8 text-center text-stone-500">Aucun garage inscrit pour l'instant.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {ouvert ? <FicheGarage key={ouvert} id={ouvert} onChange={charger} /> : (
        <div className="glass-soft grid min-h-60 place-items-center rounded-2xl p-8 text-center text-sm text-stone-500">Choisissez un garage pour voir sa fiche, lui offrir des jetons ou suspendre son compte.</div>
      )}
    </div>
  );
}

function FicheGarage({ id, onChange }) {
  const [d, setD] = useState(null);
  const [formule, setFormule] = useState('complet');
  const [qte, setQte] = useState(5);
  const [motif, setMotif] = useState('');
  const [msg, setMsg] = useState(null);
  const [confirmer, setConfirmer] = useState(false);
  const charger = () => G.garage(id).then(setD, (e) => setMsg({ ok: false, texte: e.message }));
  useEffect(() => { charger(); }, [id]); // eslint-disable-line
  if (!d) return <div className="glass-soft grid min-h-60 place-items-center rounded-2xl"><Loader2 size={18} className="animate-spin text-stone-400" /></div>;
  const g = d.garage;
  const ajuster = async (signe) => {
    setMsg(null);
    try {
      await G.jetons(id, formule, signe * Number(qte), motif);
      setMsg({ ok: true, texte: signe > 0 ? `${qte} jeton(s) offert(s).` : `${qte} jeton(s) retiré(s).` });
      setMotif('');
      charger(); onChange();
    } catch (e) { setMsg({ ok: false, texte: e.message }); }
  };
  const bloquer = async () => {
    await G.bloquer(id, !g.bloque).catch(() => {});
    setConfirmer(false);
    charger(); onChange();
  };
  return (
    <div className="glass-soft space-y-4 rounded-2xl p-5">
      <div>
        <p className="text-lg font-semibold">{g.nom}</p>
        <p className="text-sm text-stone-500">{g.email}</p>
        <p className="text-xs text-stone-500">{[g.entreprise?.adresse, g.entreprise?.tel, g.entreprise?.siret && `SIRET ${g.entreprise.siret}`].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(FORMULES_JETON).map(([k, f]) => (
          <div key={k} className="rounded-xl bg-white/80 p-3"><p className="text-xs text-stone-500">{f.court}</p><p className="text-2xl font-bold">{d.jetons.soldes[k] || 0}</p></div>
        ))}
      </div>
      <div className="space-y-2 rounded-xl bg-white/60 p-3">
        <p className="flex items-center gap-2 text-sm font-semibold"><Gift size={15} /> Offrir ou retirer des jetons</p>
        <div className="flex gap-2">
          <select className="input" value={formule} onChange={(e) => setFormule(e.target.value)}>
            {Object.entries(FORMULES_JETON).map(([k, f]) => <option key={k} value={k}>{f.court}</option>)}
          </select>
          <input className="input w-24" type="number" min={1} max={1000} value={qte} onChange={(e) => setQte(e.target.value)} />
        </div>
        <input className="input" placeholder="Motif (ex. geste commercial)" value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={200} />
        <div className="flex gap-2">
          <button onClick={() => ajuster(1)} disabled={!(qte > 0)} className="btn btn-primary flex-1 justify-center">Offrir</button>
          <button onClick={() => ajuster(-1)} disabled={!(qte > 0)} className="btn btn-ghost flex-1 justify-center">Retirer</button>
        </div>
        {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{msg.texte}</p>}
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Achats</p>
        {!d.paiements.length ? <p className="text-xs text-stone-500">Aucun achat.</p> : d.paiements.slice(0, 8).map((p) => (
          <p key={p.session} className="flex justify-between text-xs text-stone-600"><span>{new Date(p.date).toLocaleDateString('fr-FR')} · {p.qte} {FORMULES_JETON[p.formule]?.court}</span><b>{eur(p.montant_ht)} HT</b></p>
        ))}
      </div>
      <button onClick={() => (confirmer ? bloquer() : setConfirmer(true))}
        className={`flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm transition ${g.bloque ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : confirmer ? 'bg-red-600 text-white' : 'text-red-700 hover:bg-red-50'}`}>
        <Ban size={15} /> {g.bloque ? 'Réactiver le compte' : confirmer ? 'Confirmer : suspendre ce compte' : 'Suspendre le compte'}
      </button>
    </div>
  );
}

function Ventes() {
  const [d, setD] = useState(null);
  useEffect(() => { G.ventes().then(setD, () => setD({ ventes: [], stripe: false })); }, []);
  if (!d) return <p className="flex items-center gap-2 p-6 text-sm text-stone-500"><Loader2 size={16} className="animate-spin" /> Chargement…</p>;
  const parMois = d.ventes.reduce((acc, v) => {
    const m = new Date(v.date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    (acc[m] ||= { ht: 0, ttc: 0, n: 0 }); acc[m].ht += v.montant_ht; acc[m].ttc += v.montant_ttc; acc[m].n++;
    return acc;
  }, {});
  return (
    <div className="space-y-5">
      {!d.stripe && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Stripe n'est pas encore configuré sur le serveur : les garages ne peuvent pas acheter de jetons. Voir le guide de mise en ligne.</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        {Object.entries(parMois).slice(0, 3).map(([m, x]) => (
          <div key={m} className="glass-card rounded-2xl p-4"><p className="text-xs text-stone-500 capitalize">{m}</p><p className="text-2xl font-bold">{eur(x.ht)} <span className="text-sm font-medium text-stone-500">HT</span></p><p className="text-xs text-stone-500">{x.n} vente(s) · {eur(x.ttc)} TTC</p></div>
        ))}
      </div>
      <div className="glass-soft overflow-x-auto rounded-2xl p-4">
        <table className="w-full min-w-[620px] text-sm">
          <thead className="text-left text-xs text-stone-500"><tr><th className="p-2 font-medium">Date</th><th className="p-2 font-medium">Garage</th><th className="p-2 font-medium">Achat</th><th className="p-2 text-right font-medium">HT</th><th className="p-2 text-right font-medium">TTC</th></tr></thead>
          <tbody>
            {d.ventes.map((v) => (
              <tr key={v.session} className="border-t border-stone-200/70">
                <td className="p-2 whitespace-nowrap text-stone-600">{new Date(v.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                <td className="p-2">{v.garage}</td>
                <td className="p-2">{v.qte} jeton(s) {FORMULES_JETON[v.formule]?.court}</td>
                <td className="p-2 text-right font-semibold">{eur(v.montant_ht)}</td>
                <td className="p-2 text-right">{eur(v.montant_ttc)}</td>
              </tr>
            ))}
            {!d.ventes.length && <tr><td colSpan={5} className="p-8 text-center text-stone-500">Aucune vente pour l'instant.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
