# ✉️ Guide d'Installation et d'Utilisation - Ultimate Printer V3

Ce guide vous explique comment installer et utiliser l'extension **Ultimate Printer V3** pour Google Sheets et Google Docs.

## 📂 Contenu du Dossier

La version V3 Master contient les fichiers suivants nécessaires à l'installation :
1.  `Code.gs` : Le script principal (Contrôleur).
2.  `Sidebar.html` : L'interface utilisateur moderne.
3.  `src/Server/Engine.gs` : Le moteur de génération (ne pas oublier !).

---

## 🛠️ Installation (Pas à Pas)

L'installation se fait via **Google Apps Script**. Cette méthode est universelle pour Google Sheets et Google Docs.

### Étape 1 : Ouvrir l'Éditeur de Script
1.  Ouvrez votre **Google Sheet** (pour des enveloppes à partir d'un tableau) ou votre **Google Doc**.
2.  Dans le menu supérieur, cliquez sur **Extensions** > **Apps Script**.
3.  Un nouvel onglet s'ouvre avec l'éditeur de code.

### Étape 2 : Créer les Fichiers Script
Vous devez créer 3 fichiers dans l'éditeur et y copier le code présent dans votre dossier local `VERSION_V3_MASTER`.

#### Fichier 1 : `Code.gs`
1.  Par défaut, un fichier `Code.gs` existe déjà. Effacez tout son contenu.
2.  Ouvrez le fichier `Code.gs` de votre dossier local `VERSION_V3_MASTER`.
3.  Copiez **tout** le code et collez-le dans l'éditeur en ligne.

#### Fichier 2 : `Sidebar.html`
1.  Dans l'éditeur en ligne, cliquez sur le **+** à côté de "Fichiers" > **HTML**.
2.  Nommez le fichier : `Sidebar` (respectez la majuscule !).
3.  Supprimez le code HTML par défaut.
4.  Copiez **tout** le code de votre fichier local `Sidebar.html` et collez-le.

#### Fichier 3 : `Engine.gs`
1.  Dans l'éditeur en ligne, cliquez sur le **+** à côté de "Fichiers" > **Script**.
2.  Nommez le fichier : `Engine` (sans .gs, Google l'ajoute automatiquement).
3.  Effacez le contenu par défaut.
4.  Ouvrez le fichier local `src/Server/Engine.gs`.
5.  Copiez **tout** le code et collez-le.

### Étape 3 : Sauvegarder et Recharger
1.  Cliquez sur l'icône de disquette 💾 (ou `Ctrl + S`) pour tout sauvegarder.
2.  **Fermez l'onglet Apps Script**.
3.  **Actualisez (F5)** votre page Google Sheets ou Docs.
4.  Après quelques secondes, un nouveau menu **"✉️ Ultimate Printer V3"** apparaîtra dans la barre d'outils.

---

## 🚀 Utilisation de l'Extension

### 1. Lancer l'Interface
1.  Cliquez sur le menu **✉️ Ultimate Printer V3**.
2.  Sélectionnez **🚀 Ouvrir le Panneau V3**.
3.  La barre latérale (Sidebar) s'ouvre sur la droite.

### 2. Onglet "Accueil" (Home)
C'est ici que vous configurez l'impression.
- **Connecté à** : Affiche le nom de votre fichier actuel.
- **Modèle Document** : Sélectionnez un modèle Google Doc (Template) qui servira de base (ex: votre modèle d'enveloppe).
- **Aperçu** : (En cours de dév) Affiche un aperçu rapide.
- **Bouton Lancer** : Démarre la création des enveloppes.

### 3. Onglet "Design"
Permet de visualiser les champs disponibles.
- **Mapping** : Si vous êtes sur Sheets, vous verrez vos entêtes de colonnes (ex: "Nom", "Adresse") sous forme de bulles.
- **Format** : Choisissez le format de sortie (Enveloppe DL, C5, ou Étiquettes).

### 4. Onglet "Options"
Configuration avancée de l'impression.

#### 📊 Tableau de Bord
- Affiche les statistiques : documents générés, lots traités, dernière exécution.
- Historique (logs) des actions récentes.

#### 🔍 Filtrage Intelligent
- Activez le toggle pour n'imprimer que les lignes correspondant à un critère.
- Choix de la colonne, de l'opérateur (égal, différent, contient, pas vide) et de la valeur.

#### 📋 Sélection de Lignes (Nouveau v3.1)
- Activez le toggle pour choisir une plage de lignes spécifique.
- **Ligne de début** : première ligne de données à traiter (2 par défaut).
- **Ligne de fin** : dernière ligne à traiter (vide = jusqu'à la fin).
- Le compteur affiche le nombre de lignes qui seront traitées.

#### 🛠️ Configuration V3
- **Valider adresses (Maps)** : vérifie l'existence des adresses avant impression.
- **Nom du Fichier** : personnalisez le nom avec des variables (ex: `Enveloppes - {{Date}}`).
- **Format de Sortie** : Google Docs (éditable) ou PDF (prêt à imprimer).

#### 💾 Profils de Configuration (Nouveau v3.1)
- **Charger un profil** : sélectionnez un profil sauvegardé et cliquez "📥 Charger".
- **Sauvegarder** : entrez un nom et cliquez 💾 pour sauvegarder la config actuelle.
- **Supprimer** : supprimez un profil devenu inutile.

---

## 💡 Astuces
- **Nom des Colonnes** : Dans votre modèle Google Doc, utilisez des accolades doubles pour placer vos champs. Exemple : `{{Nom}}`, `{{Adresse}}`. Ces balises seront remplacées par les données de votre Google Sheet.
- **Première Utilisation** : Lors du premier lancement, Google vous demandera des **autorisations**. Acceptez-les (cliquez sur "Paramètres avancés" > "Accéder à... (non sécurisé)" si besoin, car c'est votre propre script).
- **Profils** : Créez des profils pour vos utilisations fréquentes (ex: "Enveloppes Clients", "Étiquettes Fournisseurs").

Bonne impression ! 🖨️
