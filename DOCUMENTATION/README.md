# ✉️ Ultimate Printer V3

Extension Google Apps Script pour imprimer des enveloppes et étiquettes personnalisées depuis Google Sheets.

## 🎯 Fonctionnalités Principales

- **Impression par lots** - Génère des enveloppes/étiquettes pour toutes vos lignes de données
- **Fusion de données** - Remplace automatiquement les balises `{{Nom}}`, `{{Adresse}}` par vos données
- **Multi-formats** - Enveloppes DL, C4, C5, C6, US #10, Monarch + Papier A4, A3, Letter
- **Mode Étiquettes** - Génération de planches d'étiquettes (format Avery)
- **Sélection de lignes** - Choisissez une plage spécifique à imprimer
- **Profils de configuration** - Sauvegardez et rechargez vos configurations

## 📁 Structure du Projet

```
📦 VERSION_V3_MASTER/
├── 📄 Code.gs           # Contrôleur principal
├── 📄 Sidebar.html      # Interface utilisateur
├── 📁 src/
│   └── 📁 Server/
│       └── 📄 Engine.gs # Moteur de génération
├── 📄 CHANGELOG.md      # Historique des versions
└── 📁 assets/           # Ressources

📦 DOCUMENTATION/
├── 📄 README.md         # Ce fichier
├── 📄 GUIDE_INSTALLATION_V3.md
└── 📄 FEATURES.md       # Liste des fonctionnalités
```

## 🚀 Installation Rapide

1. Ouvrez votre **Google Sheet**
2. Menu **Extensions** → **Apps Script**
3. Copiez les 3 fichiers : `Code.gs`, `Sidebar.html`, `Engine.gs`
4. Sauvegardez et actualisez votre Sheet
5. Le menu **"✉️ Ultimate Printer V3"** apparaît

📖 Voir [GUIDE_INSTALLATION_V3.md](./GUIDE_INSTALLATION_V3.md) pour les instructions détaillées.

## 📝 Utilisation

### Préparer vos données (Google Sheet)

| Nom | Prénom | Adresse | CP | Ville |
|-----|--------|---------|----|----|
| Dupont | Jean | 12 rue de la Paix | 75001 | Paris |
| Martin | Marie | 5 avenue Victor Hugo | 69002 | Lyon |

### Créer un template (Google Doc)

```
{{Prénom}} {{Nom}}
{{Adresse}}
{{CP}} {{Ville}}
```

### Lancer l'impression

1. Ouvrez le panneau via le menu
2. Sélectionnez votre template
3. Cliquez **"🚀 Lancer l'Impression"**

## 🔧 Versions

| Version | Date | Nouveautés |
|---------|------|------------|
| v3.1.0 | 2026-01-19 | Sélection de lignes, Profils |
| v3.0.3 | 2026-01-18 | Mise à jour automatique |
| v3.0.0 | 2026-01-18 | Version initiale V3 |

## 📄 Licence

Usage personnel et commercial autorisé.

---

Développé avec ❤️ pour simplifier vos envois postaux.
