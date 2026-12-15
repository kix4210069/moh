import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessagesSquare, SendHorizontal, Loader2, Sparkles } from 'lucide-react';

const heure = (t) => {
  const d = new Date(t);
  const auj = new Date().toDateString() === d.toDateString();
  return auj
    ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};

// Fil de discussion d'un dossier. moi = 'garage' ou 'gestion' : mes messages sont à droite.
export default function Discussion({ titre, sousTitre, messages, moi, onEnvoyer, suggestions = [], chargement, erreur, entete }) {
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreurEnvoi, setErreurEnvoi] = useState('');
  const fil = useRef(null);
  const champ = useRef(null);

  useEffect(() => {
    fil.current?.scrollTo({ top: fil.current.scrollHeight, behavior: 'smooth' });
  }, [messages?.length]);

  const envoyer = async () => {
    const t = texte.trim();
    if (!t || envoi) return;
    setEnvoi(true);
    setErreurEnvoi('');
    try {
      await onEnvoyer(t);
      setTexte('');
    } catch (e) {
      setErreurEnvoi(e?.message || "Le message n'est pas parti. Réessayez.");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="glass-soft flex flex-col rounded-2xl p-5">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-(--accent) text-(--accent-ink)"><MessagesSquare size={17} /></span>
        <div className="flex-1">
          <h2 className="font-semibold">{titre}</h2>
          {sousTitre && <p className="text-xs text-stone-500">{sousTitre}</p>}
        </div>
        {entete}
      </div>

      <div ref={fil} className="max-h-[420px] min-h-40 space-y-2 overflow-y-auto rounded-xl bg-white/60 p-3" aria-live="polite">
        {chargement && !messages?.length ? (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-stone-500"><Loader2 size={16} className="animate-spin" /> Chargement…</p>
        ) : !messages?.length ? (
          <p className="py-10 text-center text-sm text-stone-500">Aucun message pour l'instant.</p>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((m) =>
              m.auto ? (
                <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex justify-center">
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-center text-xs text-emerald-800">
                    {m.texte} <span className="text-emerald-600/70">· {heure(m.date)}</span>
                  </span>
                </motion.div>
              ) : (
                <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${m.auteur === moi ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${m.auteur === moi ? 'rounded-br-md bg-(--accent) text-(--accent-ink)' : 'rounded-bl-md bg-white text-stone-800'}`}>
                    <p className={`mb-0.5 text-[11px] font-semibold ${m.auteur === moi ? 'opacity-80' : 'text-stone-500'}`}>{m.auteur === moi ? 'Vous' : m.nom}</p>
                    <p className="break-words whitespace-pre-wrap">{m.texte}</p>
                    <p className={`mt-1 text-right text-[10px] ${m.auteur === moi ? 'opacity-70' : 'text-stone-400'}`}>{heure(m.date)}</p>
                  </div>
                </motion.div>
              )
            )}
          </AnimatePresence>
        )}
      </div>
      {erreur && <p className="mt-2 text-xs text-red-700">{erreur}</p>}

      {suggestions.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Sparkles size={14} className="text-stone-400" />
          {suggestions.map(([label, t]) => (
            <button key={label} type="button" onClick={() => { setTexte(t); champ.current?.focus(); }}
              className="rounded-full border border-stone-300/80 bg-white/80 px-3 py-1 text-xs text-stone-700 transition hover:border-(--accent) hover:text-stone-900">
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-end gap-2">
        <textarea
          ref={champ}
          rows={2}
          className="input min-h-11 flex-1 resize-y"
          placeholder="Écrire un message… (Entrée pour envoyer, Maj+Entrée pour aller à la ligne)"
          value={texte}
          maxLength={4000}
          onChange={(e) => setTexte(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              envoyer();
            }
          }}
        />
        <button type="button" onClick={envoyer} disabled={!texte.trim() || envoi} className="btn btn-primary h-11 disabled:cursor-not-allowed disabled:opacity-40" aria-label="Envoyer">
          {envoi ? <Loader2 size={16} className="animate-spin" /> : <SendHorizontal size={16} />} Envoyer
        </button>
      </div>
      {erreurEnvoi && <p className="mt-2 text-xs text-red-700">{erreurEnvoi}</p>}
    </div>
  );
}
