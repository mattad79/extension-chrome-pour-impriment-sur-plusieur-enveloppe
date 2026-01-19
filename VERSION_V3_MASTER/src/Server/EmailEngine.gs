/**
 * ------------------------------------------------------------------
 * EMAIL ENGINE V4.1
 * ------------------------------------------------------------------
 * Moteur d'envoi d'emails via Gmail
 * 
 * FONCTIONNALITÉS :
 * - Envoi batch d'emails personnalisés
 * - Support CC/BCC/Reply-To
 * - Pièces jointes PDF
 * - Mode brouillons
 * - Merge des variables {{...}}
 * ------------------------------------------------------------------
 */

const EMAIL_BATCH_SIZE = 20; // Limite pour éviter timeout

/**
 * Envoie un batch d'emails personnalisés
 * @param {Array} data - Tableau d'objets avec les données de chaque destinataire
 * @param {Object} config - Configuration email {subject, body, emailCol, cc, bcc, replyTo, mode, attachPdf}
 * @param {String} pdfUrl - URL du PDF généré (optionnel)
 * @param {Blob} pdfBlob - Blob PDF pour pièce jointe (optionnel)
 * @returns {Object} {sent: Number, failed: Number, errors: Array}
 */
function sendBatchEmails(data, config, pdfBlob) {
  const results = {
    sent: 0,
    failed: 0,
    drafts: 0,
    errors: []
  };
  
  if (!data || data.length === 0) {
    return results;
  }
  
  const emailCol = config.emailCol || 'Email';
  const isDraftMode = config.mode === 'drafts';
  
  // Process each item
  data.forEach((item, index) => {
    try {
      const recipient = item[emailCol];
      
      // Validation email
      if (!recipient || !isValidEmail(recipient)) {
        results.failed++;
        results.errors.push(`Ligne ${index + 2}: Email invalide ou manquant`);
        return;
      }
      
      if (isDraftMode) {
        createDraftEmail(recipient, item, config, pdfBlob);
        results.drafts++;
      } else {
        sendSingleEmail(recipient, item, config, pdfBlob);
        results.sent++;
      }
      
    } catch (e) {
      results.failed++;
      results.errors.push(`Ligne ${index + 2}: ${e.message}`);
      console.error(`❌ Email error for row ${index + 2}: ${e.message}`);
    }
  });
  
  // Log summary
  console.log(`📧 Email batch complete: ${results.sent} sent, ${results.drafts} drafts, ${results.failed} failed`);
  
  return results;
}

/**
 * Envoie un email unique avec merge des variables
 * @param {String} recipient - Adresse email du destinataire
 * @param {Object} data - Données pour le merge
 * @param {Object} config - Configuration email
 * @param {Blob} pdfBlob - Pièce jointe PDF (optionnel)
 */
function sendSingleEmail(recipient, data, config, pdfBlob) {
  const subject = mergeEmailContent(config.subject || '', data);
  const htmlBody = mergeEmailContent(config.body || '', data);
  
  // Build options object
  const options = {
    htmlBody: htmlBody,
    name: config.senderName || 'Ultimate Printer'
  };
  
  // CC
  if (config.cc) {
    options.cc = mergeEmailContent(config.cc, data);
  }
  
  // BCC
  if (config.bcc) {
    options.bcc = mergeEmailContent(config.bcc, data);
  }
  
  // Reply-To
  if (config.replyTo) {
    options.replyTo = mergeEmailContent(config.replyTo, data);
  }
  
  // Attachment
  if (config.attachPdf && pdfBlob) {
    options.attachments = [pdfBlob];
  }
  
  // Send via GmailApp
  GmailApp.sendEmail(recipient, subject, '', options);
}

/**
 * Crée un brouillon email (ne l'envoie pas)
 * @param {String} recipient - Adresse email du destinataire
 * @param {Object} data - Données pour le merge
 * @param {Object} config - Configuration email
 * @param {Blob} pdfBlob - Pièce jointe PDF (optionnel)
 * @returns {String} ID du brouillon créé
 */
