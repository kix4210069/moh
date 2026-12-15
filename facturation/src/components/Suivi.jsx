import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Camera, FileSignature, Send, Banknote, FolderInput, Pencil, Trash2, Loader2, Undo2, AlertTriangle, MessagesSquare, CalendarPlus, CalendarDays } from 'lucide-react';
import { TYPES_RDV, finRdv } from '../agenda';
import Discussion from './Discussion';
import { SUGGESTIONS_GARAGE, suggestionsGestion, nonLusLocal, nouveauMessage } from '../discussion';
import { api, SERVEUR } from '../api';
import { FriseAvancement } from './Avancement';
import { DOCS } from '../documents';
import { DOCS_REQUIS, avancement, compresserPhoto } from '../avancement';
import { isoLocal } from '../data';
import { eur, totaux } from '../utils';

const MAX_PHOTOS = 6;
const dateFr = (iso) => (iso ? new Date(iso.length === 10 ? iso + 'T12:00' : iso).toLocaleDateString('fr-FR') : '');
const aujourdhui = () => isoLocal(new Date());

// Page de suivi d'un dossier : chaque étape se coche ici et le pourcentage suit.
export default function Suivi({ facture: f, onMaj, onBack, onModifier, onCession, nomGarage, nonLus = 0, onLu, ouvrirDiscussion, rdvs = [], onPlanifier }) {
  const ancreDiscussion = useRef(null);
  useEffect(() => {
    if (ouvrirDiscussion) setTimeout(() => ancreDiscussion.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350);
  }, [ouvrirDiscussion]);
  const [ajout, setAjout] = useState(false);
  const [erreur, setErreur] = useState('');
  const { pct, etapes } = avancement(f);
  const fait = Object.fromEntries(etapes.map((e) => [e.cle, e.fait]));
  const docs = f.documents || {};
  const photos = f.photos || [];
  const maj = (champs) => onMaj({ ...f, ...champs });

  const basculerDoc = (t) => {
    const d = { ...docs };
    if (d[t]) delete d[t];
    else d[t] = aujourdhui();
    maj({ documents: d });
  };

  const ajouterPhotos = async (fichiers) => {
    const liste = [...fichiers].filter((x) => x.type.startsWith('image/')).slice(0, MAX_PHOTOS - photos.length);
    if (!liste.length) return;
    setAjout(true);
    setErreur('');
    try {
      const nouvelles = [];
      for (const x of liste) nouvelles.push({ data: await compresserPhoto(x), date: new Date().toISOString() });
      maj({ photos: [...photos, ...nouvelles] });
    } catch {
      setErreur("Impossible de lire une des photos. Essayez avec une autre image.");
    } finally {
      setAjout(false);
    }
  };

  const statutAvant = f.cession ? 'autorise' : 'brouillon';

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button onClick={onBack} className="btn btn-ghost"><ArrowLeft size={16} /> Mes dossiers</button>
        <div className="flex flex-wrap gap-2">
          {onPlanifier && <button onClick={() => onPlanifier()} className="btn btn-ghost"><CalendarPlus size={16} /> Planifier la pose</button>}
          <button onClick={() => ancreDiscussion.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="btn btn-ghost">
            <MessagesSquare size={16} /> Discussion
            {nonLus > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">{nonLus}</span>}
          </button>
          <button onClick={onModifier} className="btn btn-ghost"><Pencil size={16} /> Modifier le dossier</button>
        </div>
      </div>

      <div className="glass-soft rounded-2xl p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Suivi du dossier {f.id}</h1>
            <p className="text-sm text-stone-500">
              {[f.client?.nom, f.vehicule?.immat, `${f.vehicule?.marque || ''} ${f.vehicule?.modele || ''}`.trim(), f.assurance?.compagnie].filter(Boolean).join(' · ')}
            </p>
          </div>
          <p className="text-sm text-stone-500">Part assurance : <b className="text-stone-800">{eur(totaux(f).partAssurance)}</b></p>
        </div>
        <FriseAvancement facture={f} />
        {rdvs.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2 border-t border-stone-200/70 pt-4">
            {[...rdvs].sort((a, b) => (a.date + a.debut).localeCompare(b.date + b.debut)).map((r) => (
              <button key={r.id} onClick={() => onPlanifier?.(r)}
                className={`flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-sm shadow-sm transition hover:bg-white ${r.statut === 'annule' ? 'line-through opacity-50' : ''}`}>
                <CalendarDays size={14} className="text-stone-500" />
                <span className={`h-2 w-2 rounded-full ${(TYPES_RDV[r.type] || TYPES_RDV.autre).point}`} />
                {TYPES_RDV[r.type]?.label} · {new Date(r.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} {r.debut}–{finRdv(r)}
                {r.statut === 'fait' && ' ✓'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 1. Documents — 20 % */}
      <Etape numero={1} pct={20} titre="Documents déposés" fait={fait.documents} icone={FolderInput}>
        <div className="grid gap-3 sm:grid-cols-3">
          {Object.entries(DOCS).map(([t, d]) => (
            <button
              key={t}
              type="button"
              onClick={() => basculerDoc(t)}
              className={`flex items-center justify-between gap-2 rounded-xl border-2 bg-white/80 p-3 text-left text-sm transition ${docs[t] ? 'border-emerald-300' : 'border-dashed border-stone-300 hover:border-(--accent)'}`}
            >
              <span>
                <span className="block font-semibold">{d.label}{!DOCS_REQUIS.includes(t) && <span className="font-normal text-stone-400"> (si le véhicule en a un)</span>}</span>
                <span className={`text-xs ${docs[t] ? 'text-emerald-700' : 'text-stone-500'}`}>{docs[t] ? `Reçu le ${dateFr(docs[t])}` : 'Cliquer quand il est reçu'}</span>
              </span>
              {docs[t] ? <Check size={18} className="shrink-0 text-emerald-600" /> : <span className="h-4 w-4 shrink-0 rounded-full border-2 border-stone-300" />}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-stone-500">
          Les documents passés au scan IA sont cochés automatiquement. <button type="button" onClick={onModifier} className="text-(--accent-text) hover:underline">Scanner des documents</button>
        </p>
      </Etape>

      {/* 2. Cession + photos — 50 % */}
      <Etape numero={2} pct={50} titre="Cession signée et photos du vitrage remplacé" fait={fait.travaux} icone={FileSignature}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl bg-white/80 p-4">
            <p className="mb-2 text-sm font-semibold">Cession de créance</p>
            {f.cession ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-sm text-emerald-800"><Check size={14} /> Signée le {dateFr(f.cession.date)}</span>
                <button type="button" onClick={onCession} className="text-sm text-(--accent-text) hover:underline">Voir l'acte</button>
              </div>
            ) : f.statut === 'brouillon' ? (
              <div className="space-y-2 text-sm">
                <p className="text-stone-500">La cession se signe une fois les travaux autorisés.</p>
                <button type="button" onClick={() => maj({ statut: 'autorise' })} className="btn btn-primary">Travaux autorisés</button>
              </div>
            ) : (
              <button type="button" onClick={onCession} className="btn btn-primary"><FileSignature size={16} /> Faire signer la cession</button>
            )}
          </div>

          <div className="rounded-xl bg-white/80 p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">Photos du vitrage remplacé</p>
              <span className="text-xs text-stone-400">{photos.length}/{MAX_PHOTOS}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {photos.map((ph, i) => (
                <div key={ph.date + i} className="group relative aspect-square overflow-hidden rounded-lg bg-stone-100">
                  <img src={ph.data} alt={`Vitrage remplacé, photo ${i + 1}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    aria-label="Supprimer la photo"
                    onClick={() => maj({ photos: photos.filter((_, j) => j !== i) })}
                    className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <label className="grid aspect-square cursor-pointer place-items-center rounded-lg border-2 border-dashed border-stone-300 text-stone-400 hover:border-(--accent) hover:text-(--accent-text)">
                  <input type="file" accept="image/*" multiple className="sr-only" data-photos onChange={(e) => { ajouterPhotos(e.target.files); e.target.value = ''; }} />
                  {ajout ? <Loader2 size={20} className="animate-spin" /> : <span className="flex flex-col items-center gap-1 text-xs"><Camera size={20} /> Ajouter</span>}
                </label>
              )}
            </div>
            {erreur && <p className="mt-2 text-xs text-rose-700">{erreur}</p>}
          </div>
        </div>
      </Etape>

      {/* 3. Envoi à l'assurance — 80 % */}
      <Etape numero={3} pct={80} titre="Envoyé à l'assurance" fait={fait.envoi} icone={Send}>
        {fait.envoi ? (
          <Fait texte={`Envoyé${f.envoiAssurance ? ` le ${dateFr(f.envoiAssurance)}` : ''} à ${f.assurance?.compagnie || "l'assurance"}`}
            onAnnuler={f.statut === 'envoyee' && !f.majGestion ? () => maj({ statut: statutAvant, envoiAssurance: undefined }) : null} />
        ) : (
          <div className="space-y-2">
            {(!fait.documents || !fait.travaux) && (
              <p className="flex items-center gap-2 text-sm text-amber-700"><AlertTriangle size={15} /> Il manque encore : {[!fait.documents && 'des documents', !f.cession && 'la cession signée', !photos.length && 'les photos'].filter(Boolean).join(', ')}.</p>
            )}
            <button type="button" onClick={() => maj({ statut: 'envoyee', envoiAssurance: aujourdhui() })} className="btn btn-primary"><Send size={16} /> Marquer comme envoyé à l'assurance</button>
          </div>
        )}
      </Etape>

      {/* 4. Paiement — 100 % */}
      <Etape numero={4} pct={100} titre="Paiement de l'assurance reçu" fait={fait.paiement} icone={Banknote}>
        {fait.paiement ? (
          <Fait texte={`Paiement reçu${f.paiement ? ` le ${dateFr(f.paiement)}` : ''} · ${eur(totaux(f).partAssurance)}`}
            onAnnuler={f.majGestion ? null : () => maj({ statut: 'envoyee', paiement: undefined })} />
        ) : (
          <button type="button" disabled={!fait.envoi} onClick={() => maj({ statut: 'payee', paiement: aujourdhui() })} className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40">
            <Banknote size={16} /> Paiement reçu
          </button>
        )}
      </Etape>

      {pct === 100 && (
        <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-emerald-50 p-4 text-center font-medium text-emerald-800">
          Dossier terminé : l'assurance a payé.
        </motion.p>
      )}

      <div ref={ancreDiscussion} className="scroll-mt-4">
        <DiscussionDossier f={f} onMaj={onMaj} nomGarage={nomGarage} onLu={onLu} />
      </div>
    </section>
  );
}

function Etape({ numero, pct, titre, fait, icone: Icone, children }) {
  return (
    <div className={`glass-soft rounded-2xl p-5 ${fait ? 'ring-2 ring-emerald-200' : ''}`}>
      <div className="mb-4 flex items-center gap-3">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${fait ? 'bg-emerald-500 text-white' : 'bg-(--accent) text-(--accent-ink)'}`}>
          {fait ? <Check size={18} /> : <Icone size={17} />}
        </span>
        <h2 className="flex-1 font-semibold">{numero}. {titre}</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${fait ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-900/5 text-stone-600'}`}>{pct} %</span>
      </div>
      {children}
    </div>
  );
}

const Fait = ({ texte, onAnnuler }) => (
  <div className="flex flex-wrap items-center gap-3">
    <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-sm text-emerald-800"><Check size={14} /> {texte}</span>
    {onAnnuler && <button type="button" onClick={onAnnuler} className="flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800"><Undo2 size={12} /> Annuler</button>}
  </div>
);

// Discussion du dossier, côté garage.
// Version serveur : les messages sont sur le serveur et le gestionnaire répond depuis son propre compte.
// Version Claude / navigateur : les messages sont gardés dans le dossier ; un sélecteur permet d'essayer les deux côtés.
function DiscussionDossier({ f, onMaj, nomGarage, onLu }) {
  const [messages, setMessages] = useState([]);
  const [chargement, setChargement] = useState(SERVEUR);
  const [erreur, setErreur] = useState('');
  const [role, setRole] = useState('garage');

  useEffect(() => {
    if (!SERVEUR) return;
    let fini = false;
    const charger = () =>
      api.messages(f.id).then(
        (m) => { if (!fini) { setMessages(m); setErreur(''); setChargement(false); onLu?.(f.id); } },
        () => { if (!fini) { setErreur('Messages indisponibles pour le moment.'); setChargement(false); } }
      );
    charger();
    const t = setInterval(charger, 10000);
    return () => { fini = true; clearInterval(t); };
  }, [f.id]); // eslint-disable-line

  // Version locale : ouvrir le fil côté garage marque les messages du gestionnaire comme lus.
  const locaux = f.messages || [];
  const dernier = locaux.at(-1)?.id || 0;
  useEffect(() => {
    if (SERVEUR || role !== 'garage' || !nonLusLocal(f, 'garage')) return;
    onMaj({ ...f, lu: { ...f.lu, garage: dernier } });
  }, [dernier, role]); // eslint-disable-line

  if (SERVEUR) {
    return (
      <Discussion
        titre="Discussion avec votre gestionnaire"
        sousTitre="Il vous tient informé des avancées et des relances ; posez-lui vos questions ici."
        messages={messages}
        moi="garage"
        chargement={chargement}
        erreur={erreur}
        suggestions={SUGGESTIONS_GARAGE}
        onEnvoyer={async (t) => setMessages(await api.envoyerMessage(f.id, t))}
      />
    );
  }

  const envoyer = (t) => {
    const m = nouveauMessage(role, role === 'garage' ? nomGarage || 'Garage' : 'Gestionnaire', t);
    onMaj({ ...f, messages: [...locaux, m], lu: { ...f.lu, [role]: m.id } });
  };
  return (
    <Discussion
      titre={role === 'garage' ? 'Discussion avec votre gestionnaire' : `Discussion avec ${nomGarage || 'le garage'}`}
      sousTitre="Essai : choisissez qui écrit. En ligne, chacun écrit depuis son propre compte."
      messages={locaux}
      moi={role}
      suggestions={role === 'garage' ? SUGGESTIONS_GARAGE : suggestionsGestion(f)}
      onEnvoyer={envoyer}
      entete={
        <div className="flex rounded-full bg-stone-900/5 p-1 text-xs font-medium" role="radiogroup" aria-label="Écrire en tant que">
          {[['garage', 'Garage'], ['gestion', 'Gestionnaire']].map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={role === k} onClick={() => setRole(k)}
              className={`rounded-full px-3 py-1 transition ${role === k ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'}`}>
              {l}
            </button>
          ))}
        </div>
      }
    />
  );
}
