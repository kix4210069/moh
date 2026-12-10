// Graphiques animés (framer-motion), sans bibliothèque de graphiques.
import { useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence, animate, useInView } from 'framer-motion';

const ressort = { type: 'spring', stiffness: 120, damping: 18 };

// Nombre qui défile jusqu'à sa valeur
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('fr-FR'), duree = 1.2 }) {
  const ref = useRef(null);
  const prev = useRef(0);
  useEffect(() => {
    const ctrl = animate(prev.current, value, {
      duration: duree,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = format(v);
      },
    });
    prev.current = value;
    return () => ctrl.stop();
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref}>{format(0)}</span>;
}

export function Sparkline({ data, color = 'var(--accent)' }) {
  const id = useId();
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => [(i / Math.max(data.length - 1, 1)) * 100, 36 - (v / max) * 30 - 3]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return (
    <div className="relative flex min-h-20 flex-1">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" style={{ stopColor: color }} stopOpacity="0.3" />
            <stop offset="1" style={{ stopColor: color }} stopOpacity="0" />
          </linearGradient>
        </defs>
        <motion.path
          d={`${d} L100,40 L0,40 Z`}
          fill={`url(#${id})`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8, duration: 0.6 }}
        />
        <motion.path
          d={d}
          fill="none"
          style={{ stroke: color }}
          strokeWidth="1.8"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.4, ease: 'easeInOut', delay: 0.2 }}
        />
      </svg>
      {/* point lumineux qui pulse sur la dernière valeur */}
      <motion.span
        className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--accent) ring-4 ring-(--accent)/25"
        style={{ left: `${last[0]}%`, top: `${(last[1] / 40) * 100}%` }}
        initial={{ scale: 0 }}
        animate={{ scale: [0, 1.4, 1] }}
        transition={{ delay: 1.5, duration: 0.5 }}
      />
    </div>
  );
}

export function MiniBars({ data }) {
  const max = Math.max(...data, 1);
  return (
    <div className="flex min-h-20 flex-1 items-end gap-1">
      {data.map((v, i) => (
        <motion.div
          key={i}
          title={String(v)}
          className={`flex-1 rounded-sm ${i === data.length - 1 ? 'bg-(--accent-deep)' : 'bg-stone-400/50'}`}
          initial={{ height: '0%' }}
          animate={{ height: `${Math.max((v / max) * 100, 6)}%` }}
          transition={{ ...ressort, delay: 0.3 + i * 0.07 }}
        />
      ))}
    </div>
  );
}

export function Gauge({ value }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <svg viewBox="0 0 80 46" className="mx-auto max-h-44 min-h-20 w-full flex-1">
      <path d="M10,40 A30,30 0 0 1 70,40" fill="none" stroke="rgba(120,100,85,.2)" strokeWidth="7" strokeLinecap="round" />
      <motion.path
        d="M10,40 A30,30 0 0 1 70,40"
        fill="none"
        style={{ stroke: 'var(--accent)' }}
        strokeWidth="7"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: v }}
        transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1], delay: 0.4 }}
      />
    </svg>
  );
}

export function Segments({ value, total = 28 }) {
  const on = Math.round(value * total);
  return (
    <div className="flex min-h-20 flex-1 items-center gap-[3px]">
      {Array.from({ length: total }, (_, i) => (
        <motion.div
          key={i}
          className={`h-8 flex-1 rounded-[2px] ${i < on ? 'bg-(--accent)' : 'bg-stone-400/35'}`}
          initial={{ scaleY: 0.2, opacity: 0 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={{ delay: 0.4 + i * 0.03, duration: 0.3 }}
        />
      ))}
    </div>
  );
}

// Grand histogramme animé : les barres poussent l'une après l'autre,
// une bulle suit la souris, et la vue change avec une transition.
export function RevenueBars({ data, labels, vue, format }) {
  const max = Math.max(...data.map((d) => d.v), 1);
  const moy = data.reduce((s, d) => s + d.v, 0) / data.length;
  const [survol, setSurvol] = useState(null);
  const ref = useRef(null);
  const visible = useInView(ref, { once: true, amount: 0.2 });
  const pas = Math.min(0.025, 0.9 / data.length);

  return (
    <div ref={ref} className="flex flex-1 flex-col">
      <div className="relative h-64 lg:h-auto lg:min-h-64 lg:flex-1" onMouseLeave={() => setSurvol(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((g) => (
          <div key={g} className="absolute inset-x-0 border-t border-dashed border-stone-500/20" style={{ bottom: `${g * 100}%` }} />
        ))}

        {/* ligne de moyenne qui glisse en place */}
        <motion.div
          className="absolute inset-x-0 z-10 border-t-2 border-dashed border-(--accent)/60"
          initial={{ bottom: '0%', opacity: 0 }}
          animate={visible ? { bottom: `${(moy / max) * 100}%`, opacity: 1 } : {}}
          transition={{ ...ressort, delay: 0.9 }}
        >
          <span className="absolute -top-5 right-0 rounded-full bg-white/90 px-2 text-[11px] font-medium text-(--accent-text) shadow-sm">
            moyenne {format(moy)}
          </span>
        </motion.div>

        <AnimatePresence mode="wait">
          <motion.div
            key={vue}
            className="absolute inset-0 flex items-end gap-[3px]"
            exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
          >
            {data.map((d, i) => {
              const h = Math.max((d.v / max) * 100, d.v ? 3 : 1);
              const actif = survol === i;
              const dernier = i === data.length - 1;
              return (
                <div
                  key={i}
                  className="relative flex h-full flex-1 cursor-pointer items-end"
                  onMouseEnter={() => setSurvol(i)}
                  onFocus={() => setSurvol(i)}
                  tabIndex={0}
                  aria-label={d.t}
                >
                  <motion.div
                    className={`w-full rounded-t-[3px] ${
                      actif || dernier ? 'bg-(--accent)' : survol !== null ? 'bg-stone-400/30' : 'bg-stone-500/45'
                    } transition-colors`}
                    initial={{ height: '0%' }}
                    animate={visible ? { height: `${h}%` } : {}}
                    transition={{ ...ressort, delay: i * pas }}
                  />
                  <AnimatePresence>
                    {actif && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.15 }}
                        className={`pointer-events-none absolute z-20 rounded-xl ${i < 3 ? 'left-0' : i > data.length - 4 ? 'right-0' : 'left-1/2 -translate-x-1/2'} bg-stone-900 px-3 py-2 text-xs whitespace-nowrap text-white shadow-xl`}
                        style={{ bottom: `calc(${h}% + 10px)` }}
                      >
                        <p className="text-white/60">{d.label}</p>
                        <p className="text-sm font-semibold">{format(d.v)}</p>
                        <p className="text-white/60">{d.n} facture{d.n > 1 ? 's' : ''}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-stone-500">
        {labels.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
    </div>
  );
}