function createDraftEmail(recipient, data, config, pdfBlob) {
  const subject = mergeEmailContent(config.subject || '', data);
  const htmlBody = mergeEmailContent(config.body || '', data);
  
  // Build options object
  const options = {
    htmlBody: htmlBody,
    name: config.senderName || 'Ultimate Printer'
  };
  
  // CC
  if (config.cc) {
    options.cc = mergeEmailContent(config.cc, data);
  }
  
  // BCC
  if (config.bcc) {
    options.bcc = mergeEmailContent(config.bcc, data);
  }
  
  // Reply-To
  if (config.replyTo) {
    options.replyTo = mergeEmailContent(config.replyTo, data);
  }
  
  // Attachment
  if (config.attachPdf && pdfBlob) {
    options.attachments = [pdfBlob];
  }
  
  // Create draft via GmailApp
  const draft = GmailApp.createDraft(recipient, subject, '', options);
  return draft.getId();
}

/**
 * Remplace les variables {{...}} dans un template
 * Compatible avec la syntaxe *|Variable|* (Quicklution style)
 * @param {String} template - Texte avec variables
 * @param {Object} data - Données de remplacement
 * @returns {String} Texte avec variables remplacées
 */
function mergeEmailContent(template, data) {
  if (!template) return '';
  
  let result = template;
  
  // Replace {{Variable}} syntax
  for (let key in data) {
    const value = (data[key] || '').toString();
    
    // Standard syntax: {{Variable}}
    const regex1 = new RegExp(`\\{\\{${escapeRegex(key)}\\}\\}`, 'gi');
    result = result.replace(regex1, value);
    
    // Quicklution syntax: *|Variable|*
    const regex2 = new RegExp(`\\*\\|${escapeRegex(key)}\\|\\*`, 'gi');
    result = result.replace(regex2, value);
  }
  
  // Special replacements
  const now = new Date();
  result = result.replace(/\{\{Date\}\}/gi, Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd'));
  result = result.replace(/\{\{Heure\}\}/gi, Utilities.formatDate(now, Session.getScriptTimeZone(), 'HH:mm'));
  
  return result;
}

/**
 * Envoie un email de test à l'utilisateur actuel
 * @param {Object} config - Configuration email
 * @param {Object} sampleData - Données de la première ligne
 * @returns {Object} {success: Boolean, message: String}
 */
function sendTestEmailToCurrentUser(config, sampleData) {
  try {
    const currentUser = Session.getActiveUser().getEmail();
    
    if (!currentUser) {
      return { success: false, message: "Impossible de récupérer l'email de l'utilisateur" };
    }
    
    // Send test email (no attachment for simplicity)
    sendSingleEmail(currentUser, sampleData, config, null);
    
    return { 
      success: true, 
      message: `Email test envoyé à ${currentUser}` 
    };
    
  } catch (e) {
    console.error('Test email error:', e);
    return { 
      success: false, 
      message: e.message 
    };
  }
}

/**
 * Récupère le quota email restant pour aujourd'hui
 * @returns {Object} {remaining: Number, total: Number, isLow: Boolean}
 */
function getEmailQuotaStatus() {
  try {
    const remaining = MailApp.getRemainingDailyQuota();
    
    return {
      remaining: remaining,
      total: remaining > 500 ? 2000 : 500, // Workspace vs Consumer estimate
      isLow: remaining < 50,
      percentUsed: remaining > 500 ? Math.round((1 - remaining/2000) * 100) : Math.round((1 - remaining/500) * 100)
    };
  } catch (e) {
    console.error('Quota check error:', e);
    return {
      remaining: 0,
      total: 500,
      isLow: true,
      percentUsed: 100
    };
  }
}

/**
 * Auto-détecte la colonne contenant les emails
 * @param {Array} headers - Liste des headers du sheet
 * @returns {String|null} Nom de la colonne email ou null
 */
function detectEmailColumn(headers) {
  if (!headers || headers.length === 0) return null;
  
  // Common email column names (case insensitive)
  const emailPatterns = [
    'email', 'e-mail', 'mail', 'courriel', 
    'email address', 'adresse email', 'adresse mail',
    'contact', 'recipient', 'destinataire'
  ];
  
  for (const header of headers) {
    const lowerHeader = header.toString().toLowerCase().trim();
    for (const pattern of emailPatterns) {
      if (lowerHeader === pattern || lowerHeader.includes(pattern)) {
        return header;
      }
    }
  }
  
  return null;
}

// ============ HELPERS ============

/**
 * Valide le format d'une adresse email
 */
function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
}

/**
 * Échappe les caractères spéciaux regex
 */
function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
