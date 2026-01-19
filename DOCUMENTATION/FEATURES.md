# 📋 Liste des Fonctionnalités - Ultimate Printer V3

## Vue d'ensemble

Ultimate Printer V3 est une extension Google Apps Script permettant de générer des documents personnalisés (enveloppes, étiquettes, courriers) à partir de données Google Sheets.

---

## ✅ Fonctionnalités Implémentées

### 🏠 Onglet Accueil

| Fonctionnalité | Description | Status |
|----------------|-------------|--------|
| Détection de contexte | Affiche le nom du fichier connecté | ✅ |
| Sélection de template | Dropdown des 15 derniers Google Docs | ✅ |
| Auto-Discovery | Détecte les balises `{{...}}` dans le template | ✅ |
| Aperçu PDF | Prévisualisation du résultat avec la 1ère ligne | ✅ |
| Barre de progression | Suivi du traitement en temps réel | ✅ |

---

### 🎨 Onglet Design

| Fonctionnalité | Description | Status |
|----------------|-------------|--------|
| Champs disponibles | Affiche les headers du Sheet sous forme de pills | ✅ |
| Drag & Drop | Glisser-déposer des champs dans la zone de mapping | ✅ |
| Sélection de format | Enveloppes ISO/US, Papier ISO/US, Étiquettes | ✅ |

**Formats supportés :**

| Type | Formats |
|------|---------|
| Enveloppes ISO | DL (110x220), C4 (229x324), C5 (162x229), C6 (114x162) |
| Enveloppes US | #10 (4.125x9.5"), Monarch (3.875x7.5") |
| Papier ISO | A3, A4, A5 |
| Papier US | Letter, Legal, Tabloid |
| Étiquettes | Planche générique (3 colonnes) |

---

### ⚙️ Onglet Options

#### 📊 Tableau de Bord
| Fonctionnalité | Description | Status |
|----------------|-------------|--------|
| Statistiques | Documents générés, lots traités | ✅ |
| Dernière exécution | Date/heure du dernier traitement | ✅ |
| Historique (Logs) | 50 dernières actions enregistrées | ✅ |

#### 🔍 Filtrage Intelligent (Evo #1)
| Fonctionnalité | Description | Status |
|----------------|-------------|--------|
| Toggle on/off | Activer/désactiver le filtre | ✅ |
| Sélection colonne | Choisir la colonne à filtrer | ✅ |
| Opérateurs | Égal, Différent, Contient, Pas vide | ✅ |

#### 📋 Sélection de Lignes (Evo #14)
| Fonctionnalité | Description | Status |
|----------------|-------------|--------|
| Toggle on/off | Activer/désactiver la sélection | ✅ |
| Ligne de début | Première ligne à traiter (défaut: 2) | ✅ |
| Ligne de fin | Dernière ligne (vide = toutes) | ✅ |
| Compteur | Affiche le nombre de lignes sélectionnées | ✅ |

#### 🛠️ Configuration
| Fonctionnalité | Description | Status |
|----------------|-------------|--------|
| Validation adresses | Vérifie via Google Maps | ✅ |
| Smart Naming | Nom de fichier avec variables `{{Date}}` | ✅ |
| Format de sortie | Google Docs ou PDF | ✅ |
| Envoi par Email | Configuration sujet/corps | ⏳ Partiel |

#### 💾 Profils de Configuration (Evo #15)
| Fonctionnalité | Description | Status |
|----------------|-------------|--------|
| Sauvegarder | Enregistrer la config actuelle avec un nom | ✅ |
| Charger | Restaurer une config sauvegardée | ✅ |
| Supprimer | Effacer un profil existant | ✅ |

---

## 🔧 Fonctionnalités Serveur (Engine.gs)

| Fonctionnalité | Description | Status |
|----------------|-------------|--------|
| Batch Processing | Traitement par lots de 50 items | ✅ |
| Reprise sur erreur | Continuer là où ça s'est arrêté | ✅ |
| Logique conditionnelle | `{{#if Civilite=M.}}...{{/if}}` | ✅ |
| QR Codes | Balise `{{QR:Valeur}}` | ✅ |
| Barcodes | Balise `{{BARCODE:Valeur}}` | ✅ |
| Images URL | Balise `{{IMAGE:url}}` | ✅ |
| Mode Étiquettes | Grille 3 colonnes | ✅ |

---

## 🚧 Fonctionnalités à venir

| Fonctionnalité | Priorité | Status |
|----------------|----------|--------|
| Sélection par checkbox | Haute | 📋 Planifié |
| Envoi Email complet | Haute | 📋 Planifié |
| Planches Avery spécifiques | Moyenne | 📋 Planifié |
| Colonne "Imprimé" auto | Moyenne | 📋 Planifié |
| Dashboard graphiques | Basse | 📋 Planifié |
| Mode sombre | Basse | 📋 Planifié |

---

## 📊 Légende

| Icône | Signification |
|-------|---------------|
| ✅ | Implémenté et testé |
| ⏳ | Partiellement implémenté |
| 📋 | Planifié |
| ❌ | Non prévu |
