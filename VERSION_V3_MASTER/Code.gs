/**
 * ------------------------------------------------------------------
 * ✉️ ULTIMATE PRINTER V4
 * ------------------------------------------------------------------
 * Main Controller (Code.gs)
 * 
 * EVOLUTIONS IMPLÉMENTÉES :
 * - V4 : Support Google Slides (Certificats)
 * - V4 : Modèle Freemium avec Stripe
 * - #11 : Support Universel (Docs, Sheets, Slides)
 * - #12 : Batch Processing
 * ------------------------------------------------------------------
 */

const APP_NAME = "✉️ Ultimate Printer V4";

/**
 * 1. UNIVERSAL LAUNCHER (Evo #11)
 * Détecte si on est dans Sheets ou Docs et adapte le menu.
 */
function onOpen() {
  const ui = getUi();
  if (!ui) return;
  
  ui.createMenu(APP_NAME)
    .addItem('🚀 Ouvrir le Panneau V3', 'showSidebar')
    .addToUi();
}

/**
 * Helper to get the correct UI context
 */
function getUi() {
  try { return SpreadsheetApp.getUi(); } catch(e) {}
  try { return DocumentApp.getUi(); } catch(e) {}
  try { return SlidesApp.getUi(); } catch(e) {}
  return null;
}

/**
 * Affiche la Sidebar Moderne (Evo #1)
 */
function showSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('Sidebar')
      .setTitle(APP_NAME)
      .setWidth(450); // Plus large pour le nouveau design
  getUi().showSidebar(html);
}

/**
 * 2. CONTEXT DETECTION & INIT DATA
 * Renvoie au front-end les infos selon le contexte (Sheet, Doc, ou Slides).
 */
function getInitData() {
  const context = detectContext();
  
  // Récupérer les données d'usage (Freemium)
  let usageData = {};
  try {
    usageData = getUsageData();
  } catch(e) {
    usageData = { isPremium: false, linesRemaining: 700, tier: 'free' };
  }
  
  let data = {
    appVersion: "4.0.2",
    context: context.type, // 'SHEETS', 'DOCS', or 'SLIDES'
    userEmail: Session.getEffectiveUser().getEmail(),
    templates: getRecentTemplates(),
    headers: [],
    profiles: getUserProfiles(),
    usage: usageData
  };
  
  // Adapter selon le contexte
  if (context.type === 'SHEETS') {
    data.headers = getSheetHeaders();
    data.fileName = SpreadsheetApp.getActiveSpreadsheet().getName();
  } else if (context.type === 'DOCS') {
    data.fileName = DocumentApp.getActiveDocument().getName();
  } else if (context.type === 'SLIDES') {
    data.fileName = SlidesApp.getActivePresentation().getName();
    data.spreadsheets = getRecentSpreadsheets(); // Pour sélection source data
  }
  
  return data;
}


function detectContext() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) return { type: 'SHEETS', id: ss.getId() };
  } catch(e) {}
  
  try {
    const doc = DocumentApp.getActiveDocument();
    if (doc) return { type: 'DOCS', id: doc.getId() };
  } catch(e) {}
  
  try {
    const slides = SlidesApp.getActivePresentation();
    if (slides) return { type: 'SLIDES', id: slides.getId() };
  } catch(e) {}
  
  return { type: 'UNKNOWN', id: null };
}

/**
 * Récupère les headers de la feuille active (Mode Sheets)
 */
function getSheetHeaders() {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    const lastCol = sheet.getLastColumn();
    if (lastCol < 1) return [];
    
    // On suppose Headers en ligne 1
    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    return headers.map(h => h.toString());
  } catch(e) {
    return [];
  }
}

/**
 * Récupère les templates récents (Docs)
 */
function getRecentTemplates() {
  try {
    const files = DriveApp.getFilesByType(MimeType.GOOGLE_DOCS);
    const t = [];
    let c = 0;
    while (files.hasNext() && c < 15) {
      const f = files.next();
      t.push({id: f.getId(), name: f.getName(), url: f.getUrl()});
      c++;
    }
    return t;
  } catch(e) {
    return [];
  }
}

/**
 * Récupère les spreadsheets récents (pour mode Slides)
 */
function getRecentSpreadsheets() {
  try {
    const files = DriveApp.getFilesByType(MimeType.GOOGLE_SHEETS);
    const s = [];
    let c = 0;
    while (files.hasNext() && c < 15) {
      const f = files.next();
      s.push({id: f.getId(), name: f.getName(), url: f.getUrl()});
      c++;
    }
    return s;
  } catch(e) {
    return [];
  }
}

/**
 * Gestion des Profils Utilisateurs (Sauvegardés dans PropertiesService)
 */
