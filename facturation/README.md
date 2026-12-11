# Facturation Bris de Glace

Application React (Vite + Tailwind + framer-motion + lucide-react) pour facturer
les interventions de vitrage automobile.

![Aperçu](apercu-dashboard.png)

## Fonctions
- Tableau de bord avec cartes `StatsCard` animées (CA TTC, factures, clients, impayés)
- Création / modification de factures : client, véhicule (immatriculation), assurance
  (compagnie, n° police, n° sinistre, franchise), lignes de prestations avec catalogue
- Calcul automatique HT / TVA 20 % / TTC, franchise client et part assurance
- Statuts : brouillon, envoyée, payée — recherche et filtre
- Aperçu facture imprimable (Imprimer / PDF)
- Sauvegarde locale dans le navigateur (localStorage)

## Lancer
```bash
cd facturation
npm install
npm run dev
```

## Personnaliser
- Coordonnées de l'entreprise, catalogue et prix : `src/data.js`
- Composant carte statistique : `src/components/StatsCard.jsx`

## Scan IA des documents

Dans un nouveau dossier, le bloc « Scanner les documents » accepte une photo de la **carte grise**, du **mémo d'assurance** et du **contrôle technique**. Claude lit les images, extrait immatriculation, VIN, titulaire, compagnie, n° de police, validité, date/échéance/résultat du CT et kilométrage ; l'utilisateur vérifie puis clique « Appliquer au dossier ». Des alertes signalent des plaques qui ne concordent pas, une assurance expirée ou un CT dépassé. L'analyse fonctionne quand l'app est ouverte dans Claude (capability `sample` avec images).

## Cession de créance

Quand un dossier passe au statut **« Travaux autorisés »** (ou au-delà), le bouton « Cession » apparaît dans « Mes dossiers ». Il ouvre trois pages imprimables, remplies avec les données du dossier et de l'atelier : l'acte de cession de créance (art. 1321 à 1326 du Code civil), la notification au débiteur (art. 1324) et la convention. Le client et l'atelier signent à l'écran ; l'acte enregistre l'horodatage et une empreinte SHA-256 du contenu. Si le dossier est modifié après la signature, l'app le signale et propose de faire signer à nouveau.

## Un espace par client

Ouverte dans Claude, l'application donne à chaque personne connectée son propre espace privé (base de l'artefact, chemin `data/users/<id>/`) : paramètres, logo et couleurs, jetons et dossiers. Au premier passage, un écran d'accueil demande le nom de l'entreprise et le logo, et l'espace prend aussitôt les couleurs du logo. Hors de Claude, l'app garde ses données dans le navigateur comme avant.

## Version en ligne avec comptes (email + mot de passe)

`server/serveur.js` sert l'application et gère des comptes clients sécurisés :

- inscription / connexion par email et mot de passe (10 caractères minimum), mots de passe hachés avec scrypt et sel unique ;
- session dans un cookie `HttpOnly`, `SameSite=Lax`, `Secure` en production (préfixe `__Host-`), jeton de 256 bits dont seule l'empreinte est stockée ;
- blocage 15 min après 5 essais ratés sur un compte (20 par adresse IP), même message d'erreur que l'email existe ou non ;
- protection CSRF (en-tête obligatoire), en-têtes de sécurité (CSP, HSTS, X-Frame-Options) ;
- « mot de passe oublié » par lien email à usage unique valable 1 h ; changer de mot de passe déconnecte les autres appareils ;
- chaque client ne lit et n'écrit que son propre espace (paramètres, logo et couleurs, jetons, dossiers).

En local :

```bash
npm install
npm run build:serveur
npm run serveur        # http://localhost:3000 — les liens « mot de passe oublié » s'affichent dans la console
```

En production : un hébergeur Node avec disque persistant (Render, Railway, VPS…), HTTPS obligatoire, variables d'environnement de `.env.exemple`, commande de démarrage `npm run demarrer`. Sauvegarder régulièrement le fichier SQLite.

### Scan IA sur la version serveur

Avec `ANTHROPIC_API_KEY` défini, le serveur lit les documents (photos ou PDF) avec Claude Opus 5.5 (`POST /api/scan`) : la consigne et le format de réponse (JSON imposé par un schéma) sont fixés côté serveur, chaque compte est limité à 30 analyses par heure, les photos sont réduites à 1600 px avant l'envoi. En cas de refus du modèle, l'API relance automatiquement sur un modèle de repli (`fallbacks: "default"`). Sans clé, le bloc de scan indique qu'il n'est pas activé et le dossier se remplit à la main.
