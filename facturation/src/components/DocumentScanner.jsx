import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ScanLine, Upload, X, Sparkles, Check, Loader2, Car, ShieldCheck, ClipboardCheck, AlertTriangle, Square, FileText } from 'lucide-react';
import { DOCS as DOCS_BASE, consigne } from '../documents';
import { SERVEUR, api } from '../api';

const ICONES = { carteGrise: Car, assurance: ShieldCheck, controle: ClipboardCheck };
export const DOCS = Object.fromEntries(Object.entries(DOCS_BASE).map(([k, d]) => [k, { ...d, icon: ICONES[k] }]));

const MESSAGES = {
  not_granted: "L'accès à Claude a été refusé pour cette page.",
  sampling_disabled: "Claude n'est pas disponible pour ce compte.",
  images_unavailable: "L'envoi d'images à Claude n'est pas possible ici.",
  image_rejected: 'Une image a été refusée (format JPEG, PNG ou WebP, 20 Mo max). Essayez une autre photo.',
  rate_limited: 'Trop de demandes pour le moment : réessayez dans quelques minutes.',
  session_expired: 'Reconnectez-vous à Claude puis réessayez.',
  refused: "Claude n'a pas pu traiter ces documents.",
  invalid_json: "La réponse n'a pas pu être lue. Réessayez.",
  empty_completion: "Aucune information n'a été trouvée. Essayez une photo plus nette.",
};