function saveUserProfile(name, config) {
  const props = PropertiesService.getUserProperties();
  const profiles = JSON.parse(props.getProperty('V3_PROFILES') || '{}');
  profiles[name] = config;
  props.setProperty('V3_PROFILES', JSON.stringify(profiles));
  return profiles;
}

function getUserProfiles() {
  const props = PropertiesService.getUserProperties();
  return JSON.parse(props.getProperty('V3_PROFILES') || '{}');
}

function deleteUserProfile(name) {
  const props = PropertiesService.getUserProperties();
  const profiles = JSON.parse(props.getProperty('V3_PROFILES') || '{}');
  delete profiles[name];
  props.setProperty('V3_PROFILES', JSON.stringify(profiles));
  return profiles;
}

/**
 * Gestion sécurisée de la clé API Google Maps (Fix Sécurité)
 * Stockage côté serveur uniquement via PropertiesService
 */
function saveMapsApiKey(apiKey) {
  const props = PropertiesService.getUserProperties();
  props.setProperty('V3_MAPS_API_KEY', apiKey || '');
  return { success: true };
}

function getMapsApiKey() {
  const props = PropertiesService.getUserProperties();
  return props.getProperty('V3_MAPS_API_KEY') || '';
}


/**
 * 3. PREVIEW GENERATOR (Evo #3)
 * Génère un petit PDF d'une seule page (la 1ère ligne de data) pour la preview.
 * Retourne le PDF en Base64 pour affichage dans une iframe.
 */
function generatePreview(templateId) {
  let tempFileId = null;
  try {
    if (!templateId || templateId.startsWith('Chargement')) {
      return { success: false, error: "Modèle non sélectionné" };
    }

    // 1. Récupérer les données de la ligne 1 (Première ligne de données après header)
    const context = detectContext();
    if (context.type !== 'SHEETS') {
     return { success: false, error: "L'aperçu nécessite d'être dans un Google Sheet pour les données." };
    }

    const rowData = getFirstRowData(); // { 'Nom': 'Dupont', 'Ville': 'Paris' }
    if (!rowData) {
      return { success: false, error: "Aucune donnée trouvée dans le tableau (Ligne 2)." };
    }

    // 2. Copier le template pour ne pas casser l'original
    const templateFile = DriveApp.getFileById(templateId);
    const tempFile = templateFile.makeCopy('TEMP_PREVIEW_' + new Date().getTime());
    tempFileId = tempFile.getId();
    
    // 3. Remplacer les variables
    const doc = DocumentApp.openById(tempFileId);
    const body = doc.getBody();
    
    // On remplace toutes les clés trouvées
    for (const [key, value] of Object.entries(rowData)) {
      // Replace {{key}}
      // Note: replaceText supporte les regex, donc on échappe un peu
      body.replaceText(`\\{\\{\\s*${key}\\s*\\}\\}`, value);
    }
    
    doc.saveAndClose(); // Important pour valider les changements avant l'export
    
    // 4. Exporter en PDF et encoder en Base64
    const pdfBlob = tempFile.getAs(MimeType.PDF);
    const base64Data = Utilities.base64Encode(pdfBlob.getBytes());
    
    // 5. Nettoyage
    DriveApp.getFileById(tempFileId).setTrashed(true);
    
    return { 
      success: true, 
      pdfData: base64Data 
    };

  } catch(e) {
    // En cas d'erreur, on essaie de nettoyer quand même
    if (tempFileId) {
      try { DriveApp.getFileById(tempFileId).setTrashed(true); } catch(x) {}
    }
    return { success: false, error: e.message };
  }
}

/**
 * Helper: Récupère la 1ère ligne de données mappée avec les headers
 */
function getFirstRowData() {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    const lastCol = sheet.getLastColumn();
    if (lastCol < 1) return null;

    // Headers (Ligne 1) & Row 1 (Ligne 2)
    const range = sheet.getRange(1, 1, 2, lastCol).getValues();
    const headers = range[0];
    const firstRow = range[1];
    
    if (!firstRow || firstRow.length === 0 || firstRow.join('').length === 0) return null;

    const map = {};
    headers.forEach((h, i) => {
      if (h) map[h.toString()] = firstRow[i] ? firstRow[i].toString() : "";
    });
    
    return map;
  } catch (e) {
    return null;
  }
}

/**
 * EVO #3 (SUITE): AUTO-DISCOVERY MAPPING
 * Analyse le document template pour trouver les tags {{Tag}} 
 * et les renvoie au front pour comparaison.
 */
