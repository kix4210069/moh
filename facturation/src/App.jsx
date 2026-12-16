import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { Search, Bell, Triangle, Settings, Coins, LayoutDashboard, FolderOpen, BookOpen, Menu as MenuIcon, X, Plus, Loader2, LogOut, Inbox, CalendarDays, ShieldCheck, Building2, BarChart3 } from 'lucide-react';
import Agenda from './components/Agenda';
import { IconeMenu, ICONES_MENU } from './components/IconesMenu';
import { rdvEssais, depuisDossier } from './agenda';
import Gestion from './components/Gestion';
import { gestionDemo } from './gestionDemo';
import { nonLusLocal } from './discussion';
import Scene from './components/Scene';
import Dashboard from './components/Dashboard';
import InvoiceList from './components/InvoiceList';
import InvoiceForm from './components/InvoiceForm';
import InvoicePreview from './components/InvoicePreview';
import CessionCreance from './components/CessionCreance';
import Suivi from './components/Suivi';
import Bienvenue from './components/Bienvenue';
import Connexion from './components/Connexion';
import { ouvrirEspace, chargerEspace, creerSynchro } from './espace';
import { SERVEUR, api, espaceServeur } from './api';
import Parametres from './components/Parametres';
import Jetons from './components/Jetons';
import { THEME_DEFAUT, appliquerTheme } from './theme';
import { CATALOGUE, ENTREPRISE, genererDemo } from './data';
import { genererEssais } from './essais';
import { eur, prochainNumero } from './utils';

const KEY = 'factures-bris-de-glace';
const KEY_PARAMS = 'parametres-atelier';
const KEY_JETONS = 'jetons-atelier';
const KEY_AGENDA = 'agenda-atelier';
const chargerAgenda = () => {
  try {
    const a = JSON.parse(localStorage.getItem(KEY_AGENDA) || '[]');
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
};
const ENTREPRISE_VIDE = { nom: '', adresse: '', siret: '', tva: '', tel: '', email: '', ville: '' };

function chargerJetons() {
  try {
    const j = JSON.parse(localStorage.getItem(KEY_JETONS) || 'null');
    if (j && j.soldes) return j;
  } catch {
    /* stockage indisponible */
  }
  return JETONS_VIDES();
}
const JETONS_VIDES = () => ({ soldes: { simple: 0, complet: 0 }, historique: [] });

function chargerParametres() {
  const defaut = { entreprise: ENTREPRISE, logo: null, palette: [], theme: THEME_DEFAUT };
  try {
    const p = JSON.parse(localStorage.getItem(KEY_PARAMS) || 'null');
    if (p) return { ...defaut, ...p, entreprise: { ...ENTREPRISE, ...p.entreprise }, theme: { ...THEME_DEFAUT, ...p.theme } };
  } catch {
    /* stockage indisponible */
  }
  return defaut;
}
const ANCIENNE_DEMO = ['F-2026-0001', 'F-2026-0002'];

function charger() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    // L'ancienne démo (2 factures) est remplacée par un historique complet
    if (Array.isArray(saved) && !(saved.length <= 2 && saved.every((f) => ANCIENNE_DEMO.includes(f.id)))) return saved;
  } catch {
    /* stockage indisponible */
  }
  return genererDemo();
}

const ONGLETS = [
  ['dashboard', 'Tableau de bord', LayoutDashboard],
  ['factures', 'Mes dossiers', FolderOpen],
  ['agenda', 'Agenda', CalendarDays],
  ['catalogue', 'Catalogue', BookOpen],
  ['jetons', 'Jetons', Coins],
  ['parametres', 'Paramètres', Settings],
];

function Logo({ parametres }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 font-semibold">
      {parametres.logo ? (
        <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-1 shadow-sm">
          <img src={parametres.logo} alt="" className="max-h-full max-w-full object-contain" />
        </span>
      ) : (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-(--accent) text-(--accent-ink) shadow-[0_6px_16px_-6px_var(--accent)]">
          <Triangle size={18} className="fill-current" />
        </span>
      )}
      <span className="line-clamp-2 leading-tight">{parametres.entreprise.nom || 'Mon atelier'}</span>
    </div>
  );
}

