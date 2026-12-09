// Décor d'intérieur flou derrière le verre (lampe, plante, meuble, sol).
export default function Scene() {
  return (
    <>
    <svg className="scene" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="glow" cx="0.5" cy="0.4" r="0.5">
          <stop offset="0" stopColor="#fff1d6" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff1d6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="floor" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#5a4030" />
          <stop offset="1" stopColor="#24170f" />
        </linearGradient>
      </defs>
      {/* fenêtre lumineuse */}
      <rect x="980" y="40" width="420" height="520" rx="6" fill="#f6e4c8" opacity="0.55" />
      <rect x="1186" y="40" width="10" height="520" fill="#8a6a50" opacity="0.4" />
      {/* sol */}
      <rect x="0" y="780" width="1600" height="220" fill="url(#floor)" />
      {/* meuble bas */}
      <rect x="120" y="640" width="520" height="150" rx="10" fill="#4b3426" />
      <rect x="140" y="660" width="230" height="110" rx="6" fill="#5d4232" />
      <rect x="390" y="660" width="230" height="110" rx="6" fill="#5d4232" />
      {/* plante */}
      <rect x="230" y="560" width="70" height="80" rx="10" fill="#d9c7ad" />
      {[[-60, -150], [-20, -190], [30, -170], [70, -130], [-90, -100]].map(([dx, dy], i) => (
        <ellipse key={i} cx={265 + dx} cy={560 + dy} rx="38" ry="70" fill="#3f4a2c" opacity="0.85" transform={`rotate(${dx / 3} ${265 + dx} ${560 + dy})`} />
      ))}
      {/* lampe sur pied */}
      <circle cx="1430" cy="250" r="230" fill="url(#glow)" />
      <rect x="1426" y="300" width="8" height="490" fill="#2b1d14" />
      <path d="M1360 300 L1500 300 L1470 200 L1390 200 Z" fill="#f3dfbf" />
      <ellipse cx="1430" cy="792" rx="60" ry="10" fill="#1c120c" />
      {/* fauteuil */}
      <rect x="700" y="610" width="300" height="180" rx="40" fill="#8a6247" />
      <rect x="720" y="560" width="260" height="110" rx="40" fill="#9b7154" />
    </svg>
    <div className="tint" />
    </>
  );
}