function getTemplateVariables(templateId) {
  try {
    if (!templateId) return { error: "No ID provided" };
    
    // Open doc (even if in Sheets mode, we have access to Drive/Docs)
    const doc = DocumentApp.openById(templateId);
    const body = doc.getBody();
    const text = body.getText();
    
    // Regex pour capturer {{Variable}}
    // On supporte {{ Variable }} avec espaces
    const regex = /\{\{\s*([^}]+?)\s*\}\}/g; 
    
    const variables = new Set();
    let match;
    while ((match = regex.exec(text)) !== null) {
      variables.add(match[1].trim());
    }
    
    return { 
      success: true, 
      variables: Array.from(variables)
    };
    
  } catch(e) {
    return { success: false, error: e.message };
  }
}


/**
 * 4. BATCH RUNNER (Evo #12)
 * Fonction exposée au Frontend pour lancer/continuer le batch.
 */
function runBatch(config, continuePrevious) {
  // On charge Engine.gs (automatique dans Apps Script, tout est global)
  // Mais par sécurité/clarté, on appelle la fonction unique
  try {
    return startGenerationEngine(config, continuePrevious);
  } catch(e) {
    throw new Error("Erreur Engine : " + e.message);
  }
}

/**
 * 4b. SLIDES BATCH RUNNER (V4)
 * Fonction exposée au Frontend pour le mode Slides (Certificats)
 */
function runSlidesBatch(config) {
  try {
    return startSlidesMerge(config);
  } catch(e) {
    throw new Error("Erreur Slides Engine : " + e.message);
  }
}

/**
 * 4c. PAYMENT LINKS (V4 Freemium)
 * Retourne les liens de paiement Stripe
 */
function getPaymentLinks() {
  return {
    solo_annual: getStripePaymentLink('solo', false),
    solo_lifetime: getStripePaymentLink('solo', true),
    pro_annual: getStripePaymentLink('pro', false),
    pro_lifetime: getStripePaymentLink('pro', true)
  };
}

/**
 * 4d. VERIFY LICENSE (V4 Freemium)
 * Vérifie et active la licence si valide
 */
function verifyAndActivateLicense() {
  const email = Session.getEffectiveUser().getEmail();
  return verifyStripeLicense(email);
}

/**
 * 4e. EMAIL BATCH RUNNER (V4.1)
 * Fonction exposée au Frontend pour l'envoi d'emails
 */
function runEmailBatch(config) {
  try {
    // 1. Vérifier quota freemium
    const usageData = getUsageData();
    const emailCount = config.dataCount || 0;
    
    if (!usageData.isPremium && usageData.linesUsed + emailCount > 700) {
      return {
        status: 'QUOTA_EXCEEDED',
        message: `Quota dépassé. Vous avez ${700 - usageData.linesUsed} emails restants.`
      };
    }
    
    // 2. Récupérer les données du sheet
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    
    // Convertir en array d'objets
    let structured = [];
    for (let i = 1; i < data.length; i++) {
      let obj = {};
      headers.forEach((h, idx) => {
        obj[h.toString()] = data[i][idx];
      });
      structured.push(obj);
    }
    
    // 3. Générer le PDF si demandé
    let pdfBlob = null;
    if (config.attachPdf && config.templateId) {
      const pdfFile = DriveApp.getFileById(config.templateId);
      pdfBlob = pdfFile.getAs(MimeType.PDF);
    }
    
    // 4. Envoyer les emails
    const emailResult = sendBatchEmails(structured, config, pdfBlob);
    
    // 5. Mettre à jour le quota (emails = lignes)
    if (emailResult.sent > 0 || emailResult.drafts > 0) {
      incrementUsage(emailResult.sent + emailResult.drafts);
      incrementStats(emailResult.sent + emailResult.drafts);
      logAction("EMAIL_BATCH", `${emailResult.sent} emails envoyés, ${emailResult.drafts} brouillons, ${emailResult.failed} échecs`);
    }
    
    return {
      status: 'COMPLETE',
      sent: emailResult.sent,
      drafts: emailResult.drafts,
      failed: emailResult.failed,
      errors: emailResult.errors
    };
    
  } catch (e) {
    console.error('Email batch error:', e);
    throw new Error("Erreur Email : " + e.message);
  }
}

/**
 * 4f. TEST EMAIL (V4.1)
 * Envoie un email de test à l'utilisateur actuel
 */
function sendTestEmail(config) {
  try {
    // Récupérer la première ligne de données comme sample
    const sampleData = getFirstRowData();
    if (!sampleData) {
      return { success: false, message: "Aucune donnée trouvée pour le test." };
    }
    
    return sendTestEmailToCurrentUser(config, sampleData);
  } catch (e) {
    return { success: false, message: e.message };
  }
}

/**
 * 4g. EMAIL QUOTA INFO (V4.1)
 * Retourne les infos de quota email pour l'UI
 */
function getEmailQuota() {
  return getEmailQuotaStatus();
}

