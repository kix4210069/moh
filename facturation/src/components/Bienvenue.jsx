import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ImagePlus, Loader2, Sparkles, Triangle } from 'lucide-react';
import { lireLogo, extrairePalette, themeDepuisPalette, appliquerTheme, THEME_DEFAUT } from '../theme';

// Premier passage d'un client : il nomme son entreprise et dépose son logo, l'espace prend ses couleurs.
export default function Bienvenue({ onCreer }) {
  const [nom, setNom] = useState('');
  const [logo, setLogo] = useState(null);
  const [palette, setPalette] = useState([]);
  const [theme, setTheme] = useState(THEME_DEFAUT);
  const [etat, setEtat] = useState('');
  const [glisse, setGlisse] = useState(false);

  useEffect(() => { appliquerTheme(theme); }, [theme]);

  const importer = async (file) => {
    if (!file || !file.type.startsWith('image/')) return setEtat('Choisissez une image (PNG, JPG, SVG ou WebP).');
    setEtat('analyse');
    try {
      const data = await lireLogo(file);
      const pal = await extrairePalette(data);
      setLogo(data);
      setPalette(pal);
      setTheme(pal.length ? themeDepuisPalette(pal) : THEME_DEFAUT);
      setEtat(pal.length ? '' : 'Pas de couleur nette dans ce logo : vous pourrez les choisir dans Paramètres.');
    } catch {
      setEtat("Impossible de lire cette image.");
    }
  };

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel w-full max-w-lg rounded-3xl p-8"
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center overflow-hidden rounded-2xl bg-(--accent) text-(--accent-ink)">
            {logo ? <img src={logo} alt="" className="h-full w-full bg-white object-contain p-1" /> : <Triangle size={20} />}
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Bienvenue dans votre espace</h1>
            <p className="text-sm text-stone-500">Votre logo, vos couleurs, vos dossiers : rien que pour vous.</p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (nom.trim()) onCreer({ nom: nom.trim(), logo, palette, theme });
          }}
          className="space-y-5"
        >
          <div>
            <label className="label">Nom de votre entreprise</label>
            <input className="input" required autoFocus value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. : Vitrage Express Lyon" />
          </div>

          <label
            onDragOver={(e) => { e.preventDefault(); setGlisse(true); }}
            onDragLeave={() => setGlisse(false)}
            onDrop={(e) => { e.preventDefault(); setGlisse(false); importer(e.dataTransfer.files[0]); }}
            className={`flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed bg-white/70 p-4 transition ${glisse ? 'border-(--accent)' : 'border-stone-300 hover:border-(--accent)'}`}
          >
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => importer(e.target.files[0])} />
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-white">
              {etat === 'analyse' ? <Loader2 className="animate-spin text-stone-400" /> : logo ? <img src={logo} alt="Votre logo" className="max-h-14 max-w-14 object-contain" /> : <ImagePlus className="text-stone-400" />}
            </div>
            <div className="text-sm">
              <p className="font-semibold">{logo ? 'Changer le logo' : 'Ajoutez votre logo'}</p>
              <p className="text-stone-500">L'application prend automatiquement les couleurs de votre entreprise.</p>
            </div>
          </label>

          {palette.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-stone-500">
              <Sparkles size={14} className="text-(--accent-text)" /> Couleurs trouvées :
              {palette.slice(0, 6).map((c) => <span key={c} className="h-6 w-6 rounded-full border border-white shadow" style={{ background: c }} />)}
            </div>
          )}
          {etat && etat !== 'analyse' && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{etat}</p>}

          <button className="btn btn-primary w-full justify-center py-3" disabled={!nom.trim() || etat === 'analyse'}>
            Créer mon espace
          </button>
          <p className="text-center text-xs text-stone-400">Vos données sont privées et liées à votre compte Claude.</p>
        </form>
      </motion.div>
    </div>
  );
}
