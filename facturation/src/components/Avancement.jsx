import { motion } from 'framer-motion';
import { avancement } from '../avancement';

// Petite barre pour la liste des dossiers.
export function BarreAvancement({ facture, onClick }) {
  const { pct, prochaine } = avancement(facture);
  const fini = pct === 100;
  return (
    <button
      type="button"
      onClick={onClick}
      title={prochaine ? `Prochaine étape : ${prochaine.label}` : 'Dossier terminé'}
      className="group flex w-36 items-center gap-2 text-left"
    >
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-stone-900/8">
        <motion.span
          className={`block h-full rounded-full ${fini ? 'bg-emerald-500' : 'bg-(--accent)'}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </span>
      <span className={`w-10 text-right text-xs font-semibold tabular-nums ${fini ? 'text-emerald-700' : 'text-stone-700'} group-hover:underline`}>
        {pct} %
      </span>
    </button>
  );
}

// Grande barre avec les paliers 20 / 50 / 80 / 100.
export function FriseAvancement({ facture }) {
  const { pct, etapes } = avancement(facture);
  const fini = pct === 100;
  return (
    <div>
      <div className="mb-2 flex items-end justify-between">
        <p className="text-sm text-stone-500">Avancement du dossier</p>
        <p className={`text-3xl font-bold tabular-nums ${fini ? 'text-emerald-600' : 'text-(--accent-text)'}`}>{pct} %</p>
      </div>
      <div className="relative h-3 rounded-full bg-stone-900/8">
        <motion.div
          className={`h-full rounded-full ${fini ? 'bg-emerald-500' : 'bg-(--accent)'}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
        {etapes.map((e) => (
          <span
            key={e.cle}
            className={`absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white shadow ${
              pct >= e.pct ? (fini ? 'bg-emerald-500' : 'bg-(--accent)') : 'bg-stone-300'
            }`}
            style={{ left: `${e.pct}%` }}
          />
        ))}
      </div>
      <div className="relative mt-3 h-8 text-[11px] text-stone-500">
        {etapes.map((e) => (
          <span key={e.cle} className={`absolute w-24 -translate-x-1/2 text-center leading-tight last:-translate-x-full last:text-right ${pct >= e.pct ? 'font-semibold text-stone-800' : ''}`} style={{ left: `${e.pct}%` }}>
            {e.pct} % · {e.court}
          </span>
        ))}
      </div>
    </div>
  );
}
