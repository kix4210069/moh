// Thème de marque : couleurs extraites du logo, appliquées en variables CSS.

export const THEME_DEFAUT = { primary: '#2f7d5b', secondary: '#d97706' };

const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

export function luminance(h) {
  const [r, g, b] = rgb(h).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Texte lisible (blanc ou presque noir) sur une couleur
export const encre = (h) => (luminance(h) > 0.45 ? '#1c1917' : '#ffffff');

// Assombrit ou éclaircit une couleur (f < 0 : plus sombre)
export function nuance(h, f) {
  const [r, g, b] = rgb(h);
  const t = f < 0 ? 0 : 255;
  const p = Math.abs(f);
  return hex(r + (t - r) * p, g + (t - g) * p, b + (t - b) * p);
}

function chargerImage(src) {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = ko;
    img.src = src;
  });
}

// Lit un fichier image, le réduit (256 px max) et renvoie un data URL PNG
export async function lireLogo(file) {
  const url = await new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = ko;
    r.readAsDataURL(file);
  });
  const img = await chargerImage(url);
  const w = img.naturalWidth || 256, h = img.naturalHeight || 256;
  const k = Math.min(1, 256 / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

// Renvoie jusqu'à 6 couleurs dominantes du logo, les plus « marquantes » d'abord
export async function extrairePalette(src) {
  const img = await chargerImage(src);
  const N = 72;
  const c = document.createElement('canvas');
  c.width = N; c.height = N;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, N, N);
  const px = ctx.getImageData(0, 0, N, N).data;

  const seaux = new Map();
  let neutres = [];
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]];
    if (a < 128) continue;
    const [hu, s, l] = hsl(r, g, b);
    if (l > 0.93 || l < 0.06) continue; // fond blanc / noir pur
    if (s < 0.18) { neutres.push([r, g, b]); continue; }
    const cle = `${Math.round(hu / 15)}-${Math.round(l * 4)}`;
    const e = seaux.get(cle) || { n: 0, r: 0, g: 0, b: 0, s: 0 };
    e.n++; e.r += r; e.g += g; e.b += b; e.s += s;
    seaux.set(cle, e);
  }

  let couleurs = [...seaux.values()]
    .map((e) => ({ c: hex(e.r / e.n, e.g / e.n, e.b / e.n), score: e.n * (0.5 + e.s / e.n) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.c);

  // Retire les teintes trop proches
  const distinctes = [];
  for (const col of couleurs) {
    const [r, g, b] = rgb(col);
    if (distinctes.every((d) => { const [R, G, B] = rgb(d); return Math.hypot(r - R, g - G, b - B) > 60; })) distinctes.push(col);
    if (distinctes.length === 6) break;
  }

  // Logo en noir et blanc / gris : on prend le gris dominant
  if (!distinctes.length && neutres.length) {
    const m = neutres.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]).map((v) => v / neutres.length);
    distinctes.push(hex(...m));
  }
  return distinctes;
}

// Choisit principale + secondaire à partir de la palette
export function themeDepuisPalette(pal) {
  if (!pal.length) return THEME_DEFAUT;
  const primary = pal[0];
  const secondary = pal[1] || nuance(primary, luminance(primary) > 0.3 ? -0.35 : 0.35);
  return { primary, secondary };
}

export function appliquerTheme({ primary, secondary }) {
  const s = document.documentElement.style;
  s.setProperty('--accent', primary);
  s.setProperty('--accent-ink', encre(primary));
  s.setProperty('--accent-soft', nuance(primary, 0.55));
  s.setProperty('--accent-deep', nuance(primary, -0.25));
  // Version assez foncée pour être lue sur du blanc (factures)
  let lisible = primary;
  for (let i = 0; i < 8 && luminance(lisible) > 0.2; i++) lisible = nuance(lisible, -0.15);
  s.setProperty('--accent-text', lisible);
  s.setProperty('--accent-2', secondary);
  s.setProperty('--accent-2-ink', encre(secondary));
}
