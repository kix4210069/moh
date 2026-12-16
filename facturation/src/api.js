// Dialogue avec le serveur de l'application (version avec comptes email + mot de passe).
// Le cookie de session est HttpOnly : le code de la page ne peut ni le lire ni le voler.

export const SERVEUR = import.meta.env.VITE_SERVEUR === '1';

async function appel(methode, chemin, corps, signal) {
  const r = await fetch(chemin, {
    method: methode,
    signal,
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
  // Discussion avec le gestionnaire
  messages: (dossier) => appel('GET', `/api/messages/${encodeURIComponent(dossier)}`).then((d) => d.messages),
  envoyerMessage: (dossier, texte) => appel('POST', `/api/messages/${encodeURIComponent(dossier)}`, { texte }).then((d) => d.messages),
  notifications: (depuis) => appel('GET', `/api/notifications?depuis=${depuis || 0}`),
  // Google Agenda
  google: {
    etat: () => appel('GET', '/api/google'),
    connecter: () => { location.href = '/api/google/connexion'; },
    deconnecter: () => appel('DELETE', '/api/google'),
    evenements: (debut, fin) =>
      appel('GET', `/api/google/evenements?debut=${encodeURIComponent(debut)}&fin=${encodeURIComponent(fin)}`).then((d) => d.evenements),
  },
  // Jetons et paiement
  jetons: () => appel('GET', '/api/jetons'),
  payer: (formule, qte) => appel('POST', '/api/paiement', { formule, qte }),
  confirmerPaiement: (session) => appel('GET', `/api/paiement/${encodeURIComponent(session)}`),
  // Espace gestionnaire
  gestion: {
    garages: () => appel('GET', '/api/gestion/garages').then((d) => d.garages),
    garage: (id) => appel('GET', `/api/gestion/garages/${encodeURIComponent(id)}`),
    jetons: (id, formule, qte, motif) => appel('POST', `/api/gestion/garages/${encodeURIComponent(id)}/jetons`, { formule, qte, motif }).then((d) => d.jetons),
    bloquer: (id, bloque) => appel('POST', `/api/gestion/garages/${encodeURIComponent(id)}/bloquer`, { bloque }),
    ventes: () => appel('GET', '/api/gestion/ventes'),
    dossiers: () => appel('GET', '/api/gestion/dossiers').then((d) => d.dossiers),
    dossier: (compte, id) => appel('GET', `/api/gestion/dossiers/${encodeURIComponent(compte)}/${encodeURIComponent(id)}`),
    envoyer: (compte, id, texte) => appel('POST', `/api/gestion/dossiers/${encodeURIComponent(compte)}/${encodeURIComponent(id)}/messages`, { texte }).then((d) => d.messages),
    etape: (compte, id, etape) => appel('POST', `/api/gestion/dossiers/${encodeURIComponent(compte)}/${encodeURIComponent(id)}/etape`, { etape }),
  },
  scanDisponible: () => appel('GET', '/api/scan').then((d) => d.actif),
  // documents : [{ type: 'carteGrise' | 'assurance' | 'controle', file }]
  async scanner(documents, signal) {
    const prets = await Promise.all(documents.map(async (d) => ({ type: d.type, ...(await preparer(d.file)) })));
    return (await appel('POST', '/api/scan', { documents: prets }, signal)).resultat;
  },
};

const base64 = (blob) =>
  new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1]);
    r.onerror = ko;
    r.readAsDataURL(blob);
  });

// Les photos de téléphone sont réduites (1600 px max, JPEG) avant l'envoi ; un PDF part tel quel.
async function preparer(file) {
  if (file.type === 'application/pdf') {
    if (file.size > 8 * 1024 * 1024) throw new Error('Ce PDF dépasse 8 Mo : envoyez une photo ou un PDF plus léger.');
    return { media_type: 'application/pdf', data: await base64(file) };
  }
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
  return { media_type: 'image/jpeg', data: await base64(blob) };
}

// Même forme que l'espace Claude ({ db, id }) pour réutiliser la synchronisation (creerSynchro).
export function espaceServeur(compte) {
  const docEspace = (k) => ({ set: (v) => appel('PUT', `/api/espace/${k}`, v), delete: () => Promise.resolve() });
  const docListe = (route) => (k) => ({
    set: (v) => appel('PUT', `/api/${route}/${encodeURIComponent(k)}`, v),
    delete: () => appel('DELETE', `/api/${route}/${encodeURIComponent(k)}`),
  });
  const docDossier = docListe('dossiers');
  const docRdv = docListe('rdv');
  return {
    id: compte.id,
    db: {
      collection: (chemin) => ({
        doc: (k) => (chemin.endsWith('/lists/dossiers') ? docDossier(k) : chemin.endsWith('/lists/rdv') ? docRdv(k) : docEspace(k)),
      }),
    },
  };
}
