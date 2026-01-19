# Historique des Versions (CHANGELOG)

## v4.2.0 (2026-01-19) ⏰ SCHEDULER

### Nouvelles Fonctionnalités

- **Programmation d'Envois** : Planifier documents/emails à une date/heure précise
  - Nouveau fichier `SchedulerEngine.gs`
  - Support: Documents, Emails, et Slides
  - Utilise les Triggers Google Apps Script

- **Gestion des Jobs** : Vue des tâches programmées
  - Liste des jobs en attente
  - Annulation de jobs programmés
  - Limite: 15 jobs simultanés max

- **Interface Scheduler** : Nouveau panneau dans Options
  - Sélecteur date/heure
  - Choix du type de tâche
  - Vue des tâches programmées

### Fichiers Modifiés

- `Code.gs` : +50 lignes (3 fonctions scheduler)
- `Sidebar.html` : +190 lignes (UI scheduler)
- `SchedulerEngine.gs` : NOUVEAU (~300 lignes)

---

## v4.1.0 (2026-01-19) 📧 EMAIL INTEGRATION

### Nouvelles Fonctionnalités

- **Envoi Email Gmail** : Emails personnalisés avec merge des variables
  - Nouveau fichier `EmailEngine.gs`
  - Support CC/BCC/Reply-To
  - Corps HTML supporté
  - Pièce jointe PDF optionnelle

- **Mode Brouillons** : Sauvegarde en brouillons Gmail avant envoi
  - Permet de vérifier les emails avant envoi définitif

- **Mode Email Only** : Envoi email sans génération de document
  - Idéal pour les campagnes email simples

- **Email Test** : Bouton pour s'envoyer un email test
  - Vérifie le sujet, corps et variables avant batch

### Améliorations UI

- Carte Configuration Email améliorée
- Sélecteur de colonne email (auto-détection)
- Toggle Direct/Brouillons
- Affichage quota Gmail en temps réel
- Textarea pour corps d'email multiligne

### Fichiers Modifiés

- `Code.gs` : +100 lignes (4 fonctions email)
- `Sidebar.html` : +150 lignes (UI email)
- `EmailEngine.gs` : NOUVEAU (~260 lignes)

---

## v4.0.2 (2026-01-19)

- Mise à jour automatique

---

## v4.0.0 (2026-01-19) 🚀 MAJOR RELEASE

### Nouvelles Fonctionnalités

- **Support Google Slides** : Génération de certificats, diplômes et badges
  - Nouveau fichier `SlidesEngine.gs`
  - Tags `{{Variable}}` dans les présentations
  - Support QR Codes et images dynamiques
  - Export PDF depuis Slides

- **Modèle Freemium** : Kit d'essai + Abonnements
  - Kit gratuit : 700 lignes (35×20 utilisations)
  - Watermark sur version gratuite
  - Plans Solo (24€/an) et Pro (54€/an)
  - Options Lifetime disponibles

- **Intégration Stripe** : Gestion des paiements
  - Vérification automatique des licences
  - Liens de paiement intégrés
  - Support Webhook (à configurer)

### Améliorations UI

- Nouveau badge contexte (Sheets/Docs/Slides)
- Barre de progression quota
- Bouton Upgrade intégré
- Sélecteur de Spreadsheet source (mode Slides)

### Fichiers Modifiés

- `Code.gs` : Multi-app detection, V4 functions
- `Sidebar.html` : Freemium UI, Slides mode
- `SlidesEngine.gs` : NOUVEAU
- `Freemium.gs` : NOUVEAU

---

## v3.2.0 (2026-01-19)

- **Fix Sécurité** : Clé API Google Maps stockée côté serveur (PropertiesService)
- **Fix Logging** : Amélioration des logs dans catch (console.warn)
- **Fix Performance** : Validation des adresses centralisée dans fetchAllData()
- **Fix Robustesse** : Validation inputs numériques (start > end)

## v3.1.0 (2026-01-19)

- **Evo #14** : Mode Sélection de Lignes
- **Evo #15** : Gestion des Profils de Configuration

## v3.0.3 (2026-01-18)

- Mise à jour automatique

## v3.0.2 (2026-01-18)

- Start Smart Naming impl

## v3.0.1 (2026-01-18)

- Ajout du Selecteur Docs/PDF

## v3.0.0

- Version Initiale Master V3
- Feature: Support Universel Docs/Sheets
- Feature: Interface Moderne (Sidebar V3)
