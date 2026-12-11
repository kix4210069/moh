// Documents que l'IA sait lire : partagé par la page (scan dans Claude) et le serveur (scan par l'API).

// Les trois documents que l'IA sait lire, et les champs qu'elle doit en sortir.
export const DOCS = {
  carteGrise: {
    label: 'Carte grise',
    hint: "Certificat d'immatriculation",
    champs: {
      immat: 'Immatriculation (A)',
      dateMec: '1ʳᵉ immatriculation (B)',
      titulaire: 'Titulaire (C.1)',
      adresse: 'Adresse (C.3)',
      marque: 'Marque (D.1)',
      modele: 'Modèle (D.3)',
      vin: 'N° VIN (E)',
    },
  },
  assurance: {
    label: "Mémo d'assurance",
    hint: 'Carte verte / attestation',
    champs: {
      compagnie: 'Compagnie',
      police: 'N° de police / contrat',
      assure: 'Assuré',
      immat: 'Immatriculation',
      debut: 'Valable du',
      fin: "Valable jusqu'au",
    },
  },
  controle: {
    label: 'Contrôle technique',
    hint: 'Procès-verbal de CT',
    champs: {
      date: 'Date du contrôle',
      echeance: 'Prochain contrôle avant',
      resultat: 'Résultat',
      km: 'Kilométrage',
      immat: 'Immatriculation',
      centre: 'Centre',
    },
  },
};

export const consigne = (types) => `Tu es l'assistant d'un atelier de vitrage automobile en France. Tu lis des photos ou scans de documents administratifs de véhicule pour préremplir un dossier de bris de glace.

Il y a ${types.length} image(s), dans cet ordre :
${types.map((t, i) => `${i + 1}. ${DOCS[t].label} (${DOCS[t].hint})`).join('\n')}

Pour chaque document, extrais exactement ces champs (chaîne vide "" si absent, illisible ou incertain — n'invente jamais) :
${types.map((t) => `- "${t}": { ${Object.entries(DOCS[t].champs).map(([k, l]) => `"${k}": ${l}`).join(', ')} }`).join('\n')}

Règles de format :
- Immatriculation au format AB-123-CD (ou l'ancien format tel quel), en majuscules.
- Dates au format AAAA-MM-JJ.
- "km" : nombre entier sans espace ni unité, sous forme de chaîne.
- "resultat" : "Favorable", "Défavorable", "Contre-visite" ou "".
- Noms et marques dans leur casse naturelle (ex. "Renault", "Jean Dupont").
- Si une image ne correspond pas au document attendu, mets "erreur" : "<explication courte>" dans son objet.

Réponds uniquement avec un objet JSON dont les clés sont ${types.map((t) => `"${t}"`).join(', ')}, par exemple :
{${types.map((t) => `"${t}": {${Object.keys(DOCS[t].champs).slice(0, 2).map((k) => `"${k}": "..."`).join(', ')}, ...}`).join(', ')}}`;
