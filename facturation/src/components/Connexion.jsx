import { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Loader2, Lock, Triangle } from 'lucide-react';
import { api } from '../api';

// Écran de connexion : se connecter, créer un compte, mot de passe oublié, nouveau mot de passe (lien reçu par email).
export default function Connexion({ onConnecte, jetonReset }) {
  const [ecran, setEcran] = useState(jetonReset ? 'reinitialiser' : 'connexion');
  const [email, setEmail] = useState('');
  const [mdp, setMdp] = useState('');
  const [mdp2, setMdp2] = useState('');
  const [voir, setVoir] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const [info, setInfo] = useState('');

  const aller = (e) => { setEcran(e); setErreur(''); setInfo(''); setMdp(''); setMdp2(''); };

  const envoyer = async (ev) => {
    ev.preventDefault();
    setErreur('');
    setInfo('');
    if ((ecran === 'inscription' || ecran === 'reinitialiser') && mdp !== mdp2) {
      return setErreur('Les deux mots de passe ne sont pas identiques.');
    }
    setOccupe(true);
    try {
      if (ecran === 'connexion') onConnecte(await api.connexion(email, mdp));
      else if (ecran === 'inscription') onConnecte(await api.inscription(email, mdp));
      else if (ecran === 'oubli') setInfo((await api.oubli(email)).message);
      else if (ecran === 'reinitialiser') {
        await api.reinitialiser(jetonReset, mdp);
        history.replaceState(null, '', location.pathname);
        onConnecte(await api.moi());
      }
    } catch (e) {
      setErreur(e.message || 'Connexion au serveur impossible.');
    } finally {
      setOccupe(false);
    }
  };

  const titres = {
    connexion: ['Connexion', 'Accédez à votre espace atelier.'],
    inscription: ['Créer un compte', 'Votre espace privé, à vos couleurs.'],
    oubli: ['Mot de passe oublié', 'Recevez un lien pour en choisir un nouveau.'],
    reinitialiser: ['Nouveau mot de passe', 'Choisissez votre nouveau mot de passe.'],
  };
  const nouveauMdp = ecran === 'inscription' || ecran === 'reinitialiser';

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="glass-panel w-full max-w-md rounded-3xl p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-(--accent) text-(--accent-ink)"><Triangle size={20} className="fill-current" /></div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{titres[ecran][0]}</h1>
            <p className="text-sm text-stone-500">{titres[ecran][1]}</p>
          </div>
        </div>

        {(ecran === 'connexion' || ecran === 'inscription') && (
          <div className="pill-nav mb-5">
            {[['connexion', 'Se connecter'], ['inscription', 'Créer un compte']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => aller(k)} className={`flex-1 rounded-full px-3 py-1.5 text-sm font-medium transition ${ecran === k ? 'bg-(--accent) text-(--accent-ink)' : 'text-stone-600'}`}>{l}</button>
            ))}
          </div>
        )}

        <form onSubmit={envoyer} className="space-y-4">
          {ecran !== 'reinitialiser' && (
            <div>
              <label className="label" htmlFor="email">Adresse email</label>
              <input id="email" className="input" type="email" required autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          )}
          {ecran !== 'oubli' && (
            <div>
              <label className="label" htmlFor="mdp">{nouveauMdp ? 'Mot de passe (10 caractères minimum)' : 'Mot de passe'}</label>
              <div className="relative">
                <input
                  id="mdp"
                  className="input pr-10"
                  type={voir ? 'text' : 'password'}
                  required
                  minLength={nouveauMdp ? 10 : undefined}
                  autoComplete={nouveauMdp ? 'new-password' : 'current-password'}
                  value={mdp}
                  onChange={(e) => setMdp(e.target.value)}
                />
                <button type="button" onClick={() => setVoir(!voir)} className="absolute top-1/2 right-3 -translate-y-1/2 text-stone-400 hover:text-stone-700" aria-label={voir ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
                  {voir ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}
          {nouveauMdp && (
            <div>
              <label className="label" htmlFor="mdp2">Confirmez le mot de passe</label>
              <input id="mdp2" className="input" type={voir ? 'text' : 'password'} required autoComplete="new-password" value={mdp2} onChange={(e) => setMdp2(e.target.value)} />
            </div>
          )}

          {erreur && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{erreur}</p>}
          {info && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{info}</p>}

          <button className="btn btn-primary w-full justify-center py-3" disabled={occupe}>
            {occupe ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
            {{ connexion: 'Se connecter', inscription: 'Créer mon compte', oubli: 'Envoyer le lien', reinitialiser: 'Enregistrer le mot de passe' }[ecran]}
          </button>
        </form>

        <div className="mt-4 text-center text-sm">
          {ecran === 'connexion' && <button type="button" onClick={() => aller('oubli')} className="text-(--accent-text) hover:underline">Mot de passe oublié ?</button>}
          {(ecran === 'oubli' || ecran === 'reinitialiser') && <button type="button" onClick={() => { history.replaceState(null, '', location.pathname); aller('connexion'); }} className="text-(--accent-text) hover:underline">Retour à la connexion</button>}
        </div>
      </motion.div>
    </div>
  );
}