export default function DocumentScanner({ onAppliquer }) {
  const [sample, setSample] = useState(undefined); // undefined = en cours, null = indisponible
  const [images, setImages] = useState(false);
  const [fichiers, setFichiers] = useState({});
  const [etat, setEtat] = useState('idle'); // idle | analyse | resultat | erreur
  const [erreur, setErreur] = useState('');
  const [resultat, setResultat] = useState(null);
  const [applique, setApplique] = useState(false);
  const ctl = useRef(null);

  useEffect(() => {
    let vivant = true;
    (async () => {
      // Version serveur : le scan passe par le serveur de l'app (API Claude, clé de l'atelier).
      if (SERVEUR) {
        const actif = await api.scanDisponible().catch(() => false);
        if (!vivant) return;
        setSample(actif ? 'serveur' : null);
        setImages(actif);
        return;
      }
      const s = window.claude?.use ? await window.claude.use('sample').catch(() => null) : null;
      const lim = s ? await s.limits().catch(() => null) : null;
      if (!vivant) return;
      setSample(() => s); // une fonction : ne pas la passer telle quelle à setState
      setImages(!!lim?.images);
    })();
    return () => { vivant = false; ctl.current?.abort(); };
  }, []);

  useEffect(() => () => Object.values(fichiers).forEach((f) => URL.revokeObjectURL(f.url)), []); // eslint-disable-line

  const choisir = (type, file) => {
    if (!file || !(file.type.startsWith('image/') || (SERVEUR && file.type === 'application/pdf'))) return;
    setFichiers((p) => {
      if (p[type]) URL.revokeObjectURL(p[type].url);
      return { ...p, [type]: { file, url: URL.createObjectURL(file) } };
    });
    setApplique(false);
  };
  const retirer = (type) =>
    setFichiers((p) => {
      URL.revokeObjectURL(p[type].url);
      const { [type]: _, ...reste } = p;
      return reste;
    });

  const types = Object.keys(DOCS).filter((t) => fichiers[t]);

  const analyser = async () => {
    if (!sample || !types.length) return;
    ctl.current = new AbortController();
    setEtat('analyse');
    setErreur('');
    setApplique(false);
    try {
      const data = SERVEUR
        ? await api.scanner(types.map((t) => ({ type: t, file: fichiers[t].file })), ctl.current.signal)
        : await sample.json(consigne(types), {
            images: types.map((t) => fichiers[t].file),
            signal: ctl.current.signal,
          });
      const propre = {};
      for (const t of types) {
        const o = data && typeof data[t] === 'object' && data[t] ? data[t] : {};
        propre[t] = {};
        for (const k of Object.keys(DOCS[t].champs)) propre[t][k] = o[k] == null ? '' : String(o[k]).trim();
        if (o.erreur) propre[t].erreur = String(o.erreur);
      }
      setResultat(propre);
      setEtat('resultat');
    } catch (e) {
      if (e?.code === 'cancelled' || e?.name === 'AbortError') return setEtat('idle');
      if (SERVEUR) {
        setErreur(e?.message || 'Une erreur est survenue pendant l’analyse. Réessayez.');
        return setEtat('erreur');
      }
      if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(e?.code)) setSample(null);
      if (e?.code === 'images_unavailable') setImages(false);
      setErreur(MESSAGES[e?.code] || 'Une erreur est survenue pendant l’analyse. Réessayez.');
      setEtat('erreur');
    }
  };

  const modifier = (t, k, v) => setResultat((r) => ({ ...r, [t]: { ...r[t], [k]: v } }));

  // Avertissements utiles à l'atelier : plaques différentes, assurance ou CT expirés.
  const alertes = [];
  if (resultat) {
    const norm = (s) => (s || '').replace(/[\s-]/g, '').toUpperCase();
    const plaques = [...new Set(types.map((t) => norm(resultat[t]?.immat)).filter(Boolean))];
    if (plaques.length > 1) alertes.push("Les immatriculations ne concordent pas d'un document à l'autre.");
    const auj = new Date().toISOString().slice(0, 10);
    if (resultat.assurance?.fin && resultat.assurance.fin < auj) alertes.push("L'attestation d'assurance semble expirée.");
    if (resultat.controle?.echeance && resultat.controle.echeance < auj) alertes.push('Le contrôle technique semble dépassé.');
    if (/d[ée]favorable|contre/i.test(resultat.controle?.resultat || '')) alertes.push(`Contrôle technique : ${resultat.controle.resultat}.`);
  }

  const appliquer = () => {
    onAppliquer(resultat);
    setApplique(true);
  };

  const indispo = sample === null || (sample && !images);

  return (
    <section className="glass-soft overflow-hidden rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-semibold text-(--accent-text)">
            <ScanLine size={18} /> Scanner les documents
            <span className="rounded-full bg-(--accent) px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-(--accent-ink)">IA</span>
          </h3>
          <p className="text-xs text-stone-500">
            Photographiez la carte grise, le mémo d'assurance et le contrôle technique : l'IA remplit le dossier pour vous.
          </p>
        </div>
        {etat === 'analyse' ? (
          <button type="button" onClick={() => ctl.current?.abort()} className="btn btn-ghost">
            <Square size={14} /> Arrêter
          </button>
        ) : (
          <button
            type="button"
            onClick={analyser}
            disabled={!types.length || indispo || sample === undefined}
            className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Sparkles size={16} /> Analyser {types.length ? `${types.length} document${types.length > 1 ? 's' : ''}` : ''}
          </button>
        )}
      </div>

      {indispo && (
        <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          {SERVEUR
            ? "Le scan IA n'est pas encore activé sur ce serveur (clé API Claude manquante). Vous pouvez remplir le dossier à la main."
            : "L'analyse IA fonctionne quand l'application est ouverte dans Claude. Vous pouvez remplir le dossier à la main."}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {Object.entries(DOCS).map(([t, d]) => (
          <Zone key={t} type={t} doc={d} fichier={fichiers[t]} onChoisir={choisir} onRetirer={retirer} analyse={etat === 'analyse'} />
        ))}
      </div>

      <AnimatePresence mode="wait">
        {etat === 'analyse' && (
          <motion.p key="a" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-4 flex items-center gap-2 text-sm text-stone-600">
            <Loader2 size={16} className="animate-spin text-(--accent-text)" /> Lecture des documents en cours… (cela peut prendre jusqu'à une minute)
          </motion.p>
        )}
        {etat === 'erreur' && (
          <motion.p key="e" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
            {erreur}
          </motion.p>
        )}
        {etat === 'resultat' && resultat && (
          <motion.div key="r" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5 space-y-4">
            <p className="text-sm text-stone-600">Vérifiez et corrigez si besoin, puis appliquez au dossier.</p>
            <div className="grid gap-3 lg:grid-cols-3">
              {types.map((t) => (
                <div key={t} className="rounded-2xl bg-white/80 p-4">
                  <p className="mb-2 text-sm font-semibold">{DOCS[t].label}</p>
                  {resultat[t].erreur && (
                    <p className="mb-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">{resultat[t].erreur}</p>
                  )}
                  <div className="space-y-2">
                    {Object.entries(DOCS[t].champs).map(([k, l]) => (
                      <label key={k} className="block">
                        <span className="text-[11px] text-stone-500">{l}</span>
                        <input
                          className={`input py-1.5 text-sm ${resultat[t][k] ? '' : 'bg-stone-50'}`}
                          value={resultat[t][k]}
                          placeholder="non trouvé"
                          onChange={(e) => modifier(t, k, e.target.value)}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {alertes.length > 0 && (
              <ul className="space-y-1 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                {alertes.map((a) => (
                  <li key={a} className="flex items-start gap-2"><AlertTriangle size={15} className="mt-0.5 shrink-0" /> {a}</li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={appliquer} className="btn btn-primary">
                <Check size={16} /> Appliquer au dossier
              </button>
              {applique && <span className="text-sm text-emerald-700">Champs du dossier remplis ✓</span>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function Zone({ type, doc, fichier, onChoisir, onRetirer, analyse }) {
  const [survol, setSurvol] = useState(false);
  const Icon = doc.icon;
  return (
    <label
      data-zone={type}
      onDragOver={(e) => { e.preventDefault(); setSurvol(true); }}
      onDragLeave={() => setSurvol(false)}
      onDrop={(e) => { e.preventDefault(); setSurvol(false); onChoisir(type, e.dataTransfer.files[0]); }}
      className={`relative flex h-36 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed bg-white/70 text-center transition ${
        survol ? 'border-(--accent) bg-(--accent-soft)' : fichier ? 'border-transparent' : 'border-stone-300 hover:border-(--accent)'
      }`}
    >
      <input type="file" accept={SERVEUR ? 'image/jpeg,image/png,image/webp,image/gif,application/pdf' : 'image/jpeg,image/png,image/webp,image/gif'} className="sr-only" onChange={(e) => { onChoisir(type, e.target.files[0]); e.target.value = ''; }} />
      {fichier ? (
        <>
          {fichier.file.type === 'application/pdf' ? (
            <span className="absolute inset-0 grid place-items-center bg-stone-100 text-xs text-stone-500">
              <span className="flex flex-col items-center gap-1"><FileText size={28} className="text-(--accent-text)" /> {fichier.file.name.slice(0, 28)}</span>
            </span>
          ) : (
            <img src={fichier.url} alt={doc.label} className="absolute inset-0 h-full w-full object-cover" />
          )}
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2 text-left text-xs font-semibold text-white">{doc.label}</span>
          {analyse && (
            <motion.span
              className="absolute inset-x-0 h-0.5 bg-(--accent) shadow-[0_0_12px_var(--accent)]"
              initial={{ top: '0%' }}
              animate={{ top: ['0%', '100%', '0%'] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
          {!analyse && (
            <button
              type="button"
              aria-label={`Retirer ${doc.label}`}
              onClick={(e) => { e.preventDefault(); onRetirer(type); }}
              className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
            >
              <X size={14} />
            </button>
          )}
        </>
      ) : (
        <>
          <Icon size={26} className="mb-1 text-(--accent-text)" />
          <span className="text-sm font-semibold">{doc.label}</span>
          <span className="text-xs text-stone-500">{doc.hint}</span>
          <span className="mt-2 flex items-center gap-1 text-xs text-stone-400"><Upload size={12} /> {SERVEUR ? 'Photo, PDF ou glisser-déposer' : 'Photo ou glisser-déposer'}</span>
        </>
      )}
    </label>
  );
}
