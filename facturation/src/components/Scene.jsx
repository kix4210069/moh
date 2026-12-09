// Fond glacé : taches de lumière floues et reflets, derrière le verre.
export default function Scene() {
  return (
    <>
      <svg className="scene" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <circle cx="1350" cy="150" r="260" fill="#dbe8f2" />
        <circle cx="200" cy="850" r="300" fill="#e3ecf3" />
        <circle cx="800" cy="520" r="220" fill="#ffffff" />
        <rect x="-100" y="300" width="1900" height="90" fill="#ffffff" opacity="0.8" transform="rotate(-18 800 345)" />
        <rect x="-100" y="620" width="1900" height="40" fill="#ffffff" opacity="0.7" transform="rotate(-18 800 640)" />
      </svg>
      <div className="tint" />
    </>
  );
}
