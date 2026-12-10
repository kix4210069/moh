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

// Courbe lissée (Catmull-Rom → Bézier), sans descendre sous l'axe
function lisse(pts, bas = 100) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const lim = (v) => Math.min(bas, Math.max(0, v));
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, lim(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, lim(p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0]},${p2[1].toFixed(2)}`;
  }
  return d;
}

// Graphique en courbe : chiffre d'affaires (et encaissé) par mois
export function LineChart({ data, format, formatCourt }) {
  const ref = useRef(null);
  const visible = useInView(ref, { once: true, amount: 0.3 });
  const [survol, setSurvol] = useState(null);
  const id = useId();
  const max = Math.max(...data.map((d) => Math.max(d.v, d.v2 || 0)), 1) * 1.15;
  const n = data.length;
  const x = (i) => (n === 1 ? 50 : 3 + (i / (n - 1)) * 94);
  const y = (v) => 100 - (v / max) * 100;
  const pts = data.map((d, i) => [x(i), y(d.v)]);
  const pts2 = data.map((d, i) => [x(i), y(d.v2 || 0)]);
  const [taille, setTaille] = useState({ w: 0, h: 0 });
  const zone = useRef(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setTaille({ w: e.contentRect.width, h: e.contentRect.height }));
    if (zone.current) ro.observe(zone.current);
    return () => ro.disconnect();
  }, []);
  const { w: W, h: Hh } = taille;
  const px = (p) => [(p[0] / 100) * W, (p[1] / 100) * Hh];
  const ligne = lisse(pts.map(px), Hh);
  const ligne2 = lisse(pts2.map(px), Hh);
  const best = data.reduce((b, d, i) => (d.v > data[b].v ? i : b), 0);

  return (
    <div ref={ref} className="flex flex-1 flex-col">
      <div ref={zone} className="relative h-72 lg:h-auto lg:min-h-64 lg:flex-1" onMouseLeave={() => setSurvol(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((g) => (
          <div key={g} className="absolute inset-x-0 border-t border-dashed border-stone-500/15" style={{ top: `${g * 100}%` }}>
            <span className="absolute -top-2 left-0 bg-white/70 pr-1 text-[10px] text-stone-400">{formatCourt(max * (1 - g))}</span>
          </div>
        ))}

        {W > 0 && (
          <svg width={W} height={Hh} className="absolute inset-0 overflow-visible">
            <defs>
              <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" style={{ stopColor: 'var(--accent)' }} stopOpacity="0.28" />
                <stop offset="1" style={{ stopColor: 'var(--accent)' }} stopOpacity="0" />
              </linearGradient>
              {/* rideau qui découvre les courbes de gauche à droite */}
              <clipPath id={`${id}-clip`}>
                <motion.rect
                  x="-10"
                  y="-20"
                  height={Hh + 40}
                  initial={{ width: 0 }}
                  animate={visible ? { width: W + 20 } : {}}
                  transition={{ duration: 1.8, ease: 'easeInOut', delay: 0.2 }}
                />
              </clipPath>
            </defs>
            <g clipPath={`url(#${id}-clip)`}>
              <path d={`${ligne} L${px(pts[n - 1])[0]},${Hh} L${px(pts[0])[0]},${Hh} Z`} fill={`url(#${id})`} />
              <path d={ligne2} fill="none" style={{ stroke: 'var(--accent-2)' }} strokeWidth="2" strokeDasharray="6 5" opacity="0.9" />
              <path d={ligne} fill="none" style={{ stroke: 'var(--accent)' }} strokeWidth="3" strokeLinecap="round" />
            </g>
          </svg>
        )}

        {/* ligne verticale de survol */}
        {survol !== null && (
          <div className="pointer-events-none absolute inset-y-0 w-px bg-stone-400/50" style={{ left: `${x(survol)}%` }} />
        )}

        {/* points + montants */}
        {data.map((d, i) => (
          <div key={i} className="pointer-events-none absolute" style={{ left: `${x(i)}%`, top: `${y(d.v)}%` }}>
            <motion.span
              className={`absolute block -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-(--accent) shadow ${
                survol === i || i === best ? 'h-4 w-4' : 'h-2.5 w-2.5'
              }`}
              initial={{ scale: 0 }}
              animate={visible ? { scale: 1 } : {}}
              transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 0.2 + (i / n) * 1.8 }}
            />
            <motion.span
              className={`absolute -translate-x-1/2 text-[11px] font-semibold whitespace-nowrap ${
                i === best ? 'text-(--accent-text)' : 'text-stone-600'
              } ${survol !== null && survol !== i ? 'opacity-30' : ''} hidden sm:block`}
              style={{ bottom: 10 }}
              initial={{ opacity: 0, y: 6 }}
              animate={visible ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.4 + (i / n) * 1.8 }}
            >
              {i === best && '★ '}
              {formatCourt(d.v)}
            </motion.span>
          </div>
        ))}

        {/* zones de survol (une par mois) */}
        <div className="absolute inset-0 flex">
          {data.map((d, i) => (
            <div
              key={i}
              className="h-full flex-1 cursor-pointer"
              tabIndex={0}
              aria-label={`${d.label} : ${format(d.v)}`}
              onMouseEnter={() => setSurvol(i)}
              onFocus={() => setSurvol(i)}
            />
          ))}
        </div>

        <AnimatePresence>
          {survol !== null && (
            <motion.div
              key="bulle"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1, left: `${x(survol)}%`, top: `${y(data[survol].v)}%` }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              className={`pointer-events-none absolute z-20 rounded-xl ${y(data[survol].v) > 55 ? '-mt-4 -translate-y-full' : 'mt-4'} bg-stone-900 px-3 py-2 text-xs whitespace-nowrap text-white shadow-xl ${
                survol < 2 ? '' : survol > n - 3 ? '-translate-x-full' : '-translate-x-1/2'
              }`}
            >
              <p className="font-medium text-white/70">{data[survol].label}</p>
              <p className="flex items-center gap-2 text-sm font-semibold">
                <span className="h-2 w-2 rounded-full bg-(--accent)" /> {format(data[survol].v)}
              </p>
              <p className="flex items-center gap-2 text-white/80">
                <span className="h-2 w-2 rounded-full bg-(--accent-2)" /> {format(data[survol].v2 || 0)} encaissés
              </p>
              <p className="text-white/50">{data[survol].n} factures</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* mois */}
      <div className="relative mt-3 h-4 text-[11px] text-stone-500">
        {data.map((d, i) => (
          <span
            key={i}
            className={`absolute -translate-x-1/2 ${survol === i ? 'font-semibold text-stone-900' : ''} ${i % 2 ? 'hidden sm:inline' : ''}`}
            style={{ left: `${x(i)}%` }}
          >
            {d.court}
          </span>
        ))}
      </div>
    </div>
  );
}
