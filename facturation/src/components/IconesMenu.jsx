import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

// Icônes animées du menu : elles s'animent au survol et quand l'onglet devient actif.
const trait = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const ressort = { type: 'spring', stiffness: 320, damping: 14 };

function Svg({ etat, children, taille = 18 }) {
  return (
    <motion.svg viewBox="0 0 24 24" width={taille} height={taille} initial="repos" animate={etat} style={{ overflow: 'visible' }} aria-hidden="true">
      {children}
    </motion.svg>
  );
}

// Tableau de bord : les quatre tuiles rebondissent l'une après l'autre
function Tableau({ etat }) {
  const tuiles = [[3, 3, 7, 9], [14, 3, 7, 5], [14, 12, 7, 9], [3, 16, 7, 5]];
  return (
    <Svg etat={etat}>
      {tuiles.map(([x, y, w, h], i) => (
        <motion.rect key={i} x={x} y={y} width={w} height={h} rx={1.5} {...trait}
          style={{ originX: 0.5, originY: 0.5 }}
          variants={{ repos: { scale: 1 }, actif: { scale: [1, 0.6, 1.12, 1], transition: { delay: i * 0.08, duration: 0.5 } } }} />
      ))}
    </Svg>
  );
}

// Dossiers : le rabat s'ouvre et une feuille sort
function Dossier({ etat }) {
  return (
    <Svg etat={etat}>
      <motion.path d="M7 9V5h10v4" {...trait} variants={{ repos: { y: 3, opacity: 0 }, actif: { y: [3, -2, 0], opacity: 1, transition: { duration: 0.45, delay: 0.1 } } }} />
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" {...trait} />
      <motion.path d="M3 11h18l-1.5 7.5a2 2 0 0 1-2 1.5H5a2 2 0 0 1-2-2z" {...trait} fill="var(--icone-fond, transparent)"
        style={{ originX: 0.5, originY: 1 }}
        variants={{ repos: { skewX: 0, scaleY: 1 }, actif: { skewX: [-0, -14, -10], scaleY: [1, 0.82, 0.88], transition: ressort } }} />
    </Svg>
  );
}

// Agenda : la page du calendrier se tourne, le jour se marque
function Calendrier({ etat }) {
  return (
    <Svg etat={etat}>
      <rect x={3} y={5} width={18} height={16} rx={2} {...trait} />
      <path d="M3 10h18" {...trait} />
      <motion.path d="M8 3v4M16 3v4" {...trait} variants={{ repos: { y: 0 }, actif: { y: [0, -2, 0], transition: { duration: 0.35 } } }} />
      <motion.rect x={3} y={10} width={18} height={11} rx={2} fill="currentColor" opacity={0.18}
        style={{ originX: 0.5, originY: 0 }}
        variants={{ repos: { scaleY: 0, opacity: 0 }, actif: { scaleY: [0, 1, 0], opacity: [0, 0.25, 0], transition: { duration: 0.6 } } }} />
      <motion.circle cx={8} cy={15} r={1.6} fill="currentColor"
        variants={{ repos: { x: 0, y: 0 }, actif: { x: [0, 4, 8], y: [0, 0, 2], transition: { duration: 0.5, delay: 0.25 } } }} />
    </Svg>
  );
}

// Gestion : une lettre tombe dans le bac
function Bac({ etat }) {
  return (
    <Svg etat={etat}>
      <motion.path d="M9 3h6v5H9z" {...trait} variants={{ repos: { y: -4, opacity: 0 }, actif: { y: [-6, 4, 2], opacity: [0, 1, 0], transition: { duration: 0.6 } } }} />
      <path d="M22 12h-6l-2 3h-4l-2-3H2" {...trait} />
      <motion.path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" {...trait}
        variants={{ repos: { y: 0 }, actif: { y: [0, 0, 1.5, 0], transition: { duration: 0.6, times: [0, 0.55, 0.75, 1] } } }} />
    </Svg>
  );
}

