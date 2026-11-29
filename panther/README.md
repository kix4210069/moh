# Lime Pare-Brise — site statique

Site aux couleurs de **Lime Pare-Brise** (logo, vert lime `#A2D607`, noir, blanc),
construit sur la structure du site https://www.pantherparebrise.fr.

## Coordonnées

Téléphone **06 77 12 57 62**, e-mail **contact@limeparebrise.fr** (toutes les pages).

## À remplacer avant toute mise en ligne

Ces éléments viennent encore de l'ancien site et ne sont **pas** les vôtres :

- (adresses des ateliers retirées : seules les villes sont indiquées)
- chiffres et promesses : 10 ateliers, 120 techniciens, 295 villes, garanties, délais,
  conditions détaillées de l'offre 200 € + franchise (CGV) ;
- pages légales (mentions légales, CGV, confidentialité, recrutement, franchise) ;
- textes du blog et des pages.

Offre : **200 € offerts + franchise offerte** (les deux avantages cumulés), sur toutes les pages.

Parrainage : section `#parrainage` sur l'accueil (100 € par parrainage signé), liée depuis le menu « En savoir plus » et le pied de page.

La mascotte est une scène animée (citron Lime et éclats de verre, `assets/img/scene-*.png`, animations CSS en fin de `style.css`). La galerie photo de
l'ancienne enseigne a été retirée ; les deux
affiches ont été remplacées par un visuel Lime (`assets/img/scene-*.jpg`).

---

## Origine : copie statique

Reproduction de https://www.pantherparebrise.fr : page d'accueil et les 129 pages
liées depuis l'accueil (prestations, offre, rendez-vous, contact, FAQ, blog, villes,
marques, régions, pages légales). Le design, les couleurs, les polices (Archivo,
Manrope), les espacements et le responsive sont ceux du site d'origine.

## Lancer

```bash
cd panther
python3 -m http.server 8000
# puis http://localhost:8000
```

On peut aussi ouvrir `index.html` directement : tous les liens sont relatifs.

## Ce qui diffère de l'original

- **Aucun traceur** : Google Tag Manager, Google Analytics, Cloudflare Insights et le
  bandeau cookies sont retirés. Le lien « Cookies » du pied de page renvoie vers la
  politique de confidentialité.
- **JavaScript réécrit** (`assets/js/main.js`) : menu mobile, sous-menus,
  apparitions au défilement, recherche de ville, vérification de plaque, formatage
  plaque/téléphone, validation des formulaires.
- **Formulaires en mode démonstration** : la saisie est validée, puis le message de
  confirmation s'affiche. **Rien n'est envoyé.** Pour recevoir les demandes,
  branchez un service (Formspree, Netlify Forms, API…) dans la partie
  « Formulaires » de `main.js`.
- Les fausses notifications « X a pris rendez-vous » sont supprimées.
- Les liens vers des pages non copiées (autres villes, marques, départements,
  articles) mènent à la page de liste correspondante (Villes, Marques, Régions,
  Blog…).
- Corrections : le menu mobile est désormais affiché sur toute la hauteur (sur
  l'original, le `backdrop-filter` de l'en-tête le limitait à 60 px), et la page
  ne déborde plus horizontalement sur mobile.

## Vérifications

```bash
python3 outils/check.py .                      # liens, ancres et boutons
node outils/test.js http://127.0.0.1:8000/ /tmp # tests d'interaction (Playwright)
```
