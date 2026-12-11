import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ImagePlus, RotateCcw, Trash2, Wand2, Loader2 } from 'lucide-react';
import { api } from '../api';
import { lireLogo, extrairePalette, themeDepuisPalette, THEME_DEFAUT, encre } from '../theme';

const Champ = ({ label, ...p }) => (
  <div>
    <label className="label">{label}</label>
    <input className="input" {...p} />
  </div>
);

function Pastille({ couleur, actif, onClick, titre }) {
  return (
    <button
      type="button"
      title={`${titre} ${couleur}`}
      onClick={onClick}
      className={`h-11 w-11 rounded-full border-2 transition ${actif ? 'scale-110 border-stone-900' : 'border-stone-200 hover:scale-105'}`}
      style={{ background: couleur }}
    />
  );
}

export default function Parametres({ parametres, setParametres, compte }) {
  const { entreprise, logo, palette = [], theme } = parametres;
  const fichier = useRef(null);
  const [etat, setEtat] = useState('');
  const [glisse, setGlisse] = useState(false);

  const setE = (k) => (e) => setParametres({ ...parametres, entreprise: { ...entreprise, [k]: e.target.value } });
  const setT = (k, v) => setParametres({ ...parametres, theme: { ...theme, [k]: v } });

  const importer = async (file) => {
    if (!file || !file.type.startsWith('image/')) {
      setEtat('Choisis une image (PNG, JPG, SVG ou WebP).');
      return;
    }
    setEtat('analyse');
    try {
      const data = await lireLogo(file);
      const pal = await extrairePalette(data);
      setParametres({ ...parametres, logo: data, palette: pal, theme: themeDepuisPalette(pal) });
      setEtat(pal.length ? '' : "Aucune couleur nette trouvée dans ce logo : choisis-les à la main ci-dessous.");
    } catch {
      setEtat("Impossible de lire cette image.");
    }
  };

  return (
    <section className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-12">
        <h1 className="text-3xl font-semibold tracking-tight">Paramètres</h1>
        <p className="text-sm text-stone-500">
          Ajoute le logo de l'entreprise : l'application et les factures prennent automatiquement ses couleurs.
        </p>
      </div>

      {/* Logo + couleurs */}
      <div className="glass-soft space-y-5 rounded-2xl p-5 lg:col-span-7">
        <h3 className="font-semibold text-(--accent-text)">Logo et couleurs</h3>

        <div
          onDragOver={(e) => { e.preventDefault(); setGlisse(true); }}
          onDragLeave={() => setGlisse(false)}
          onDrop={(e) => { e.preventDefault(); setGlisse(false); importer(e.dataTransfer.files[0]); }}
          className={`flex flex-col items-center gap-4 rounded-2xl border-2 border-dashed p-6 text-center transition sm:flex-row sm:text-left ${
            glisse ? 'border-(--accent) bg-white/70' : 'border-stone-300'
          }`}
        >
          <div className="grid h-28 w-28 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-2 shadow-inner">
            {logo ? (
              <img src={logo} alt="Logo de l'entreprise" className="max-h-full max-w-full object-contain" />
            ) : (
              <ImagePlus size={32} className="text-stone-400" />
            )}
          </div>
          <div className="flex-1 space-y-3">
            <p className="text-sm text-stone-600">Glisse le logo ici, ou</p>
            <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
              <button type="button" onClick={() => fichier.current.click()} className="btn btn-primary">
                {etat === 'analyse' ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
                {logo ? 'Changer le logo' : 'Choisir un logo'}
              </button>
              {logo && (
                <button
                  type="button"
                  onClick={() => setParametres({ ...parametres, logo: null, palette: [] })}
                  className="btn btn-ghost"
                >
                  <Trash2 size={16} /> Retirer
                </button>
              )}
            </div>
            <input
              ref={fichier}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => { importer(e.target.files[0]); e.target.value = ''; }}
            />
            {etat && etat !== 'analyse' && <p className="text-xs text-amber-700">{etat}</p>}
          </div>
        </div>

        {palette.length > 0 && (
          <div>
            <p className="label flex items-center gap-1.5"><Wand2 size={12} /> Couleurs trouvées dans le logo</p>
            <p className="mb-3 text-xs text-stone-500">Clic : couleur principale · Maj + clic : couleur secondaire</p>
            <div className="flex flex-wrap gap-3">
              {palette.map((c) => (
                <Pastille
                  key={c}
                  couleur={c}
                  titre="Couleur"
                  actif={c === theme.primary || c === theme.secondary}
                  onClick={(e) => setT(e.shiftKey ? 'secondary' : 'primary', c)}
                />
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {[['primary', 'Couleur principale'], ['secondary', 'Couleur secondaire']].map(([k, label]) => (
            <div key={k}>
              <label className="label">{label}</label>
              <div className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white/70 p-2">
                <input
                  type="color"
                  value={theme[k]}
                  onChange={(e) => setT(k, e.target.value)}
                  className="h-10 w-14 cursor-pointer rounded-lg border-0 bg-transparent"
                />
                <span className="font-mono text-sm uppercase">{theme[k]}</span>
              </div>
            </div>
          ))}
        </div>

        <button type="button" onClick={() => setParametres({ ...parametres, theme: THEME_DEFAUT })} className="btn btn-ghost">
          <RotateCcw size={16} /> Couleurs par défaut
        </button>
      </div>

      {/* Aperçu + coordonnées */}
      <div className="space-y-6 lg:col-span-5">
        <div className="glass-soft rounded-2xl p-5">
          <h3 className="mb-4 font-semibold text-(--accent-text)">Aperçu</h3>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-(--accent) px-4 py-1.5 text-sm text-(--accent-ink)">Onglet actif</span>
              <span className="grid h-8 w-8 place-items-center rounded-full bg-(--accent-2) text-xs font-bold text-(--accent-2-ink)">
                {entreprise.nom.trim().slice(0, 2).toUpperCase() || 'VA'}
              </span>
            </div>
            <motion.div whileHover={{ y: -5 }} className="glass-card rounded-2xl p-4">
              <p className="text-sm text-stone-600">Factures du mois</p>
              <div className="my-3 flex h-10 items-end gap-1">
                {[40, 65, 50, 80, 55, 90, 100].map((h, i) => (
                  <div key={i} className={`flex-1 rounded-sm ${i === 6 ? 'bg-(--accent-deep)' : 'bg-(--accent)'}`} style={{ height: `${h}%`, opacity: i === 6 ? 1 : 0.55 }} />
                ))}
              </div>
              <p className="text-xl font-bold text-stone-900">42</p>
            </motion.div>
            <p className="rounded-xl bg-white p-3 text-sm font-bold" style={{ color: 'var(--accent-text)' }}>
              FACTURE F-2026-0042
            </p>
            <p className="text-xs text-stone-500">
              Texte sur la couleur principale : {encre(theme.primary) === '#ffffff' ? 'blanc' : 'foncé'} (choisi automatiquement pour rester lisible).
            </p>
          </div>
        </div>

        <div className="glass-soft space-y-3 rounded-2xl p-5">
          <h3 className="font-semibold text-(--accent-text)">Coordonnées sur les factures</h3>
          <Champ label="Nom de l'entreprise" value={entreprise.nom} onChange={setE('nom')} />
          <Champ label="Adresse" value={entreprise.adresse} onChange={setE('adresse')} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ label="Téléphone" value={entreprise.tel} onChange={setE('tel')} />
            <Champ label="Email" type="email" value={entreprise.email || ''} onChange={setE('email')} />
          </div>
          <Champ label="Ville (« Fait à … » sur les actes)" value={entreprise.ville || ''} onChange={setE('ville')} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ label="SIRET" value={entreprise.siret} onChange={setE('siret')} />
            <Champ label="N° TVA" value={entreprise.tva} onChange={setE('tva')} />
          </div>
        </div>
      </div>
      {compte && <Securite email={compte.email} />}
    </section>
  );
}

function Securite({ email }) {
  const [ancien, setAncien] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [nouveau2, setNouveau2] = useState('');
  const [msg, setMsg] = useState(null);
  const envoyer = async (e) => {
    e.preventDefault();
    if (nouveau !== nouveau2) return setMsg({ ok: false, t: 'Les deux mots de passe ne sont pas identiques.' });
    try {
      await api.changerMotDePasse(ancien, nouveau);
      setAncien(''); setNouveau(''); setNouveau2('');
      setMsg({ ok: true, t: 'Mot de passe modifié. Vos autres appareils ont été déconnectés.' });
    } catch (err) {
      setMsg({ ok: false, t: err.message });
    }
  };
  return (
    <form onSubmit={envoyer} className="glass-soft space-y-3 rounded-2xl p-5 lg:col-span-12">
      <h3 className="font-semibold text-(--accent-text)">Sécurité du compte</h3>
      <p className="text-sm text-stone-500">Connecté avec <b>{email}</b></p>
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <div className="grid gap-3 sm:grid-cols-3">
        <Champ label="Mot de passe actuel" type="password" autoComplete="current-password" required value={ancien} onChange={(e) => setAncien(e.target.value)} />
        <Champ label="Nouveau (10 caractères min.)" type="password" autoComplete="new-password" minLength={10} required value={nouveau} onChange={(e) => setNouveau(e.target.value)} />
        <Champ label="Confirmez le nouveau" type="password" autoComplete="new-password" required value={nouveau2} onChange={(e) => setNouveau2(e.target.value)} />
      </div>
      {msg && <p className={`rounded-xl p-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.t}</p>}
      <button className="btn btn-primary">Changer le mot de passe</button>
    </form>
  );
}