// Menu latéral (fixe sur ordinateur, tiroir sur téléphone)
function EntreeMenu({ k, i, label, Icon, actif, badge, id, onClick }) {
  const [survol, setSurvol] = useState(false);
  return (
    <motion.button
      onClick={onClick}
      onHoverStart={() => setSurvol(true)}
      onHoverEnd={() => setSurvol(false)}
      onFocus={() => setSurvol(true)}
      onBlur={() => setSurvol(false)}
      initial={{ opacity: 0, x: -14 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.05 + i * 0.05, type: 'spring', stiffness: 260, damping: 24 }}
      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${
        actif ? 'text-(--accent-ink)' : 'text-stone-600 hover:bg-white/70 hover:text-stone-900'
      }`}
    >
      {actif && (
        <motion.span
          layoutId={`menu-actif-${id}`}
          className="absolute inset-0 rounded-xl bg-(--accent) shadow-[0_8px_20px_-8px_var(--accent)]"
          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
        />
      )}
      <span className={`relative grid h-7 w-7 place-items-center rounded-lg transition-colors ${actif ? 'bg-white/20' : 'bg-white/60 text-(--accent-text) group-hover:bg-(--accent)/10'}`}>
        {ICONES_MENU[k] ? <IconeMenu cle={k} actif={actif} survol={survol} /> : <Icon size={18} />}
      </span>
      <motion.span className="relative flex-1" animate={{ x: survol && !actif ? 3 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }}>
        {label}
      </motion.span>
      {badge > 0 && (
        <motion.span key={badge} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }}
          className="relative min-w-5 rounded-full bg-red-500 px-1.5 text-center text-[11px] font-bold text-white" title="Messages non lus">{badge}</motion.span>
      )}
    </motion.button>
  );
}

function MenuLateral({ id, onglet, aller, parametres, portefeuille, nouvelle, onglets = ONGLETS, badges = {}, admin, basculer }) {
  return (
    <div className="flex h-full flex-col gap-6 p-5">
      <Logo parametres={parametres} />

      {admin ? (
        <p className="flex items-center gap-2 rounded-xl bg-(--accent)/10 px-3 py-2 text-xs font-semibold text-(--accent-text)">
          <ShieldCheck size={15} /> Espace interne{basculer && ' · démo'}
        </p>
      ) : (
        <button onClick={nouvelle} className="btn btn-primary w-full justify-center py-2.5">
          <Plus size={16} /> Nouvelle facture
        </button>
      )}

      <nav className="flex flex-col gap-1">
        <p className="mb-1 px-3 text-[11px] font-medium tracking-wide text-stone-400">Menu</p>
        {onglets.map(([k, label, Icon], i) => (
          <EntreeMenu key={k} k={k} i={i} label={label} Icon={Icon} actif={onglet === k} badge={badges[k]} id={id} onClick={() => aller(k)} />
        ))}
      </nav>

      {!admin && <div className="mt-auto space-y-3">
        <button
          onClick={() => aller('jetons')}
          className="w-full rounded-2xl border border-white bg-white/70 p-4 text-left shadow-[0_8px_24px_-16px_rgba(30,50,70,0.3)] transition hover:bg-white"
        >
          <p className="mb-2 flex items-center gap-2 text-xs font-medium text-stone-500">
            <Coins size={14} className="text-(--accent-text)" /> Mes jetons
          </p>
          <div className="flex justify-between text-sm">
            <span className="text-stone-600">Factures simples</span>
            <b>{portefeuille.soldes.simple || 0}</b>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-stone-600">Dossiers complets</span>
            <b>{portefeuille.soldes.complet || 0}</b>
          </div>
          <p className="mt-2 text-xs font-medium text-(--accent-text)">Acheter des jetons →</p>
        </button>
      </div>}
      {basculer && (
        <button onClick={basculer} className={`${admin ? 'mt-auto' : ''} flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 px-3 py-2 text-xs font-medium text-stone-600 transition hover:bg-white/70`}>
          <ShieldCheck size={14} /> {admin ? "Revenir à l'espace garage" : "Voir l'espace admin (démo)"}
        </button>
      )}
    </div>
  );
}

export default function App() {
  const [factures, setFactures] = useState(SERVEUR ? [] : charger);
  const [rdvs, setRdvs] = useState(SERVEUR ? [] : chargerAgenda);
  const [vue, setVue] = useState({ type: 'dashboard' });
  const [q, setQ] = useState('');
  const [parametres, setParametres] = useState(() => (SERVEUR ? { entreprise: ENTREPRISE_VIDE, logo: null, palette: [], theme: THEME_DEFAUT } : chargerParametres()));
  const [portefeuille, setPortefeuille] = useState(SERVEUR ? JETONS_VIDES : chargerJetons);
  const [menuOuvert, setMenuOuvert] = useState(false);
  // 'demarrage' → 'en-ligne' (espace privé du compte) | 'nouveau' (1er passage) | 'local' (ce navigateur) | 'erreur'
  // Version serveur : 'connexion' tant que personne n'est connecté.
  const [mode, setMode] = useState(SERVEUR || window.claude?.use ? 'demarrage' : 'local');
  const [compte, setCompte] = useState(null);
  const [menuCompte, setMenuCompte] = useState(false);
  const jetonReset = SERVEUR ? new URLSearchParams(location.search).get('reinitialiser') : null;
  const [erreurSync, setErreurSync] = useState(null);
  const synchro = useRef(null);

  const demarrer = async () => {
    setMode('demarrage');
    try {
      let e, d;
      if (SERVEUR) {
        const moi = jetonReset ? null : await api.moi();
        if (!moi) return setMode('connexion');
        setCompte(moi);
        if (moi.gestionnaire) setVue({ type: 'gestion' });
        e = espaceServeur(moi);
        d = await api.chargerEspace();
      } else {
        e = await ouvrirEspace();
        if (!e) return setMode('local');
        d = await chargerEspace(e);
      }
      synchro.current = creerSynchro(e, (err) => {
        setErreurSync(err);
        if (err?.status === 401) setMode('connexion'); // session expirée
      });
      if (!d.parametres) return setMode('nouveau');
      const p = { entreprise: {}, logo: null, palette: [], theme: THEME_DEFAUT, ...d.parametres };
      const j = d.jetons?.soldes ? d.jetons : JETONS_VIDES();
      synchro.current.amorcer(p, j, d.dossiers, d.rdv || []);
      setParametres({ ...p, entreprise: { ...ENTREPRISE_VIDE, ...p.entreprise }, theme: { ...THEME_DEFAUT, ...p.theme } });
      setPortefeuille(j);
      setFactures(d.dossiers);
      setRdvs(d.rdv || []);
      setMode('en-ligne');
    } catch {
      setMode('erreur');
    }
  };
  useEffect(() => { if (mode === 'demarrage') demarrer(); }, []); // eslint-disable-line

  const deconnecter = async () => {
    await synchro.current?.attendre();
    await api.deconnexion().catch(() => {});
    location.replace(location.pathname); // repart d'une page vierge : rien ne reste de l'espace précédent
  };

  const creerEspace = ({ nom, logo, palette, theme }) => {
    setParametres({ entreprise: { ...ENTREPRISE_VIDE, nom }, logo, palette, theme });
    setPortefeuille(JETONS_VIDES());
    setFactures([]);
    setRdvs([]);
    setVue({ type: compte?.gestionnaire ? 'gestion' : 'dashboard' });
    setMode('en-ligne');
  };

  // Enregistrement dans l'espace en ligne, regroupé une demi-seconde après la dernière modification.
  useEffect(() => {
    if (mode !== 'en-ligne') return;
    const t = setTimeout(() => {
      synchro.current.parametres(parametres);
      if (!SERVEUR) synchro.current.jetons(portefeuille); // en ligne, seul le serveur modifie les jetons
      synchro.current.dossiers(factures);
      synchro.current.rdv(rdvs);
    }, 500);
    return () => clearTimeout(t);
  }, [mode, parametres, portefeuille, factures, rdvs]);

  useEffect(() => {
    if (mode !== 'local') return;
    try {
      localStorage.setItem(KEY_AGENDA, JSON.stringify(rdvs));
    } catch {
      /* stockage indisponible */
    }
  }, [rdvs, mode]);

  // Retour de la page de paiement Stripe : ?paiement=ok&session=…|annule
  const [messageJetons, setMessageJetons] = useState(null);
  const [modePaiement, setModePaiement] = useState(SERVEUR ? 'indisponible' : 'demo');
  useEffect(() => {
    if (!SERVEUR || mode !== 'en-ligne') return;
    api.jetons().then((d) => { setPortefeuille(d.jetons); setModePaiement(d.paiement); }, () => {});
    const q = new URLSearchParams(location.search);
    const p = q.get('paiement');
    if (!p) return;
    history.replaceState(null, '', location.pathname);
    setVue({ type: 'jetons' });
    if (p !== 'ok') return setMessageJetons({ ok: false, texte: 'Paiement annulé : aucun montant n’a été débité.' });
    setMessageJetons({ attente: true, texte: 'Paiement reçu, crédit des jetons en cours…' });
    let essais = 0;
    const verifier = async () => {
      try {
        const d = await api.confirmerPaiement(q.get('session') || '');
        setPortefeuille(d.jetons);
        if (d.paye) return setMessageJetons({ ok: true, texte: 'Merci ! Vos jetons ont été ajoutés. La facture vous est envoyée par email.' });
      } catch { /* on réessaie */ }
      if (++essais < 6) setTimeout(verifier, 2500);
      else setMessageJetons({ ok: false, texte: 'Le paiement est en cours de confirmation : vos jetons apparaîtront dans quelques minutes.' });
    };
    verifier();
  }, [mode]);

  // Retour de la connexion Google (version serveur) : ?google=ok|refuse|erreur
  useEffect(() => {
    if (mode !== 'en-ligne') return;
    const g = new URLSearchParams(location.search).get('google');
    if (!g) return;
    history.replaceState(null, '', location.pathname);
    const textes = {
      ok: { ok: true, texte: 'Google Agenda est connecté : vos rendez-vous à venir y ont été ajoutés.' },
      refuse: { ok: false, texte: "La connexion à Google Agenda a été annulée." },
      erreur: { ok: false, texte: "La connexion à Google Agenda n'a pas abouti. Réessayez." },
    };
    setVue({ type: 'agenda', messageGoogle: textes[g] || textes.erreur });
  }, [mode]);

  useEffect(() => {
    if (mode !== 'local') return;
    try {
      localStorage.setItem(KEY_JETONS, JSON.stringify(portefeuille));
    } catch {
      /* stockage indisponible */
    }
  }, [portefeuille, mode]);

  const mouvement = (formule, qte, extra) =>
    setPortefeuille((p) => ({
      soldes: { ...p.soldes, [formule]: (p.soldes[formule] || 0) + qte },
      historique: [...p.historique, { date: new Date().toISOString(), formule, qte, ...extra }],
    }));

  useEffect(() => {
    if (mode !== 'nouveau') appliquerTheme(parametres.theme);
    if (mode !== 'local') return;
    try {
      localStorage.setItem(KEY_PARAMS, JSON.stringify(parametres));
    } catch {
      /* stockage plein ou indisponible */
    }
  }, [parametres, mode]);

  useEffect(() => {
    if (mode !== 'local') return;
    try {
      localStorage.setItem(KEY, JSON.stringify(factures));
    } catch {
      /* stockage indisponible */
    }
  }, [factures, mode]);

  const onglet = ['form', 'apercu', 'cession', 'suivi'].includes(vue.type) ? 'factures' : vue.type;
  const majDossier = (maj) => setFactures((all) => all.map((x) => (x.id === maj.id ? maj : x)));
  const dossierSuivi = vue.type === 'suivi' ? factures.find((x) => x.id === vue.id) : null;

  // Messages non lus du gestionnaire, par dossier. Version serveur : interrogée toutes les 15 s,
  // avec les étapes (80 % / 100 %) que le gestionnaire a fait avancer de son côté.
  const [nonLusServeur, setNonLusServeur] = useState({});
  const [nonLusGestion, setNonLusGestion] = useState(0);
  // Version sans serveur : aperçu de l'espace admin avec des garages fictifs
  const [apercuAdmin, setApercuAdmin] = useState(false);
  useEffect(() => {
    if (SERVEUR || !apercuAdmin) return;
    const maj = () => setNonLusGestion(gestionDemo.aTraiter());
    maj();
    const t = setInterval(maj, 1500);
    return () => clearInterval(t);
  }, [apercuAdmin]);
  const depuisGestion = useRef(null);
  useEffect(() => {
    if (!SERVEUR || mode !== 'en-ligne') return;
    let fini = false;
    const verifier = async () => {
      try {
        const n = await api.notifications(depuisGestion.current ?? 0);
        if (fini) return;
        setNonLusServeur(n.nonLus);
        setNonLusGestion(n.gestion || 0);
        if (n.jetons?.soldes) setPortefeuille(n.jetons);
        if (depuisGestion.current !== null && n.majs.length) {
          const majs = new Map(n.majs.map((d) => [d.id, d]));
          setFactures((all) => all.map((x) => {
            const d = majs.get(x.id);
            return d ? { ...x, statut: d.statut, envoiAssurance: d.envoiAssurance, paiement: d.paiement, majGestion: d.majGestion, etapeForcee: d.etapeForcee } : x;
          }));
        }
        depuisGestion.current = n.maintenant;
      } catch { /* réessaie au prochain passage */ }
    };
    verifier();
    const t = setInterval(verifier, 15000);
    return () => { fini = true; clearInterval(t); };
  }, [mode]);
  const nonLus = SERVEUR ? nonLusServeur : Object.fromEntries(factures.map((x) => [x.id, nonLusLocal(x)]).filter(([, n]) => n));
  const totalNonLus = Object.values(nonLus).reduce((a, b) => a + b, 0);
  const admin = !!compte?.gestionnaire || apercuAdmin;
  const basculer = SERVEUR ? undefined : () => { setVue({ type: apercuAdmin ? 'dashboard' : 'gestion' }); setApercuAdmin(!apercuAdmin); setMenuOuvert(false); };
  const onglets = admin
    ? [['gestion', 'Dossiers reçus', Inbox], ['garages', 'Garages', Building2], ['ventes', 'Ventes', BarChart3], ['agenda', 'Agenda', CalendarDays], ['parametres', 'Paramètres', Settings]]
    : ONGLETS;
  const badges = admin ? { gestion: nonLusGestion } : { factures: totalNonLus };
  const signerCession = (cession) => {
    const maj = { ...vue.facture, cession: cession || undefined };
    setFactures((all) => all.map((x) => (x.id === maj.id ? maj : x)));
    setVue({ ...vue, type: 'cession', facture: maj });
  };
  const aller = (k) => {
    setVue({ type: k });
    setMenuOuvert(false);
  };
  const nouvelle = () => setVue({ type: 'form', numero: prochainNumero(factures) });
  const save = (f) => {
    const existe = factures.some((x) => x.id === f.id);
    if (!existe) {
      if (!(portefeuille.soldes[f.formule] > 0)) return;
      mouvement(f.formule, -1, { type: 'utilisation', facture: f.id });
    }
    setFactures((all) => (existe ? all.map((x) => (x.id === f.id ? f : x)) : [...all, f]));
    setVue({ type: 'factures' });
  };

  if (mode !== 'en-ligne' && mode !== 'local') {
    return (
      <MotionConfig reducedMotion="user">
        <Scene />
        {mode === 'connexion' ? (
          <Connexion jetonReset={jetonReset} onConnecte={() => demarrer()} />
        ) : mode === 'nouveau' ? (
          <Bienvenue onCreer={creerEspace} />
        ) : (
          <div className="grid min-h-screen place-items-center p-4">
            <div className="glass-panel max-w-md rounded-3xl p-8 text-center">
              {mode === 'demarrage' ? (
                <p className="flex items-center justify-center gap-2 text-stone-600"><Loader2 size={18} className="animate-spin" /> Ouverture de votre espace…</p>
              ) : (
                <>
                  <p className="mb-4 text-stone-700">Impossible d'ouvrir votre espace pour le moment.</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button onClick={demarrer} className="btn btn-primary">Réessayer</button>
                    {!SERVEUR && <button onClick={() => setMode('local')} className="btn btn-ghost">Continuer sur cet appareil</button>}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <Scene />
      {erreurSync && (
        <p className="no-print fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-rose-600 px-4 py-2 text-sm text-white shadow-lg">
          Enregistrement en ligne impossible pour le moment : vos dernières modifications ne sont pas sauvegardées.
        </p>
      )}
      <div className="flex min-h-screen">
        {/* Menu à gauche (ordinateur) */}
        <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 border-r border-white bg-white/55 backdrop-blur-2xl lg:block">
          <MenuLateral id="fixe" onglet={onglet} aller={aller} parametres={parametres} portefeuille={portefeuille} nouvelle={nouvelle} onglets={onglets} badges={badges} admin={admin} basculer={basculer} />
        </aside>

        {/* Menu en tiroir (téléphone / tablette) */}
        <AnimatePresence>
          {menuOuvert && (
            <>
              <motion.div
                className="no-print fixed inset-0 z-40 bg-stone-900/25 backdrop-blur-sm lg:hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMenuOuvert(false)}
              />
              <motion.aside
                className="no-print fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-white bg-white/90 backdrop-blur-2xl lg:hidden"
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              >
                <button onClick={() => setMenuOuvert(false)} className="absolute top-5 right-4 rounded-full p-1.5 text-stone-500 hover:bg-stone-900/5" title="Fermer le menu">
                  <X size={18} />
                </button>
                <MenuLateral id="tiroir" onglet={onglet} aller={aller} parametres={parametres} portefeuille={portefeuille} nouvelle={() => { setMenuOuvert(false); nouvelle(); }} onglets={onglets} badges={badges} admin={admin} basculer={basculer} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <div className="glass-panel flex min-h-screen min-w-0 flex-1 flex-col rounded-none border-0 p-4 sm:p-6 lg:px-10 lg:py-7">
          {/* Barre du haut : recherche et compte */}
          <header className="no-print mb-8 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3 lg:hidden">
              <button onClick={() => setMenuOuvert(true)} className="rounded-xl border border-white bg-white/70 p-2.5" title="Ouvrir le menu">
                <MenuIcon size={18} />
              </button>
              <Logo parametres={parametres} />
            </div>
            <label className="hidden flex-1 items-center gap-2 rounded-full border border-white bg-white/70 px-4 py-2 text-sm sm:flex lg:max-w-md">
              <Search size={15} className="text-stone-500" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  if (vue.type !== 'factures') setVue({ type: 'factures' });
                }}
                placeholder="Rechercher un dossier, un client, une immatriculation…"
                className="w-full bg-transparent text-stone-900 placeholder-stone-400 outline-none"
              />
            </label>
            <div className="flex shrink-0 items-center gap-2">
              <button title="Notifications" className="rounded-full border border-white bg-white/70 p-2.5">
                <Bell size={15} />
              </button>
              <div className="relative">
                <button
                  onClick={() => compte && setMenuCompte(!menuCompte)}
                  title={compte ? compte.email : undefined}
                  className="grid h-9 w-9 place-items-center rounded-full bg-(--accent-2) text-xs font-bold text-(--accent-2-ink)"
                >
                  {(parametres.entreprise.nom.trim().slice(0, 2) || 'VA').toUpperCase()}
                </button>
                {menuCompte && compte && (
                  <div className="absolute top-11 right-0 z-30 w-64 rounded-2xl border border-white bg-white/95 p-3 shadow-xl backdrop-blur">
                    <p className="text-xs text-stone-500">Connecté en tant que</p>
                    <p className="mb-3 truncate text-sm font-medium">{compte.email}</p>
                    <button onClick={() => { setMenuCompte(false); aller('parametres'); }} className="w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-stone-900/5">Sécurité du compte</button>
                    <button onClick={deconnecter} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-rose-700 hover:bg-rose-50">
                      <LogOut size={14} /> Se déconnecter
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <AnimatePresence mode="wait">
            <motion.div
              key={vue.type + (vue.facture?.id || vue.id || '')}
              className="flex flex-1 flex-col"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              {vue.type === 'dashboard' && (
                <Dashboard factures={factures} onNew={nouvelle} onList={() => setVue({ type: 'factures' })} />
              )}
              {vue.type === 'factures' && (
                <InvoiceList
                  factures={factures}
                  q={q}
                  setQ={setQ}
                  onNew={nouvelle}
                  onView={(f) => setVue({ type: 'apercu', facture: f })}
                  onEdit={(f) => setVue({ type: 'form', facture: f })}
                  onCession={(f) => setVue({ type: 'cession', facture: f })}
                  onSuivi={(f, discussion) => setVue({ type: 'suivi', id: f.id, discussion })}
                  nonLus={nonLus}
                  onEssais={() => {
                    const essais = genererEssais(factures);
                    setFactures((all) => [...all, ...essais]);
                    setRdvs((all) => [...all.filter((r) => !r.essai), ...rdvEssais(essais)]);
                  }}
                  onRetirerEssais={() => {
                    setFactures((all) => all.filter((f) => !f.essai));
                    setRdvs((all) => all.filter((r) => !r.essai));
                  }}
                  onDelete={(id) => setFactures((all) => all.filter((f) => f.id !== id))}
                  onStatut={(id, statut) => setFactures((all) => all.map((f) => (f.id === id ? { ...f, statut } : f)))}
                />
              )}
              {vue.type === 'form' && (
                <InvoiceForm initial={vue.facture} numero={vue.numero} soldes={portefeuille.soldes} onJetons={() => setVue({ type: 'jetons' })} onSave={save} onCancel={() => setVue({ type: 'factures' })} />
              )}
              {vue.type === 'apercu' && <InvoicePreview facture={vue.facture} entreprise={parametres.entreprise} logo={parametres.logo} onBack={() => setVue({ type: 'factures' })} />}
              {vue.type === 'cession' && (
                <CessionCreance facture={vue.facture} entreprise={parametres.entreprise} logo={parametres.logo} onSigner={signerCession} onBack={() => setVue(vue.retour === 'suivi' ? { type: 'suivi', id: vue.facture.id } : { type: 'factures' })} />
              )}
              {vue.type === 'suivi' && dossierSuivi && (
                <Suivi
                  facture={dossierSuivi}
                  onMaj={majDossier}
                  onBack={() => setVue({ type: 'factures' })}
                  onModifier={() => setVue({ type: 'form', facture: dossierSuivi })}
                  onCession={() => setVue({ type: 'cession', facture: dossierSuivi, retour: 'suivi' })}
                  nomGarage={parametres.entreprise?.nom}
                  ouvrirDiscussion={vue.discussion}
                  rdvs={rdvs.filter((r) => r.dossier === dossierSuivi.id)}
                  onPlanifier={(r) => setVue({ type: 'agenda', cle: Date.now(), aCreer: r ? undefined : depuisDossier(dossierSuivi), ouvrir: r })}
                  nonLus={nonLus[dossierSuivi.id] || 0}
                  onLu={(id) => setNonLusServeur((n) => { const { [id]: _, ...reste } = n; return reste; })}
                />
              )}
              {admin && ['gestion', 'garages', 'ventes'].includes(vue.type) && (
                <Gestion section={{ gestion: 'dossiers', garages: 'garages', ventes: 'ventes' }[vue.type]} changer={(k) => setVue({ type: k === 'dossiers' ? 'gestion' : k })} />
              )}
              {vue.type === 'agenda' && (
                <Agenda key={vue.cle || 'agenda'} rdvs={rdvs} setRdvs={setRdvs} factures={factures} aCreer={vue.aCreer || vue.ouvrir} existant={!!vue.ouvrir}
                  messageGoogle={vue.messageGoogle} onOuvrirDossier={(id) => setVue({ type: 'suivi', id })} />
              )}
              {vue.type === 'jetons' && (
                <Jetons
                  portefeuille={portefeuille}
                  modePaiement={modePaiement}
                  message={messageJetons}
                  onAcheter={async (formule, qte, montant) => {
                    if (!SERVEUR) return mouvement(formule, qte, { type: 'achat', montant });
                    const r = await api.payer(formule, qte);
                    if (r.url) location.href = r.url; // page de paiement sécurisée Stripe
                    else if (r.jetons) setPortefeuille(r.jetons);
                    return r;
                  }}
                />
              )}
              {vue.type === 'parametres' && <Parametres parametres={parametres} setParametres={setParametres} compte={compte} />}
              {vue.type === 'catalogue' && (
                <section>
                  <h1 className="text-3xl font-semibold tracking-tight">Catalogue</h1>
                  <p className="mb-5 text-sm text-stone-500">Tarifs HT proposés lors de la saisie d'une facture</p>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {CATALOGUE.map((c) => (
                      <motion.div whileHover={{ y: -5 }} key={c.code} className="glass-card rounded-2xl p-5">
                        <p className="text-xs font-medium text-stone-500">{c.code}</p>
                        <p className="font-medium text-stone-800">{c.label}</p>
                        <p className="mt-2 text-2xl font-bold text-stone-900">{eur(c.prix)}</p>
                      </motion.div>
                    ))}
                  </div>
                </section>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
