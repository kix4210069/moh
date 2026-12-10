// Petits graphiques SVG / HTML, sans bibliothèque.

export function Sparkline({ data, color = 'var(--accent)' }) {
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => [(i / Math.max(data.length - 1, 1)) * 100, 36 - (v / max) * 30 - 3]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="min-h-20 w-full flex-1">
      <defs>
        <linearGradient id="spk" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style={{ stopColor: color }} stopOpacity="0.3" />
          <stop offset="1" style={{ stopColor: color }} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L100,40 L0,40 Z`} fill="url(#spk)" />
      <path d={d} fill="none" style={{ stroke: color }} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function MiniBars({ data }) {
  const max = Math.max(...data, 1);
  return (
    <div className="flex min-h-20 flex-1 items-end gap-1">
      {data.map((v, i) => (
        <div
          key={i}
          title={String(v)}
          className={`flex-1 rounded-sm ${i === data.length - 1 ? 'bg-(--accent-deep)' : 'bg-stone-400/50'}`}
          style={{ height: `${Math.max((v / max) * 100, 6)}%` }}
        />
      ))}
    </div>
  );
}

export function Gauge({ value }) {
  const v = Math.max(0, Math.min(1, value));
  const r = 30;
  const arc = Math.PI * r;
  return (
    <svg viewBox="0 0 80 46" className="mx-auto max-h-44 min-h-20 w-full flex-1">
      <path d="M10,40 A30,30 0 0 1 70,40" fill="none" stroke="rgba(120,100,85,.25)" strokeWidth="7" strokeLinecap="round" />
      <path
        d="M10,40 A30,30 0 0 1 70,40"
        fill="none"
        style={{ stroke: 'var(--accent)' }}
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={`${arc * v} ${arc}`}
      />
    </svg>
  );
}

export function Segments({ value, total = 28 }) {
  const on = Math.round(value * total);
  return (
    <div className="flex min-h-20 flex-1 items-center gap-[3px]">
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className={`h-8 flex-1 rounded-[2px] ${i < on ? 'bg-(--accent)' : 'bg-stone-400/35'}`} />
      ))}
    </div>
  );
}

// Grand histogramme fin (une barre par semaine)
export function RevenueBars({ data, labels }) {
  const max = Math.max(...data.map((d) => d.v), 1);
  return (
    <div className="flex flex-1 flex-col">
      <div className="relative h-64 lg:h-auto lg:min-h-64 lg:flex-1">
        {[0, 0.25, 0.5, 0.75, 1].map((g) => (
          <div key={g} className="absolute inset-x-0 border-t border-dashed border-stone-500/20" style={{ bottom: `${g * 100}%` }} />
        ))}
        <div className="absolute inset-0 flex items-end gap-[3px]">
          {data.map((d, i) => (
            <div
              key={i}
              title={d.t}
              className={`flex-1 rounded-t-[2px] transition-colors hover:bg-(--accent) ${
                i === data.length - 1 ? 'bg-(--accent-deep)' : 'bg-stone-500/45'
              }`}
              style={{ height: `${Math.max((d.v / max) * 100, d.v ? 3 : 1)}%` }}
            />
          ))}
        </div>
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-stone-500">
        {labels.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
    </div>
  );
}
