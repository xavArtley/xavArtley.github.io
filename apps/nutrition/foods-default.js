/**
 * Base de données nutritionnelle intégrée (59 aliments par défaut, valeurs pour 100 g).
 * Schéma conservé à l'identique pour une compatibilité totale avec Firestore et localStorage.
 */

export const defaultFoodDatabase = {
    "Oeuf": { "kj": 615, "kcal": 147, "lipides": 9.9, "sat": 3.0, "glucides": 0.8, "sucre": 0.7, "fibres": 0.0, "proteines": 12.6, "sel": 0.3, "sodium": 0.1, "pct_fl": 0.0, "defaultWeight": 50, "category": "Œufs & Laitages" },
    "Saumon": { "kj": 850, "kcal": 203, "lipides": 13.0, "sat": 3.0, "glucides": 0.0, "sucre": 0.0, "fibres": 0.0, "proteines": 20.0, "sel": 0.1, "sodium": 0.04, "pct_fl": 0, "defaultWeight": 150, "category": "Poissons & Fruits de mer" },
    "Truite": { "kj": 650, "kcal": 155, "lipides": 7.0, "sat": 1.5, "glucides": 0.0, "sucre": 0.0, "fibres": 0.0, "proteines": 22.0, "sel": 0.1, "sodium": 0.04, "pct_fl": 0, "defaultWeight": 150, "category": "Poissons & Fruits de mer" },
    "Cabillaud-Aiglefin": { "kj": 350, "kcal": 84, "lipides": 0.7, "sat": 0.1, "glucides": 0.0, "sucre": 0.0, "fibres": 0.0, "proteines": 18.5, "sel": 0.2, "sodium": 0.08, "pct_fl": 0, "defaultWeight": 150, "category": "Poissons & Fruits de mer" },
    "Bar-Sar": { "kj": 450, "kcal": 107, "lipides": 2.5, "sat": 0.5, "glucides": 0.0, "sucre": 0.0, "fibres": 0.0, "proteines": 20.0, "sel": 0.2, "sodium": 0.08, "pct_fl": 0, "defaultWeight": 150, "category": "Poissons & Fruits de mer" },
    "Encornets": { "kj": 400, "kcal": 95, "lipides": 1.5, "sat": 0.4, "glucides": 1.5, "sucre": 0.0, "fibres": 0.0, "proteines": 18.0, "sel": 0.3, "sodium": 0.12, "pct_fl": 0, "defaultWeight": 150, "category": "Poissons & Fruits de mer" },
    "Thon en boîte": { "kj": 480, "kcal": 115, "lipides": 1.0, "sat": 0.3, "glucides": 0.0, "sucre": 0.0, "fibres": 0.0, "proteines": 26.0, "sel": 0.7, "sodium": 0.28, "pct_fl": 0, "defaultWeight": 140, "category": "Poissons & Fruits de mer" },
    "Maquereaux": { "kj": 1000, "kcal": 240, "lipides": 17.0, "sat": 4.0, "glucides": 0.0, "sucre": 0.0, "fibres": 0.0, "proteines": 21.0, "sel": 0.8, "sodium": 0.32, "pct_fl": 0, "defaultWeight": 90, "category": "Poissons & Fruits de mer" },
    "Sardines": { "kj": 900, "kcal": 215, "lipides": 12.0, "sat": 2.5, "glucides": 0.0, "sucre": 0.0, "fibres": 0.0, "proteines": 25.0, "sel": 0.9, "sodium": 0.36, "pct_fl": 0, "defaultWeight": 90, "category": "Poissons & Fruits de mer" },
    "Poulet (filet)": { "kj": 650, "kcal": 155, "lipides": 3.0, "sat": 0.9, "glucides": 0.0, "sucre": 0.0, "fibres": 0.0, "proteines": 30.0, "sel": 0.2, "sodium": 0.08, "pct_fl": 0, "defaultWeight": 150, "category": "Viandes" },
    "Steak Haché 5%": { "kj": 550, "kcal": 131, "lipides": 5.0, "sat": 2.0, "glucides": 0.0, "sucre": 0.0, "fibres": 0.0, "proteines": 21.0, "sel": 0.2, "sodium": 0.08, "pct_fl": 0, "defaultWeight": 125, "category": "Viandes" },
    "Jambon sans couenne": { "kj": 486, "kcal": 115, "lipides": 2.8, "sat": 1.0, "glucides": 0.5, "sucre": 0.5, "fibres": 0.0, "proteines": 22.0, "sel": 1.4, "sodium": 0.56, "pct_fl": 2.38, "defaultWeight": 40, "category": "Viandes" },
    "Flocons d'avoine": { "kj": 1402, "kcal": 355, "lipides": 7.1, "sat": 1.4, "glucides": 56.0, "sucre": 1.3, "fibres": 9.7, "proteines": 11.0, "sel": 0.02, "sodium": 0.008, "pct_fl": 0, "defaultWeight": 40, "category": "Céréales & Boulangerie" },
    "Pain au lait": { "kj": 1433, "kcal": 340, "lipides": 9.7, "sat": 2.6, "glucides": 53.0, "sucre": 11.0, "fibres": 2.1, "proteines": 9.0, "sel": 1.0, "sodium": 0.4, "pct_fl": 0.0, "defaultWeight": 35, "category": "Céréales & Boulangerie" },
    "Pain Nordique": { "kj": 1231, "kcal": 289, "lipides": 8.8, "sat": 1.0, "glucides": 37.0, "sucre": 1.0, "fibres": 9.0, "proteines": 12.0, "sel": 1.0, "sodium": 0.4, "pct_fl": 1.0, "defaultWeight": 50, "category": "Céréales & Boulangerie" },
    "Mozzarella": { "kj": 1089, "kcal": 262, "lipides": 20.0, "sat": 13.0, "glucides": 1.5, "sucre": 1.2, "fibres": 0.0, "proteines": 19.0, "sel": 0.39, "sodium": 0.156, "pct_fl": 0.0, "defaultWeight": 125, "category": "Œufs & Laitages" },
    "Fromage frais": { "kj": 307, "kcal": 73, "lipides": 3.2, "sat": 2.3, "glucides": 3.9, "sucre": 3.3, "fibres": 0.0, "proteines": 7.2, "sel": 0.09, "sodium": 0.036, "pct_fl": 0.0, "defaultWeight": 30, "category": "Œufs & Laitages" },
    "Abricot": { "kj": 197, "kcal": 47, "lipides": 0.3, "sat": 0.03, "glucides": 9.5, "sucre": 8.5, "fibres": 2.1, "proteines": 0.9, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 45, "category": "Fruits" },
    "Ananas": { "kj": 221, "kcal": 53, "lipides": 0.2, "sat": 0.01, "glucides": 11.2, "sucre": 10.0, "fibres": 1.2, "proteines": 0.4, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Fruits" },
    "Banane": { "kj": 370, "kcal": 88, "lipides": 0.3, "sat": 0.1, "glucides": 20.0, "sucre": 15.0, "fibres": 2.5, "proteines": 1.1, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 120, "category": "Fruits" },
    "Cerise": { "kj": 264, "kcal": 63, "lipides": 0.3, "sat": 0.05, "glucides": 13.0, "sucre": 12.0, "fibres": 1.5, "proteines": 1.0, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 100, "category": "Fruits" },
    "Citron": { "kj": 142, "kcal": 34, "lipides": 0.3, "sat": 0.04, "glucides": 2.5, "sucre": 2.5, "fibres": 1.0, "proteines": 0.8, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 50, "category": "Fruits" },
    "Fraise": { "kj": 142, "kcal": 34, "lipides": 0.3, "sat": 0.03, "glucides": 5.7, "sucre": 5.1, "fibres": 2.0, "proteines": 0.7, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Fruits" },
    "Framboise": { "kj": 173, "kcal": 41, "lipides": 0.5, "sat": 0.02, "glucides": 5.4, "sucre": 4.4, "fibres": 6.7, "proteines": 1.2, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 125, "category": "Fruits" },
    "Kiwi": { "kj": 251, "kcal": 60, "lipides": 0.5, "sat": 0.03, "glucides": 11.0, "sucre": 9.0, "fibres": 2.8, "proteines": 1.1, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 100, "category": "Fruits" },
    "Mandarine": { "kj": 193, "kcal": 46, "lipides": 0.2, "sat": 0.03, "glucides": 9.0, "sucre": 9.0, "fibres": 1.8, "proteines": 0.8, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 70, "category": "Fruits" },
    "Melon": { "kj": 146, "kcal": 35, "lipides": 0.2, "sat": 0.05, "glucides": 7.5, "sucre": 7.5, "fibres": 0.8, "proteines": 0.7, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Fruits" },
    "Orange": { "kj": 190, "kcal": 45, "lipides": 0.2, "sat": 0.03, "glucides": 8.5, "sucre": 8.5, "fibres": 2.2, "proteines": 0.9, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Fruits" },
    "Pêche": { "kj": 185, "kcal": 44, "lipides": 0.2, "sat": 0.03, "glucides": 9.5, "sucre": 8.4, "fibres": 1.8, "proteines": 0.8, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Fruits" },
    "Poire": { "kj": 223, "kcal": 53, "lipides": 0.2, "sat": 0.02, "glucides": 11.5, "sucre": 10.1, "fibres": 2.8, "proteines": 0.4, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Fruits" },
    "Pomme": { "kj": 218, "kcal": 52, "lipides": 0.2, "sat": 0.03, "glucides": 11.6, "sucre": 10.4, "fibres": 2.4, "proteines": 0.3, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Fruits" },
    "Asperge": { "kj": 105, "kcal": 25, "lipides": 0.2, "sat": 0.05, "glucides": 2.5, "sucre": 1.5, "fibres": 2.0, "proteines": 2.2, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumes" },
    "Aubergine": { "kj": 100, "kcal": 24, "lipides": 0.2, "sat": 0.03, "glucides": 3.5, "sucre": 2.5, "fibres": 2.5, "proteines": 1.0, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumes" },
    "Brocoli": { "kj": 138, "kcal": 33, "lipides": 0.4, "sat": 0.05, "glucides": 2.5, "sucre": 1.5, "fibres": 3.0, "proteines": 2.8, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumes" },
    "Carotte": { "kj": 160, "kcal": 38, "lipides": 0.2, "sat": 0.04, "glucides": 7.0, "sucre": 6.0, "fibres": 3.0, "proteines": 0.8, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumes" },
    "Chou-fleur": { "kj": 105, "kcal": 25, "lipides": 0.3, "sat": 0.05, "glucides": 2.5, "sucre": 2.0, "fibres": 2.5, "proteines": 2.0, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumes" },
    "Courgette": { "kj": 67, "kcal": 16, "lipides": 0.2, "sat": 0.05, "glucides": 2.0, "sucre": 1.5, "fibres": 1.2, "proteines": 1.0, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumes" },
    "Epinard": { "kj": 100, "kcal": 24, "lipides": 0.3, "sat": 0.05, "glucides": 1.5, "sucre": 0.5, "fibres": 2.5, "proteines": 2.5, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumes" },
    "Haricot vert": { "kj": 130, "kcal": 31, "lipides": 0.2, "sat": 0.04, "glucides": 4.0, "sucre": 1.5, "fibres": 3.0, "proteines": 1.8, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumes" },
    "Poivron": { "kj": 117, "kcal": 28, "lipides": 0.2, "sat": 0.03, "glucides": 4.5, "sucre": 4.0, "fibres": 1.5, "proteines": 0.9, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumes" },
    "Tomate": { "kj": 75, "kcal": 18, "lipides": 0.2, "sat": 0.03, "glucides": 3.0, "sucre": 2.5, "fibres": 1.2, "proteines": 0.9, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 120, "category": "Légumes" },
    "Lentilles": { "kj": 480, "kcal": 115, "lipides": 0.4, "sat": 0.1, "glucides": 20.0, "sucre": 0.8, "fibres": 8.0, "proteines": 9.0, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumineuses" },
    "Pois chiches": { "kj": 670, "kcal": 160, "lipides": 2.6, "sat": 0.3, "glucides": 21.0, "sucre": 0.5, "fibres": 7.0, "proteines": 8.5, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumineuses" },
    "Haricots rouges": { "kj": 530, "kcal": 127, "lipides": 0.5, "sat": 0.1, "glucides": 22.0, "sucre": 0.3, "fibres": 7.5, "proteines": 8.5, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 150, "category": "Légumineuses" },
    "Pâtes Blanches": { "kj": 630, "kcal": 150, "lipides": 1.5, "sat": 0.3, "glucides": 30.0, "sucre": 0.5, "fibres": 1.5, "proteines": 5.0, "sel": 0.0, "sodium": 0.0, "pct_fl": 0, "defaultWeight": 200, "category": "Féculents" },
    "Pâtes complètes": { "kj": 600, "kcal": 143, "lipides": 1.8, "sat": 0.3, "glucides": 26.0, "sucre": 0.5, "fibres": 4.0, "proteines": 6.0, "sel": 0.0, "sodium": 0.0, "pct_fl": 0, "defaultWeight": 200, "category": "Féculents" },
    "Riz complet": { "kj": 480, "kcal": 115, "lipides": 0.9, "sat": 0.2, "glucides": 23.0, "sucre": 0.2, "fibres": 1.5, "proteines": 2.5, "sel": 0.0, "sodium": 0.0, "pct_fl": 0, "defaultWeight": 150, "category": "Féculents" },
    "Riz Basmati": { "kj": 570, "kcal": 136, "lipides": 0.5, "sat": 0.1, "glucides": 29.0, "sucre": 0.1, "fibres": 1.0, "proteines": 2.7, "sel": 0.0, "sodium": 0.0, "pct_fl": 0, "defaultWeight": 150, "category": "Féculents" },
    "Pomme de terre": { "kj": 360, "kcal": 86, "lipides": 0.1, "sat": 0.0, "glucides": 19.0, "sucre": 1.0, "fibres": 2.2, "proteines": 2.0, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 200, "category": "Féculents" },
    "Patate douce": { "kj": 390, "kcal": 93, "lipides": 0.2, "sat": 0.0, "glucides": 20.0, "sucre": 4.0, "fibres": 3.0, "proteines": 1.6, "sel": 0.0, "sodium": 0.0, "pct_fl": 100, "defaultWeight": 200, "category": "Féculents" },
    "Quinoa": { "kj": 500, "kcal": 120, "lipides": 1.9, "sat": 0.2, "glucides": 21.0, "sucre": 0.5, "fibres": 2.8, "proteines": 4.4, "sel": 0.0, "sodium": 0.0, "pct_fl": 0, "defaultWeight": 150, "category": "Féculents" },
    "Amandes": { "kj": 2634, "kcal": 637, "lipides": 55.0, "sat": 4.2, "glucides": 5.4, "sucre": 4.5, "fibres": 9.3, "proteines": 25.0, "sel": 0.0, "sodium": 0.0, "pct_fl": 0.0, "defaultWeight": 30, "category": "Oléagineux" },
    "Noix de cajou": { "kj": 2598, "kcal": 621, "lipides": 47.0, "sat": 8.7, "glucides": 25.0, "sucre": 6.2, "fibres": 4.5, "proteines": 21.0, "sel": 0.02, "sodium": 0.008, "pct_fl": 0.0, "defaultWeight": 30, "category": "Oléagineux" },
    "Pistaches": { "kj": 2618, "kcal": 636, "lipides": 54.0, "sat": 9.2, "glucides": 11.0, "sucre": 6.1, "fibres": 7.4, "proteines": 22.0, "sel": 0.009, "sodium": 0.0036, "pct_fl": 0.0, "defaultWeight": 30, "category": "Oléagineux" },
    "Houmous": { "kj": 1306, "kcal": 317, "lipides": 26.8, "sat": 2.6, "glucides": 8.7, "sucre": 0.1, "fibres": 6.15, "proteines": 6.9, "sel": 1.16, "sodium": 0.464, "pct_fl": 48.0, "defaultWeight": 30, "category": "Snacks & Divers" },
    "Tarama": { "kj": 2328, "kcal": 503, "lipides": 58.0, "sat": 4.1, "glucides": 5.8, "sucre": 0.1, "fibres": 0.4, "proteines": 4.7, "sel": 0.78, "sodium": 0.312, "pct_fl": 4.5, "defaultWeight": 30, "category": "Snacks & Divers" },
    "Cacahuètes": { "kj": 2632, "kcal": 654, "lipides": 50.0, "sat": 9.4, "glucides": 17.0, "sucre": 5.7, "fibres": 7.5, "proteines": 29.0, "sel": 0.05, "sodium": 0.02, "pct_fl": 0.05, "defaultWeight": 30, "category": "Oléagineux" },
    "Chocolat 85%": { "kj": 2486, "kcal": 601, "lipides": 49.0, "sat": 30.0, "glucides": 22.0, "sucre": 13.0, "fibres": 14.0, "proteines": 11.0, "sel": 0.0, "sodium": 0.0, "pct_fl": 0.0, "defaultWeight": 10, "category": "Snacks & Divers" },
    "Chocolat 90%": { "kj": 2603, "kcal": 630, "lipides": 54.0, "sat": 33.0, "glucides": 17.0, "sucre": 9.5, "fibres": 14.0, "proteines": 12.0, "sel": 0.01, "sodium": 0.008, "pct_fl": 0.0, "defaultWeight": 10, "category": "Snacks & Divers" }
};

export const categoryList = [
    "Céréales & Boulangerie",
    "Fruits",
    "Féculents",
    "Légumes",
    "Légumineuses",
    "Oléagineux",
    "Poissons & Fruits de mer",
    "Snacks & Divers",
    "Viandes",
    "Œufs & Laitages",
    "Personnalisé"
];

export const mealNames = [
    "Petit-déjeuner",
    "Déjeuner",
    "Collation",
    "Dîner"
];

export const RUNNING_PHASES = {
    maintien: {
        id: "maintien",
        label: "Maintien",
        shortLabel: "Maintien",
        description: "Entraînement régulier, équilibre énergétique.",
        kcalPerKg: 32,
        carbsPerKg: 4.0,
        protPerKg: 1.4,
        fatPerKg: 1.0,
        fiberMax: null
    },
    charge: {
        id: "charge",
        label: "Semaine de charge",
        shortLabel: "Charge",
        description: "Volume élevé et séances intenses : apports glucidiques et protéiques renforcés.",
        kcalPerKg: 42,
        carbsPerKg: 6.5,
        protPerKg: 1.6,
        fatPerKg: 1.0,
        fiberMax: null
    },
    affutage: {
        id: "affutage",
        label: "Affûtage (J-14 → J-4)",
        shortLabel: "Affûtage",
        description: "Réduction du volume avant objectif : maintien du glycogène sans excès calorique.",
        kcalPerKg: 35,
        carbsPerKg: 5.0,
        protPerKg: 1.5,
        fatPerKg: 0.9,
        fiberMax: null
    },
    surcharge: {
        id: "surcharge",
        label: "Surcharge glucidique (J-3 → J-1)",
        shortLabel: "Surcharge",
        description: "Saturation des réserves de glycogène pré-course : glucides très élevés, lipides et fibres modérés (< 20 g).",
        kcalPerKg: 45,
        carbsPerKg: 8.5,
        protPerKg: 1.4,
        fatPerKg: 0.6,
        fiberMax: 20
    },
    custom: {
        id: "custom",
        label: "Personnalisé",
        shortLabel: "Perso",
        description: "Définissez librement vos ratios par kg de poids corporel.",
        kcalPerKg: 36,
        carbsPerKg: 5.5,
        protPerKg: 1.5,
        fatPerKg: 0.9,
        fiberMax: null
    }
};