/**
 * 4h. AUTO-DETECT EMAIL COLUMN (V4.1)
 * Détecte automatiquement la colonne contenant les emails
 */
function getSheetEmailColumn() {
  const headers = getSheetHeaders();
  const detected = detectEmailColumn(headers);
  return {
    detected: detected,
    headers: headers
  };
}

/**
 * 4i. SCHEDULE TASK (V4.2)
 * Programme une tâche (email ou document) pour une date/heure précise
 * @param {Object} config - Configuration complète (template, filters, email, etc.)
 * @param {String} scheduledDateTime - ISO date string (ex: "2026-01-20T09:00:00")
 * @param {String} taskType - 'EMAIL', 'DOCUMENT', ou 'SLIDES'
 */
function scheduleTask(config, scheduledDateTime, taskType) {
  try {
    // Ajouter l'ID du spreadsheet actif pour réutilisation lors de l'exécution
    const context = detectContext();
    if (context.type === 'SHEETS') {
      config.spreadsheetId = SpreadsheetApp.getActiveSpreadsheet().getId();
      config.sheetName = SpreadsheetApp.getActiveSheet().getName();
    } else if (context.type === 'SLIDES') {
      config.presentationId = SlidesApp.getActivePresentation().getId();
    }
    
    return scheduleJob(config, scheduledDateTime, taskType);
  } catch (e) {
    return { success: false, message: e.message };
  }
}

/**
 * 4j. CANCEL SCHEDULED TASK (V4.2)
 * Annule une tâche programmée
 * @param {String} jobId - ID du job à annuler
 */
function cancelSchedule(jobId) {
  try {
    return cancelScheduledJob(jobId);
  } catch (e) {
    return { success: false, message: e.message };
  }
}

/**
 * 4k. GET SCHEDULED TASKS (V4.2)
 * Récupère la liste des tâches programmées en attente
 */
function getScheduledTasks() {
  try {
    return {
      success: true,
      jobs: listScheduledJobs()
    };
  } catch (e) {
    return { success: false, jobs: [], message: e.message };
  }
}

/**
 * 5. ANALYTICS & LOGS (Evo #2 & #13)
 */
function logAction(action, details) {
  const props = PropertiesService.getUserProperties();
  const logs = JSON.parse(props.getProperty('V3_AUDIT_LOGS') || '[]');
  
  logs.unshift({
    timestamp: new Date().toISOString(),
    action: action,
    details: details
  });
  
  // Keep last 50 logs
  if (logs.length > 50) logs.pop();
  props.setProperty('V3_AUDIT_LOGS', JSON.stringify(logs));
}

function incrementStats(count) {
  const props = PropertiesService.getUserProperties();
  const stats = JSON.parse(props.getProperty('V3_STATS') || '{"totalDocs":0, "totalBatches":0}');
  
  stats.totalDocs += count;
  stats.totalBatches += 1;
  stats.lastRun = new Date().toISOString();
  
  props.setProperty('V3_STATS', JSON.stringify(stats));
}

function getDashboardData() {
  const props = PropertiesService.getUserProperties();
  return {
    stats: JSON.parse(props.getProperty('V3_STATS') || '{"totalDocs":0, "totalBatches":0}'),
    logs: JSON.parse(props.getProperty('V3_AUDIT_LOGS') || '[]')
  };
}



/**
 * 6. EDITOR INTERACTION (Evo #4)
 * Insère du texte (variable) à la position du curseur
 */
function insertVariableAtCursor(text) {
  try {
    const doc = DocumentApp.getActiveDocument();
    if (!doc) return { success: false, error: "Aucun document actif." };
    
    const cursor = doc.getCursor();
    const selection = doc.getSelection();
    
    if (cursor) {
      // Cas 1 : Curseur simple
      cursor.insertText(text);
      return { success: true };
    } else if (selection) {
       // Cas 2 : Texte sélectionné -> On remplace
       const elements = selection.getRangeElements();
       if (elements.length > 0) {
         const rangeElement = elements[0];
         if (rangeElement.getElement().editAsText) {
             const txt = rangeElement.getElement().editAsText();
             // Simplification: On insert avant ou après, ou on efface ?
             // Pour faire simple : on assume que l'user veut remplacer
             // Note: Gestion complexe, on va faire simple pour V3.0
             const offset = rangeElement.getStartOffset();
             txt.insertText(offset, text);
             return { success: true };
         }
       }
       return { success: false, error: "Sélection non supportée." };
    } else {
       // Cas 3 : Pas de curseur (e.g. focus perdu)
       // On essaie d'ajouter à la fin du doc par défaut ou erreur ?
       // Erreur est plus sûr.
       return { success: false, error: "Veuillez cliquer dans le document pour placer le curseur." };
    }
  } catch(e) {
    return { success: false, error: e.message };
  }
}




