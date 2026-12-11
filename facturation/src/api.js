// Dialogue avec le serveur de l'application (version avec comptes email + mot de passe).
// Le cookie de session est HttpOnly : le code de la page ne peut ni le lire ni le voler.

export const SERVEUR = import.meta.env.VITE_SERVEUR === '1';

async function appel(methode, chemin, corps) {
  const r = await fetch(chemin, {
    method: methode,
    credentials: 'same-origin',
    headers: { 'X-Requested-With': 'facturation', ...(corps !== undefined && { 'Content-Type': 'application/json' }) },
    body: corps !== undefined ? JSON.stringify(corps) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(data.erreur || 'Le serveur ne répond pas correctement.');
    err.status = r.status;
    throw err;
  }
  return data;
}

export const api = {
  async moi() {
    try {
      return (await appel('GET', '/api/moi')).compte;
    } catch (e) {
      if (e.status === 401) return null;
      throw e;
    }
  },
  connexion: (email, motDePasse) => appel('POST', '/api/connexion', { email, motDePasse }).then((d) => d.compte),
  inscription: (email, motDePasse) => appel('POST', '/api/inscription', { email, motDePasse }).then((d) => d.compte),
  deconnexion: () => appel('POST', '/api/deconnexion', {}),
  oubli: (email) => appel('POST', '/api/mot-de-passe-oublie', { email }),
  reinitialiser: (jeton, nouveau) => appel('POST', '/api/reinitialiser', { jeton, nouveau }),
  changerMotDePasse: (ancien, nouveau) => appel('POST', '/api/mot-de-passe', { ancien, nouveau }),
  chargerEspace: () => appel('GET', '/api/espace'),
};

// Même forme que l'espace Claude ({ db, id }) pour réutiliser la synchronisation (creerSynchro).
export function espaceServeur(compte) {
  const docEspace = (k) => ({ set: (v) => appel('PUT', `/api/espace/${k}`, v), delete: () => Promise.resolve() });
  const docDossier = (k) => ({
    set: (v) => appel('PUT', `/api/dossiers/${encodeURIComponent(k)}`, v),
    delete: () => appel('DELETE', `/api/dossiers/${encodeURIComponent(k)}`),
  });
  return {
    id: compte.id,
    db: { collection: (chemin) => ({ doc: (k) => (chemin.endsWith('/lists/dossiers') ? docDossier(k) : docEspace(k)) }) },
  };
}
