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