// Catalogue : les pages du livre se tournent
function Livre({ etat }) {
  return (
    <Svg etat={etat}>
      <path d="M12 7v14" {...trait} />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" {...trait} />
      {[0, 1].map((i) => (
        <motion.path key={i} d="M12 7a4 4 0 0 1 4-4h4v13h-5a3 3 0 0 0-3 2" {...trait} strokeWidth={1.4}
          style={{ originX: 0, originY: 0.5 }}
          variants={{ repos: { scaleX: 1, opacity: 0 }, actif: { scaleX: [1, -1], opacity: [0, 1, 1, 0], transition: { duration: 0.5, delay: i * 0.15 } } }} />
      ))}
    </Svg>
  );
}

// Jetons : la pièce tourne sur elle-même
function Piece({ etat }) {
  return (
    <Svg etat={etat}>
      <motion.g style={{ originX: 0.5, originY: 0.5 }}
        variants={{ repos: { scaleX: 1 }, actif: { scaleX: [1, -1, 1], transition: { duration: 0.7, ease: 'easeInOut' } } }}>
        <circle cx={12} cy={12} r={9} {...trait} />
        <circle cx={12} cy={12} r={5.5} {...trait} strokeWidth={1.4} opacity={0.6} />
        <path d="M12 9.5v5" {...trait} />
      </motion.g>
      <motion.path d="M19 3l.6 1.4L21 5l-1.4.6L19 7l-.6-1.4L17 5l1.4-.6z" fill="currentColor"
        variants={{ repos: { scale: 0, opacity: 0 }, actif: { scale: [0, 1.2, 0], opacity: [0, 1, 0], transition: { duration: 0.6, delay: 0.3 } } }} />
    </Svg>
  );
}

// Garages : les fenêtres s'allument
function Garage({ etat }) {
  return (
    <Svg etat={etat}>
      <path d="M3 21V9l9-6 9 6v12" {...trait} />
      <path d="M7 21v-8h10v8" {...trait} />
      {[14.5, 17, 19.5].map((y, i) => (
        <motion.path key={y} d={`M7 ${y}h10`} {...trait} strokeWidth={1.4}
          variants={{ repos: { opacity: 1 }, actif: { opacity: [1, 0, 1], transition: { duration: 0.4, delay: i * 0.1 } } }} />
      ))}
    </Svg>
  );
}

// Ventes : les barres montent
function Barres({ etat }) {
  return (
    <Svg etat={etat}>
      <path d="M3 3v18h18" {...trait} />
      {[[8, 13], [13, 9], [18, 5]].map(([x, y], i) => (
        <motion.path key={x} d={`M${x} 18V${y}`} {...trait} strokeWidth={2.6}
          style={{ originX: 0.5, originY: 1 }}
          variants={{ repos: { scaleY: 1 }, actif: { scaleY: [1, 0.2, 1.15, 1], transition: { duration: 0.5, delay: i * 0.08 } } }} />
      ))}
    </Svg>
  );
}

// Paramètres : l'engrenage tourne
function Engrenage({ etat }) {
  return (
    <Svg etat={etat}>
      <motion.g style={{ originX: 0.5, originY: 0.5 }} variants={{ repos: { rotate: 0 }, actif: { rotate: 120, transition: { type: 'spring', stiffness: 120, damping: 12 } } }}>
        <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" {...trait} />
        <circle cx={12} cy={12} r={3} {...trait} />
      </motion.g>
    </Svg>
  );
}

export const ICONES_MENU = {
  dashboard: Tableau,
  factures: Dossier,
  agenda: Calendrier,
  gestion: Bac,
  garages: Garage,
  ventes: Barres,
  catalogue: Livre,
  jetons: Piece,
  parametres: Engrenage,
};

// S'anime au survol et une fois quand l'onglet devient actif.
export function IconeMenu({ cle, actif, survol }) {
  const Icone = ICONES_MENU[cle];
  const [flash, setFlash] = useState(false);
  const avant = useRef(actif);
  useEffect(() => {
    if (actif && !avant.current) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 900);
      avant.current = actif;
      return () => clearTimeout(t);
    }
    avant.current = actif;
  }, [actif]);
  if (!Icone) return null;
  return <Icone etat={survol || flash ? 'actif' : 'repos'} />;
}
