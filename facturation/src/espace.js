// Espace privé de chaque client : ses paramètres (logo, couleurs, coordonnées), ses jetons et ses dossiers,
// rangés sous data/users/<id>/ dans la base de l'artefact. Personne d'autre ne peut les lire, pas même
// le propriétaire de l'application. Hors de Claude (ou sans compte), l'app garde ses données dans le navigateur.

const DELAI = 12000;

const avecDelai = (promesse, ms = DELAI) =>
  new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error('delai')), ms);
    promesse.then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); ko(e); });
  });

// Résout { db, id } ou null si aucun espace en ligne n'est possible ici.
export async function ouvrirEspace() {
  if (!window.claude?.use) return null;
  const [db, user] = await avecDelai(Promise.all([window.claude.use('db'), window.claude.use('user')]), 20000);
  if (!db || !user) return null;
  const id = await avecDelai(user.id());
  return id ? { db, id } : null;
}

const racine = ({ db, id }) => db.collection(`data/users/${id}`);
const dossiers = ({ db, id }) => db.collection(`data/users/${id}/lists/dossiers`);
const agenda = ({ db, id }) => db.collection(`data/users/${id}/lists/rdv`);

// Charge l'espace. parametres = null : espace jamais créé (premier passage).
export async function chargerEspace(e) {
  const [p, j, d, r] = await avecDelai(
    Promise.all([racine(e).doc('parametres').get(), racine(e).doc('jetons').get(), dossiers(e).get(), agenda(e).get()])
  );
  // Une lecture venue du cache qui ne trouve rien ne prouve pas que l'espace est vide.
  if (!p.exists && p.metadata?.fromCache) throw new Error('cache');
  return {
    parametres: p.exists ? p.data() : null,
    jetons: j.exists ? j.data() : null,
    dossiers: d.docs.map((s) => s.data()),
    rdv: r.docs.map((s) => s.data()),
  };
}

const propre = (v) => JSON.parse(JSON.stringify(v));

// Écritures en file, une à la fois par document, seulement quand le contenu change.
export function creerSynchro(e, onErreur) {
  const files = new Map();
  const derniers = new Map();
  const ecrire = (cle, ref, valeur) => {
    const json = valeur === null ? null : JSON.stringify(valeur);
    if (derniers.get(cle) === json) return;
    derniers.set(cle, json);
    const suite = (files.get(cle) || Promise.resolve())
      .then(() => (valeur === null ? ref.delete() : ref.set(propre(valeur))))
      .then(() => onErreur(null), (err) => { derniers.delete(cle); onErreur(err); });
    files.set(cle, suite);
  };
  const synchro = {
    // Attend la fin des écritures en cours (avant une déconnexion).
    attendre: () => Promise.allSettled([...files.values()]),
    // Marque comme déjà enregistré ce qui vient d'être chargé.
    amorcer(parametres, jetons, liste, rdvs = []) {
      if (parametres) derniers.set('p', JSON.stringify(parametres));
      if (jetons) derniers.set('j', JSON.stringify(jetons));
      for (const f of liste) derniers.set('d:' + f.id, JSON.stringify(f));
      for (const r of rdvs) derniers.set('r:' + r.id, JSON.stringify(r));
    },
    parametres: (v) => ecrire('p', racine(e).doc('parametres'), v),
    jetons: (v) => ecrire('j', racine(e).doc('jetons'), v),
    dossiers: (liste) => liste_(dossiers(e), 'd:', liste),
    rdv: (liste) => liste_(agenda(e), 'r:', liste),
  };
  // Une liste = un document par élément ; ceux qui disparaissent sont supprimés.
  function liste_(collection, prefixe, liste) {
    const ids = new Set(liste.map((x) => x.id));
    for (const x of liste) ecrire(prefixe + x.id, collection.doc(x.id), x);
    for (const cle of [...derniers.keys()]) {
      if (cle.startsWith(prefixe) && derniers.get(cle) !== null && !ids.has(cle.slice(prefixe.length))) {
        ecrire(cle, collection.doc(cle.slice(prefixe.length)), null);
      }
    }
  }
  return synchro;
}
