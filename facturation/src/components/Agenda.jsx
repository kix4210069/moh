import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Plus, CalendarDays, List, X, Trash2, ExternalLink, FolderOpen, Check, Loader2, MapPin, Phone, Link2, Unlink } from 'lucide-react';
import { TYPES_RDV, STATUTS_RDV, DUREES, minutes, hhmm, finRdv, lundiDe, plusJours, titreRdv, nouveauRdv, depuisDossier, lienGoogle, colonnes } from '../agenda';
import { VITRAGES, isoLocal } from '../data';
import { api, SERVEUR } from '../api';

const H_DEBUT = 7;
const H_FIN = 20;
const PX_HEURE = 52;
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const dateLongue = (iso) => new Date(iso + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

export default function Agenda({ rdvs, setRdvs, factures, aCreer, onOuvrirDossier, messageGoogle }) {
  const [lundi, setLundi] = useState(() => lundiDe(aCreer?.date ? new Date(aCreer.date + 'T12:00') : new Date()));
  const [mode, setMode] = useState(() => (window.innerWidth < 900 ? 'liste' : 'semaine'));
  const [edition, setEdition] = useState(() => (aCreer ? nouveauRdv(aCreer) : null));
  const [google, setGoogle] = useState(SERVEUR ? null : { disponible: false, local: true });
  const [evenementsGoogle, setEvenementsGoogle] = useState([]);
  const [erreurGoogle, setErreurGoogle] = useState('');

  const jours = useMemo(() => Array.from({ length: 7 }, (_, i) => isoLocal(plusJours(lundi, i))), [lundi]);
  const auj = isoLocal(new Date());

  // État de la connexion Google (version serveur)
  useEffect(() => {
    if (!SERVEUR) return;
    api.google.etat().then(setGoogle, () => setGoogle({ disponible: false }));
  }, []);

  // Événements Google de la semaine affichée
  useEffect(() => {
    if (!google?.connecte) return setEvenementsGoogle([]);
    let fini = false;
    const debut = new Date(lundi);
    const fin = plusJours(lundi, mode === 'liste' ? 28 : 7);
    api.google.evenements(debut.toISOString(), fin.toISOString()).then(
      (l) => { if (!fini) { setEvenementsGoogle(l); setErreurGoogle(''); } },
      (e) => { if (!fini) setErreurGoogle(e.message); }
    );
    return () => { fini = true; };
  }, [google?.connecte, lundi, mode]);

  const enregistrer = (r) => {
    setRdvs((all) => (all.some((x) => x.id === r.id) ? all.map((x) => (x.id === r.id ? r : x)) : [...all, r]));
    setEdition(null);
  };
  const supprimer = (id) => {
    setRdvs((all) => all.filter((x) => x.id !== id));
    setEdition(null);
  };

  const semaine = rdvs.filter((r) => jours.includes(r.date));
  const label = `${plusJours(lundi, 0).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${plusJours(lundi, 6).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const poses = semaine.filter((r) => r.type === 'pose' && r.statut !== 'annule').length;

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Agenda</h1>
          <p className="text-sm text-stone-500">{semaine.length} rendez-vous cette semaine · {poses} pose(s)</p>
        </div>
        <button onClick={() => setEdition(nouveauRdv({ date: jours.includes(auj) ? auj : jours[0] }))} className="btn btn-primary">
          <Plus size={16} /> Nouveau rendez-vous
        </button>
      </div>

      {messageGoogle && <p className={`mb-4 rounded-xl p-3 text-sm ${messageGoogle.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}>{messageGoogle.texte}</p>}

      <PanneauGoogle google={google} setGoogle={setGoogle} erreur={erreurGoogle} />

      <div className="glass-soft rounded-2xl p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button onClick={() => setLundi(plusJours(lundi, -7))} className="btn btn-ghost px-2.5" aria-label="Semaine précédente"><ChevronLeft size={16} /></button>
          <button onClick={() => setLundi(lundiDe(new Date()))} className="btn btn-ghost">Aujourd'hui</button>
          <button onClick={() => setLundi(plusJours(lundi, 7))} className="btn btn-ghost px-2.5" aria-label="Semaine suivante"><ChevronRight size={16} /></button>
          <h2 className="ml-2 flex-1 font-semibold capitalize">{label}</h2>
          <div className="flex rounded-full bg-stone-900/5 p-1 text-xs font-medium">
            {[['semaine', 'Semaine', CalendarDays], ['liste', 'Liste', List]].map(([k, l, I]) => (
              <button key={k} onClick={() => setMode(k)} className={`flex items-center gap-1.5 rounded-full px-3 py-1 transition ${mode === k ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'}`}>
                <I size={13} /> {l}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-3 flex flex-wrap gap-3 text-xs text-stone-600">
          {Object.entries(TYPES_RDV).map(([k, t]) => (
            <span key={k} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${t.point}`} /> {t.label}</span>
          ))}
          {google?.connecte && <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-dashed border-stone-400 bg-stone-100" /> Google Agenda</span>}
        </div>

        {mode === 'semaine' ? (
          <Semaine jours={jours} auj={auj} rdvs={semaine} google={evenementsGoogle} onOuvrir={setEdition}
            onCreer={(date, debut) => setEdition(nouveauRdv({ date, debut }))} />
        ) : (
          <Liste debut={jours[0]} rdvs={rdvs} google={evenementsGoogle} onOuvrir={setEdition} />
        )}
      </div>

      <AnimatePresence>
        {edition && (
          <Editeur key={edition.id} initial={edition} existe={rdvs.some((x) => x.id === edition.id)} factures={factures}
            google={google} onFermer={() => setEdition(null)} onEnregistrer={enregistrer} onSupprimer={supprimer} onOuvrirDossier={onOuvrirDossier} />
        )}
      </AnimatePresence>
    </section>
  );
}

function PanneauGoogle({ google, setGoogle, erreur }) {
  const [attente, setAttente] = useState(false);
  if (!google) return null;
  const logo = <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white shadow-sm"><CalendarDays size={18} className="text-sky-600" /></span>;
  let contenu;
  if (google.local) {
    contenu = (
      <>
        <div className="flex-1">
          <p className="font-semibold">Google Agenda</p>
          <p className="text-xs text-stone-500">Dans cette version d'essai, chaque rendez-vous a un bouton « Ajouter à Google Agenda ». La synchronisation automatique (connexion à votre compte Google) fonctionne sur la version en ligne.</p>
        </div>
      </>
    );
  } else if (!google.disponible) {
    contenu = (
      <div className="flex-1">
        <p className="font-semibold">Google Agenda</p>
        <p className="text-xs text-stone-500">La connexion Google n'est pas encore activée sur ce serveur. En attendant, utilisez « Ajouter à Google Agenda » sur chaque rendez-vous.</p>
      </div>
    );
  } else if (google.connecte) {
    contenu = (
      <>
        <div className="flex-1">
          <p className="flex items-center gap-1.5 font-semibold"><Check size={15} className="text-emerald-600" /> Connecté à Google Agenda{google.email ? ` (${google.email})` : ''}</p>
          <p className="text-xs text-stone-500">Vos rendez-vous sont envoyés automatiquement dans votre agenda Google, et vos événements Google s'affichent ici en pointillés.</p>
          {erreur && <p className="text-xs text-red-700">{erreur}</p>}
        </div>
        <button disabled={attente} onClick={async () => { setAttente(true); await api.google.deconnecter().catch(() => {}); setGoogle({ ...google, connecte: false, email: null }); setAttente(false); }} className="btn btn-ghost">
          {attente ? <Loader2 size={16} className="animate-spin" /> : <Unlink size={16} />} Déconnecter
        </button>
      </>
    );
  } else {
    contenu = (
      <>
        <div className="flex-1">
          <p className="font-semibold">Google Agenda</p>
          <p className="text-xs text-stone-500">Connectez votre compte Google : vos poses et rendez-vous y seront ajoutés automatiquement, sur votre téléphone aussi.</p>
        </div>
        <button onClick={api.google.connecter} className="btn btn-primary"><Link2 size={16} /> Se connecter avec Google</button>
      </>
    );
  }
  return <div className="glass-soft mb-4 flex flex-wrap items-center gap-3 rounded-2xl p-4">{logo}{contenu}</div>;
}

function Semaine({ jours, auj, rdvs, google, onOuvrir, onCreer }) {
  const hauteur = (H_FIN - H_DEBUT) * PX_HEURE;
  const [maintenant, setMaintenant] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setMaintenant(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  const minNow = maintenant.getHours() * 60 + maintenant.getMinutes();
  const y = (min) => ((min - H_DEBUT * 60) / 60) * PX_HEURE;

  // Événements Google : par jour, avec heure locale
  const googleDuJour = (iso) =>
    google.filter((e) => !e.journee && isoLocal(new Date(e.debut)) === iso).map((e) => {
      const d = new Date(e.debut);
      const f = new Date(e.fin);
      return { ...e, min: d.getHours() * 60 + d.getMinutes(), duree: Math.max(15, (f - d) / 60000) };
    });

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[860px]">
        <div className="grid grid-cols-[52px_repeat(7,1fr)] border-b border-stone-200/70 pb-2">
          <span />
          {jours.map((iso, i) => {
            const d = new Date(iso + 'T12:00');
            return (
              <div key={iso} className="text-center">
                <p className="text-xs text-stone-500">{JOURS[i]}</p>
                <p className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-sm font-semibold ${iso === auj ? 'bg-(--accent) text-(--accent-ink)' : ''}`}>{d.getDate()}</p>
              </div>
            );
          })}
        </div>
        <div className="max-h-[620px] overflow-y-auto">
          <div className="relative grid grid-cols-[52px_repeat(7,1fr)]" style={{ height: hauteur }}>
            <div className="relative">
              {Array.from({ length: H_FIN - H_DEBUT }, (_, i) => (
                <span key={i} className="absolute right-2 -translate-y-1/2 text-[11px] text-stone-400" style={{ top: i * PX_HEURE }}>{i ? `${H_DEBUT + i}h` : ''}</span>
              ))}
            </div>
            {jours.map((iso) => {
              const places = colonnes(rdvs.filter((r) => r.date === iso));
              return (
                <div key={iso}
                  className={`relative cursor-pointer border-l border-stone-200/70 ${iso === auj ? 'bg-(--accent)/5' : ''}`}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const min = H_DEBUT * 60 + Math.floor(((e.clientY - rect.top) / PX_HEURE) * 2) * 30;
                    onCreer(iso, hhmm(Math.min(min, H_FIN * 60 - 30)));
                  }}
                  title="Cliquez pour ajouter un rendez-vous">
                  {Array.from({ length: H_FIN - H_DEBUT }, (_, i) => (
                    <div key={i} className="absolute inset-x-0 border-t border-stone-200/50" style={{ top: i * PX_HEURE }} />
                  ))}
                  {googleDuJour(iso).map((e) => (
                    <div key={e.id} onClick={(ev) => ev.stopPropagation()} title={`Google Agenda : ${e.titre}`}
                      className="absolute right-1 left-1 overflow-hidden rounded-md border border-dashed border-stone-400 bg-stone-100/90 px-1.5 py-0.5 text-[11px] text-stone-600"
                      style={{ top: Math.max(0, y(e.min)), height: Math.max(18, (e.duree / 60) * PX_HEURE - 2) }}>
                      <span className="font-medium">{hhmm(e.min)}</span> {e.titre}
                    </div>
                  ))}
                  {places.map(({ r, col, n }) => {
                    const t = TYPES_RDV[r.type] || TYPES_RDV.autre;
                    const haut = Math.max(20, (r.duree / 60) * PX_HEURE - 3);
                    return (
                      <motion.button key={r.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
                        onClick={(ev) => { ev.stopPropagation(); onOuvrir(r); }}
                        className={`absolute overflow-hidden rounded-lg px-1.5 py-1 text-left text-[11px] leading-tight shadow-sm ring-1 ring-white/60 transition hover:brightness-110 ${t.classe} ${r.statut === 'annule' ? 'opacity-40 line-through' : ''}`}
                        style={{ top: Math.max(0, y(minutes(r.debut))), height: haut, left: `calc(${(col / n) * 100}% + 2px)`, width: `calc(${100 / n}% - 4px)` }}>
                        {haut < 34 ? (
                          <p className="truncate"><b>{r.debut}</b> {r.client || t.label} {r.statut === 'fait' && '✓'}</p>
                        ) : (
                          <>
                            <p className="font-semibold">{r.debut} – {finRdv(r)} {r.statut === 'fait' && '✓'}</p>
                            <p className="truncate">{r.client || t.label}</p>
                          </>
                        )}
                        {haut > 48 && <p className="truncate opacity-80">{[t.label, r.immat].filter(Boolean).join(' · ')}</p>}
                      </motion.button>
                    );
                  })}
                  {iso === auj && minNow >= H_DEBUT * 60 && minNow <= H_FIN * 60 && (
                    <div className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-red-500" style={{ top: y(minNow) }}>
                      <span className="absolute -top-1 -left-1 h-2.5 w-2.5 rounded-full bg-red-500" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function Liste({ debut, rdvs, google, onOuvrir }) {
  const fin = isoLocal(plusJours(new Date(debut + 'T12:00'), 28));
  const elements = [
    ...rdvs.filter((r) => r.date >= debut && r.date < fin).map((r) => ({ cle: r.id, date: r.date, min: minutes(r.debut), r })),
    ...google.map((e) => {
      const d = new Date(e.debut);
      return { cle: 'g' + e.id, date: e.journee ? e.debut.slice(0, 10) : isoLocal(d), min: e.journee ? -1 : d.getHours() * 60 + d.getMinutes(), g: e };
    }).filter((x) => x.date >= debut && x.date < fin),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.min - b.min);
  const parJour = elements.reduce((acc, x) => ((acc[x.date] ||= []).push(x), acc), {});
  if (!elements.length) return <p className="py-12 text-center text-sm text-stone-500">Aucun rendez-vous sur les 4 prochaines semaines.</p>;
  return (
    <div className="space-y-4">
      {Object.entries(parJour).map(([date, liste]) => (
        <div key={date}>
          <p className="mb-1.5 text-xs font-semibold tracking-wide text-stone-500 uppercase">{dateLongue(date)}</p>
          <div className="space-y-1.5">
            {liste.map((x) =>
              x.r ? (
                <button key={x.cle} onClick={() => onOuvrir(x.r)} className={`flex w-full items-center gap-3 rounded-xl bg-white/70 p-3 text-left text-sm transition hover:bg-white ${x.r.statut === 'annule' ? 'opacity-50 line-through' : ''}`}>
                  <span className={`h-9 w-1.5 shrink-0 rounded-full ${(TYPES_RDV[x.r.type] || TYPES_RDV.autre).point}`} />
                  <span className="w-24 shrink-0 font-semibold">{x.r.debut} – {finRdv(x.r)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{x.r.client || TYPES_RDV[x.r.type]?.label}</span>
                    <span className="block truncate text-xs text-stone-500">{[TYPES_RDV[x.r.type]?.label, x.r.vehicule, x.r.immat, x.r.lieu !== 'Atelier' && x.r.lieu].filter(Boolean).join(' · ')}</span>
                  </span>
                  {x.r.statut === 'fait' && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">Fait</span>}
                </button>
              ) : (
                <div key={x.cle} className="flex items-center gap-3 rounded-xl border border-dashed border-stone-300 p-3 text-sm text-stone-600">
                  <span className="w-24 shrink-0">{x.min < 0 ? 'Journée' : hhmm(x.min)}</span>
                  <span className="flex-1 truncate">{x.g.titre}</span>
                  <span className="text-xs text-stone-400">Google</span>
                </div>
              )
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function Editeur({ initial, existe, factures, google, onFermer, onEnregistrer, onSupprimer, onOuvrirDossier }) {
  const [r, setR] = useState(initial);
  const [confirmer, setConfirmer] = useState(false);
  const set = (k) => (e) => setR({ ...r, [k]: e.target.value });
  const dossiers = useMemo(() => [...factures].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 200), [factures]);
  const choisirDossier = (id) => {
    const f = factures.find((x) => x.id === id);
    setR(f ? { ...r, ...depuisDossier(f) } : { ...r, dossier: '' });
  };
  const valide = r.date && /^\d{2}:\d{2}$/.test(r.debut);

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onFermer();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onFermer]);

  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center bg-stone-900/30 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onFermer}>
      <motion.form
        role="dialog" aria-modal="true" aria-label={existe ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous'}
        initial={{ y: 16, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 16, scale: 0.98 }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); if (valide) onEnregistrer({ ...r, duree: Number(r.duree) }); }}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{existe ? 'Rendez-vous' : 'Nouveau rendez-vous'}</h2>
          <button type="button" onClick={onFermer} className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100" aria-label="Fermer"><X size={18} /></button>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {Object.entries(TYPES_RDV).map(([k, t]) => (
            <button key={k} type="button" onClick={() => setR({ ...r, type: k })}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${r.type === k ? t.classe : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Champ label="Date"><input type="date" className="input" value={r.date} onChange={set('date')} required /></Champ>
          <Champ label="Heure"><input type="time" className="input" value={r.debut} onChange={set('debut')} step={900} required /></Champ>
          <Champ label="Durée">
            <select className="input" value={r.duree} onChange={(e) => setR({ ...r, duree: Number(e.target.value) })}>
              {DUREES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              {!DUREES.some(([v]) => v === Number(r.duree)) && <option value={r.duree}>{r.duree} min</option>}
            </select>
          </Champ>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Champ label="Dossier lié (facultatif)" plein>
            <select className="input" value={r.dossier} onChange={(e) => choisirDossier(e.target.value)}>
              <option value="">— Aucun dossier —</option>
              {r.dossier && !dossiers.some((f) => f.id === r.dossier) && <option value={r.dossier}>{r.dossier}</option>}
              {dossiers.map((f) => <option key={f.id} value={f.id}>{f.id} · {f.client?.nom} · {f.vehicule?.immat}</option>)}
            </select>
          </Champ>
          <Champ label="Client"><input className="input" value={r.client} onChange={set('client')} placeholder="Nom du client" /></Champ>
          <Champ label="Téléphone"><input className="input" type="tel" value={r.tel} onChange={set('tel')} placeholder="06…" /></Champ>
          <Champ label="Immatriculation"><input className="input uppercase" value={r.immat} onChange={set('immat')} placeholder="AB-123-CD" /></Champ>
          <Champ label="Véhicule"><input className="input" value={r.vehicule} onChange={set('vehicule')} placeholder="Marque, modèle" /></Champ>
          <Champ label="Vitrage">
            <select className="input" value={r.vitrage} onChange={set('vitrage')}>
              <option value="">—</option>
              {VITRAGES.map((v) => <option key={v}>{v}</option>)}
            </select>
          </Champ>
          <Champ label="Lieu">
            <input className="input" list="lieux-rdv" value={r.lieu} onChange={set('lieu')} placeholder="Atelier, ou adresse du client" />
            <datalist id="lieux-rdv"><option value="Atelier" /><option value="Chez le client" /></datalist>
          </Champ>
          <Champ label="Notes" plein><textarea className="input min-h-16" value={r.notes} onChange={set('notes')} placeholder="Calibrage, pièce à commander, code portail…" /></Champ>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-sm text-stone-500">Statut :</span>
          {Object.entries(STATUTS_RDV).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setR({ ...r, statut: k })}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${r.statut === k ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}>
              {l}
            </button>
          ))}
        </div>

        {(r.tel || (r.lieu && r.lieu !== 'Atelier' && r.lieu !== 'Chez le client')) && (
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            {r.tel && <a className="flex items-center gap-1.5 text-(--accent-text) hover:underline" href={`tel:${r.tel.replace(/\s/g, '')}`}><Phone size={14} /> Appeler {r.client || 'le client'}</a>}
            {r.lieu && r.lieu !== 'Atelier' && r.lieu !== 'Chez le client' && (
              <a className="flex items-center gap-1.5 text-(--accent-text) hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.lieu)}`}><MapPin size={14} /> Itinéraire</a>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-4">
          <button type="submit" disabled={!valide} className="btn btn-primary disabled:opacity-40"><Check size={16} /> Enregistrer</button>
          {!google?.connecte && valide && (
            <a href={lienGoogle(r)} target="_blank" rel="noreferrer" className="btn btn-ghost"><ExternalLink size={16} /> Ajouter à Google Agenda</a>
          )}
          {r.dossier && factures.some((f) => f.id === r.dossier) && (
            <button type="button" onClick={() => onOuvrirDossier(r.dossier)} className="btn btn-ghost"><FolderOpen size={16} /> Ouvrir le dossier</button>
          )}
          {existe && (
            <button type="button" onClick={() => (confirmer ? onSupprimer(r.id) : setConfirmer(true))}
              className={`ml-auto flex items-center gap-1.5 rounded-full px-3 py-2 text-sm transition ${confirmer ? 'bg-red-600 text-white' : 'text-red-700 hover:bg-red-50'}`}>
              <Trash2 size={15} /> {confirmer ? 'Confirmer la suppression' : 'Supprimer'}
            </button>
          )}
        </div>
        {google?.connecte && <p className="mt-2 text-xs text-stone-500">Ce rendez-vous sera aussi mis à jour dans votre Google Agenda.</p>}
      </motion.form>
    </motion.div>
  );
}

const Champ = ({ label, plein, children }) => (
  <label className={`block text-sm ${plein ? 'sm:col-span-2' : ''}`}>
    <span className="mb-1 block text-xs font-medium text-stone-500">{label}</span>
    {children}
  </label>
);
