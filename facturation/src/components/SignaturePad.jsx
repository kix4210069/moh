import { useEffect, useRef, useState } from 'react';
import { Eraser } from 'lucide-react';

// Zone où l'on signe au doigt ou à la souris. Renvoie une image PNG (data URL), ou null si vide.
export default function SignaturePad({ onChange, label = 'Signez ici' }) {
  const ref = useRef(null);
  const trace = useRef(false);
  const [vide, setVide] = useState(true);

  useEffect(() => {
    const c = ref.current;
    const r = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * r;
    c.height = c.offsetHeight * r;
    const ctx = c.getContext('2d');
    ctx.scale(r, r);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1c2a4a';
  }, []);

  const pos = (e) => {
    const b = ref.current.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  const down = (e) => {
    e.preventDefault();
    ref.current.setPointerCapture(e.pointerId);
    trace.current = true;
    const ctx = ref.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(...pos(e));
    ctx.lineTo(...pos(e).map((v) => v + 0.1));
    ctx.stroke();
  };
  const move = (e) => {
    if (!trace.current) return;
    const ctx = ref.current.getContext('2d');
    ctx.lineTo(...pos(e));
    ctx.stroke();
  };
  const up = () => {
    if (!trace.current) return;
    trace.current = false;
    setVide(false);
    onChange(ref.current.toDataURL('image/png'));
  };
  const effacer = () => {
    const c = ref.current;
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
    setVide(true);
    onChange(null);
  };

  return (
    <div className="relative">
      <canvas
        ref={ref}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className="h-32 w-full cursor-crosshair touch-none rounded-xl border-2 border-dashed border-stone-300 bg-white"
      />
      {vide && <span className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-stone-400">{label}</span>}
      {!vide && (
        <button type="button" onClick={effacer} className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-stone-900/5 px-2 py-1 text-xs text-stone-600 hover:bg-stone-900/10">
          <Eraser size={12} /> Effacer
        </button>
      )}
    </div>
  );
}
