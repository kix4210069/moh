# Mettre l'application en ligne (Render)

Ce guide met en ligne la version avec comptes (email + mot de passe) sur **Render**, un hébergeur qui se branche
directement sur GitHub. Comptez environ 20 minutes. Les prix et les noms de menus sont donnés à titre indicatif :
vérifiez-les sur render.com au moment de souscrire.

## Ce qu'il vous faut

- le compte GitHub qui contient le dépôt `moh` ;
- une carte bancaire pour Render (l'offre gratuite efface les données à chaque redémarrage : il faut une offre payante
  avec disque, de l'ordre de 7 $ par mois plus quelques centimes pour le disque) ;
- facultatif : une clé API Claude (scan des documents) et un compte d'envoi d'emails (mot de passe oublié).

## 1. Créer le service

1. Créez un compte sur **render.com** en choisissant « Se connecter avec GitHub », et autorisez l'accès au dépôt `moh`.
2. Cliquez sur **New +** puis **Web Service**, et choisissez le dépôt `moh`.
3. Remplissez :

| Champ | Valeur |
|---|---|
| Name | `facturation` (ou le nom de votre choix : il donne l'adresse `facturation.onrender.com`) |
| Region | Frankfurt (EU Central), la plus proche de la France |
| Branch | `claude/zealous-edison-t1w9qo` (ou `main` une fois le travail fusionné) |
| Root Directory | `facturation` |
| Runtime | Node |
| Build Command | `npm ci --include=dev && npm run build:serveur` |
| Start Command | `node server/serveur.js` |
| Instance Type | Starter (ou plus) : l'offre gratuite ne permet pas de disque |

4. Dans **Advanced**, réglez **Health Check Path** sur `/sante`.

## 2. Ajouter le disque (indispensable)

Toujours dans **Advanced** (ou plus tard dans l'onglet **Disks** du service) : **Add Disk**.

| Champ | Valeur |
|---|---|
| Name | `donnees` |
| Mount Path | `/var/data` |
| Size | 1 Go suffit pour commencer |

Sans disque, comptes et dossiers disparaissent à chaque mise à jour.

## 3. Variables d'environnement

Dans **Environment** (ou **Advanced → Add Environment Variable**) :

| Clé | Valeur |
|---|---|
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1` |
| `BASE_DONNEES` | `/var/data/facturation.sqlite` |
| `URL_APP` | l'adresse publique, par ex. `https://facturation.onrender.com` (ou votre domaine) |
| `ANTHROPIC_API_KEY` | votre clé API Claude (scan des documents) — facultatif |
| `GESTIONNAIRES` | les emails de votre équipe (séparés par des virgules). Ces comptes ont l'**espace interne** : Dossiers reçus (tous les garages), Garages, Ventes, Agenda |
| `ADMIN_MOT_DE_PASSE` | mot de passe de départ des comptes de l'équipe (12 caractères min.), créés automatiquement au démarrage. Changez-le ensuite dans Paramètres |
| `JETONS_OFFERTS` | jetons offerts aux nouveaux garages, ex. `simple:2,complet:1` — facultatif |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | connexion Google Agenda (voir ci-dessous) — facultatif |
| `NOM_GESTIONNAIRE` | nom affiché aux garages sur vos messages, ex. `Lime Pare-Brise` |
| `SMTP_HOTE`, `SMTP_PORT`, `SMTP_UTILISATEUR`, `SMTP_MOT_DE_PASSE`, `SMTP_EXPEDITEUR` | votre service d'emails — facultatif |

Ne mettez jamais ces valeurs dans GitHub : elles restent uniquement dans Render.

Cliquez sur **Create Web Service**. Le premier déploiement prend quelques minutes ; quand le journal affiche
« Facturation en ligne sur … », ouvrez l'adresse : l'écran de connexion apparaît.

## 4. Vérifier

1. Créez votre propre compte, déposez votre logo : l'espace prend vos couleurs.
2. Créez un dossier, puis rechargez la page : il doit toujours être là.
3. Dans Render, cliquez sur **Manual Deploy → Deploy latest commit**, puis reconnectez-vous : vos données doivent
   être conservées (preuve que le disque fonctionne).

## 5. Options

### Scan des documents (clé API Claude)

1. Créez un compte sur **platform.claude.com** (distinct de l'abonnement Claude habituel).
2. Ajoutez du crédit (Billing), puis créez une clé (API Keys).
3. Collez-la dans `ANTHROPIC_API_KEY` sur Render. Le service redémarre tout seul.

Coût indicatif : quelques centimes par analyse. Vous pouvez fixer une limite de dépense mensuelle dans la console Claude.

### Emails « mot de passe oublié »

N'importe quel service SMTP convient (Brevo, Mailjet, OVH, Google Workspace…). Exemple avec Brevo (offre gratuite) :
créez un compte, validez votre adresse d'expéditeur, puis dans **SMTP & API** créez une clé SMTP et reportez sur Render
l'hôte (`smtp-relay.brevo.com`), le port (`587`), l'identifiant et la clé SMTP. Pour `SMTP_EXPEDITEUR`, utilisez
l'adresse validée, par ex. `Facturation <contact@votre-domaine.fr>`.

Sans configuration SMTP, le lien de réinitialisation n'est pas envoyé : il apparaît seulement dans les journaux (Logs)
du service Render.

### Votre propre adresse (ex. `app.mon-atelier.fr`)

Dans l'onglet **Settings → Custom Domains** du service, ajoutez le domaine, puis créez chez votre registraire
(OVH, Gandi…) l'enregistrement DNS (CNAME) indiqué par Render. Le certificat HTTPS est fourni automatiquement.
Pensez à mettre à jour `URL_APP`.

## 6. Mises à jour et sauvegardes

- **Mises à jour :** chaque nouveau commit poussé sur la branche choisie redéploie l'application automatiquement
  (Auto-Deploy). Avec un disque, le service est brièvement indisponible pendant le redémarrage.
- **Sauvegardes :** toutes les données (comptes, dossiers) sont dans le fichier `/var/data/facturation.sqlite`.
  Vérifiez dans l'onglet **Disks** si des instantanés automatiques sont proposés, et faites en plus une copie
  régulière du fichier (onglet **Shell** du service, ou demandez-moi un bouton d'export).

## En cas de problème

| Symptôme | Cause probable |
|---|---|
| Le build échoue sur `vite: not found` | la commande de build n'a pas `--include=dev` |
| Les données disparaissent après une mise à jour | pas de disque, ou `BASE_DONNEES` ne pointe pas dans `/var/data` |
| Connexion impossible, on revient toujours à l'écran de connexion | site ouvert en `http://` au lieu de `https://` (les cookies sécurisés exigent HTTPS) |
| « Le scan IA n'est pas encore activé » | `ANTHROPIC_API_KEY` manquante |
| « mal configuré (clé API refusée) » | clé API Claude invalide ou sans crédit |


## Connexion Google Agenda (facultatif)

Une fois activée, chaque garage clique sur **Agenda → Se connecter avec Google**. Ses poses et rendez-vous sont alors ajoutés, modifiés et supprimés automatiquement dans son Google Agenda (et donc sur son téléphone). Ses événements Google personnels s'affichent aussi dans l'agenda de l'application, en pointillés.

1. Allez sur https://console.cloud.google.com, créez un projet (ex. « Facturation »).
2. **API et services → Bibliothèque** : activez **Google Calendar API**.
3. **API et services → Écran de consentement OAuth** : type « Externe », nom de l'application, votre email. Ajoutez le champ d'application `.../auth/calendar.events`.
   Tant que l'application est « En test », seuls les comptes Google ajoutés comme **utilisateurs test** peuvent se connecter (100 maximum). Pour l'ouvrir à tous les garages, demandez la **validation** de l'application à Google (quelques jours, une page de règles de confidentialité est demandée).
4. **API et services → Identifiants → Créer des identifiants → ID client OAuth**, type **Application Web**.
   URI de redirection autorisé : `https://votre-adresse/api/google/retour` (ex. `https://facturation-xxxx.onrender.com/api/google/retour`, ou votre domaine).
5. Copiez l'ID client et le code secret dans `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` sur Render.
6. Facultatif : `CLE_CHIFFREMENT` (64 caractères hexadécimaux, ex. généré par `openssl rand -hex 32`) pour chiffrer les accès Google en base. Sans elle, une clé est créée dans le disque `/var/data`.
