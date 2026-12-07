# MaxiKits — reproduction statique

Reproduction de la boutique **maxikits.com** (design, mise en page, couleurs, espacements et parcours d'achat), en HTML/CSS/JS pur, sans build.

## Pages

| Fichier | Contenu |
| --- | --- |
| `index.html` | Accueil : slider (3 visuels desktop/mobile), bannières Vestes & Training, carrousels « Maillots les plus vendus 🔥 » et « Les nouveautés 🤩 », tuiles NBA/NHL/Cadeaux/Box, réassurance, bannière « Tous les maillots », footer |
| `boutique.html` | Catalogue : `?cat=<slug>` (toutes les catégories du méga-menu), `?q=<recherche>`, tri, filtres |
| `produit.html?id=<slug>` | Fiche produit : galerie + zoom, taille, guide des tailles, flocage (nom haut / numéro / nom bas), badges, quantité, onglets, produits similaires |
| `panier.html` | Panier : quantités, suppression, offre maillots, code promo (`MAXI10`, `BIENVENUE`), barre livraison gratuite |
| `commande.html` | Commande : formulaire validé, livraison standard/express, paiement, confirmation |
| `compte.html` | Connexion / inscription / historique des commandes |
| `page.html?p=…` | FAQ, suivi de commande, affiliation, confidentialité, CGV, livraison, mentions légales, refund policy |

## Fonctionnalités

- Header noir avec méga-menus Football / NBA / NHL / Accessoires (au survol), menu mobile en accordéon
- Recherche instantanée (panneau plein écran)
- Mini-panier latéral, compteur, panier sauvegardé (`localStorage`)
- Offre « 3 achetés = +1 offert / 4 achetés = +2 offerts » appliquée automatiquement aux maillots
- Livraison gratuite dès 74,99 €
- Sélecteurs de langue et de devise (EUR, USD, GBP, INR, QAR, SAR) avec conversion des prix
- Responsive : desktop 6 produits par ligne, tablette 4, mobile 2 (défilement tactile)

## Fichiers

```
css/style.css   styles + responsive (police Exo, noir, bleu #34C7FF, gris #484F56)
js/data.js      catalogue (21 produits du site d'origine) + menus
js/app.js       header/footer, panier, recherche, devises, pages
images/         logos, bannières, pictos, photos produits (webp)
```

## Lancer

Ouvrir `index.html` dans un navigateur, ou :

```bash
cd maxikits && python3 -m http.server 8000
```
