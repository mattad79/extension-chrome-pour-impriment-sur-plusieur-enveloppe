/**
 * ------------------------------------------------------------------
 * SCHEDULER ENGINE V4.2
 * ------------------------------------------------------------------
 * Gestion des tâches programmées (emails et documents)
 * 
 * FONCTIONNALITÉS :
 * - Programmation à date/heure précise
 * - Exécution automatique via triggers
 * - Gestion des jobs en attente
 * - Annulation des jobs
 * ------------------------------------------------------------------
 */

const SCHEDULER_PREFIX = 'SCHEDULED_JOB_';
const MAX_TRIGGERS = 15; // Reserve capacity (Google limit is 20)

/**
 * Programme un job pour une date/heure donnée
 * @param {Object} config - Configuration complète du job (email, batch, etc.)
 * @param {String} scheduledDateTime - ISO date string (ex: "2026-01-20T09:00:00")
 * @param {String} jobType - Type: 'EMAIL', 'DOCUMENT', 'SLIDES'
 * @returns {Object} {success, jobId, message}
 */
function scheduleJob(config, scheduledDateTime, jobType) {
  try {
    // 1. Verify we don't exceed trigger limits
    const existingTriggers = ScriptApp.getProjectTriggers();
    const schedulerTriggers = existingTriggers.filter(t => 
      t.getHandlerFunction() === 'executeScheduledJob'
    );
    
    if (schedulerTriggers.length >= MAX_TRIGGERS) {
      return {
        success: false,
        message: `Limite atteinte: maximum ${MAX_TRIGGERS} jobs programmés. Supprimez-en avant d'en créer un nouveau.`
      };
    }
    
    // 2. Parse and validate date
    const targetDate = new Date(scheduledDateTime);
    const now = new Date();
    
    if (targetDate <= now) {
      return {
        success: false,
        message: 'La date programmée doit être dans le futur.'
      };
    }
    
    // Minimum 1 minute ahead
    const minDate = new Date(now.getTime() + 60000);
    if (targetDate < minDate) {
      return {
        success: false,
        message: 'La date doit être au moins 1 minute dans le futur.'
      };
    }
    
    // 3. Create the time-based trigger
    const trigger = ScriptApp.newTrigger('executeScheduledJob')
      .timeBased()
      .at(targetDate)
      .create();
    
    const triggerId = trigger.getUniqueId();
    
    // 4. Store job configuration
    const jobData = {
      triggerId: triggerId,
      config: config,
      jobType: jobType,
      scheduledFor: scheduledDateTime,
      createdAt: new Date().toISOString(),
      createdBy: Session.getActiveUser().getEmail(),
      status: 'PENDING',
      jobName: config.fileNamePattern || config.subject || 'Job sans nom'
    };
    
    PropertiesService.getScriptProperties()
      .setProperty(SCHEDULER_PREFIX + triggerId, JSON.stringify(jobData));
    
    // 5. Log the action
    logAction('SCHEDULE_CREATE', `Job programmé pour ${scheduledDateTime} (${jobType})`);
    
    return {
      success: true,
      jobId: triggerId,
      scheduledFor: scheduledDateTime,
      message: `✅ Job programmé pour le ${formatDateFr(targetDate)}`
    };
    
  } catch (error) {
    console.error('scheduleJob error:', error);
    return {
      success: false,
      message: 'Erreur lors de la programmation: ' + error.message
    };
  }
}

/**
 * Callback exécuté par le trigger à l'heure programmée
 * @param {Object} e - Event object from trigger
 */
function executeScheduledJob(e) {
  const triggerId = e.triggerUid;
  const props = PropertiesService.getScriptProperties();
  const jobDataStr = props.getProperty(SCHEDULER_PREFIX + triggerId);
  
  if (!jobDataStr) {
    console.warn('executeScheduledJob: No job data found for trigger', triggerId);
    cleanupTrigger(triggerId);
    return;
  }
  
  try {
    const jobData = JSON.parse(jobDataStr);
    const config = jobData.config;
    const jobType = jobData.jobType;
    
    console.log('Executing scheduled job:', jobType, jobData.jobName);
    logAction('SCHEDULE_EXECUTE', `Démarrage du job: ${jobData.jobName}`);
    
    let result;
    
    switch (jobType) {
      case 'EMAIL':
        // Run email batch
        result = runScheduledEmailBatch(config);
        break;
        
      case 'DOCUMENT':
        // Run document generation batch
        result = runScheduledDocumentBatch(config);
        break;
        
      case 'SLIDES':
        // Run slides batch
        result = runScheduledSlidesBatch(config);
        break;
        
      default:
        result = { success: false, message: 'Type de job inconnu: ' + jobType };
    }
    
    // Update job status
    jobData.status = result.success ? 'COMPLETED' : 'FAILED';
    jobData.completedAt = new Date().toISOString();
    jobData.result = result;
    props.setProperty(SCHEDULER_PREFIX + triggerId, JSON.stringify(jobData));
    
    logAction('SCHEDULE_COMPLETE', `Job terminé: ${jobData.jobName} - ${result.success ? 'Succès' : 'Échec'}`);
    
  } catch (error) {
    console.error('executeScheduledJob error:', error);
    logAction('SCHEDULE_ERROR', `Erreur job ${triggerId}: ${error.message}`);
  } finally {
    // Always cleanup the trigger after execution
    cleanupTrigger(triggerId);
  }
}

/**
 * Run scheduled email batch (internal)
 */
function runScheduledEmailBatch(config) {
  try {
    // Re-fetch data from the original spreadsheet
    const ss = SpreadsheetApp.openById(config.spreadsheetId);
    const sheet = config.sheetName ? ss.getSheetByName(config.sheetName) : ss.getActiveSheet();
    
    if (!sheet) {
      return { success: false, message: 'Feuille introuvable' };
    }
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const rows = data.slice(1);
    
    // Map rows to objects
    const dataObjects = rows.map(row => {
      const obj = {};
      headers.forEach((h, i) => obj[h] = row[i]);
      return obj;
    });
    
    // Use EmailEngine to send
    const emailResult = sendBatchEmails(dataObjects, config.emailConfig, null);
    
    return {
      success: true,
      sent: emailResult.sent,
      failed: emailResult.failed,
      message: `${emailResult.sent} emails envoyés, ${emailResult.failed} échecs`
    };
    
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * Run scheduled document batch (internal)
 */
function runScheduledDocumentBatch(config) {
  try {
    // Open source spreadsheet
    const ss = SpreadsheetApp.openById(config.spreadsheetId);
    const sheet = config.sheetName ? ss.getSheetByName(config.sheetName) : ss.getActiveSheet();
    
    if (!sheet) {
      return { success: false, message: 'Feuille introuvable' };
    }
    
    // Use Engine to process
    const result = processBatch(config, false);
    
    return {
      success: result.status === 'COMPLETE',
      processed: result.processed,
      total: result.total,
      url: result.url,
      message: `${result.processed}/${result.total} documents générés`
    };
    
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * Run scheduled slides batch (internal)
 */
function runScheduledSlidesBatch(config) {
  try {
    const result = processSlidesBatch(config);
    
    return {
      success: result.status === 'COMPLETE',
      processed: result.processed,
      total: result.total,
      url: result.url,
      message: `${result.processed}/${result.total} slides générés`
    };
    
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * Annule un job programmé
 * @param {String} jobId - ID du trigger à annuler
 * @returns {Object} {success, message}
 */
function cancelScheduledJob(jobId) {
  try {
    const props = PropertiesService.getScriptProperties();
    const jobKey = SCHEDULER_PREFIX + jobId;
    
    // Check job exists
    const jobDataStr = props.getProperty(jobKey);
    if (!jobDataStr) {
      return { success: false, message: 'Job introuvable' };
    }
    
    const jobData = JSON.parse(jobDataStr);
    
    // Delete trigger
    cleanupTrigger(jobId);
    
    // Update status instead of deleting (for history)
    jobData.status = 'CANCELLED';
    jobData.cancelledAt = new Date().toISOString();
    props.setProperty(jobKey, JSON.stringify(jobData));
    
    logAction('SCHEDULE_CANCEL', `Job annulé: ${jobData.jobName}`);
    
    return {
      success: true,
      message: `Job "${jobData.jobName}" annulé avec succès`
    };
    
  } catch (error) {
    return { success: false, message: error.message };
  }
}

/**
 * Liste tous les jobs programmés (pending only)
 * @returns {Array} Liste des jobs en attente
 */
function listScheduledJobs() {
  const props = PropertiesService.getScriptProperties();
  const allProps = props.getProperties();
  const jobs = [];
  
  for (const key in allProps) {
    if (key.startsWith(SCHEDULER_PREFIX)) {
      try {
        const jobData = JSON.parse(allProps[key]);
        
        // Only return pending jobs
        if (jobData.status === 'PENDING') {
          jobs.push({
            jobId: jobData.triggerId,
            jobName: jobData.jobName,
            jobType: jobData.jobType,
            scheduledFor: jobData.scheduledFor,
            createdAt: jobData.createdAt
          });
        }
      } catch (e) {
        console.warn('Invalid job data for key:', key);
      }
    }
  }
  
  // Sort by scheduled date
  jobs.sort((a, b) => new Date(a.scheduledFor) - new Date(b.scheduledFor));
  
  return jobs;
}

/**
 * Nettoie les anciens jobs (completed/cancelled older than 7 days)
 */
function cleanupOldJobs() {
  const props = PropertiesService.getScriptProperties();
  const allProps = props.getProperties();
  const cutoffDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  let cleaned = 0;
  
  for (const key in allProps) {
    if (key.startsWith(SCHEDULER_PREFIX)) {
      try {
        const jobData = JSON.parse(allProps[key]);
        
        if (jobData.status !== 'PENDING') {
          const completedDate = new Date(jobData.completedAt || jobData.cancelledAt || jobData.createdAt);
          if (completedDate < cutoffDate) {
            props.deleteProperty(key);
            cleaned++;
          }
        }
      } catch (e) {
        // Invalid data, clean it up
        props.deleteProperty(key);
        cleaned++;
      }
    }
  }
  
  if (cleaned > 0) {
    console.log(`Cleaned up ${cleaned} old scheduler jobs`);
  }
  
  return cleaned;
}

// ============ HELPERS ============

/**
 * Supprime un trigger par son ID
 */
function cleanupTrigger(triggerId) {
  const triggers = ScriptApp.getProjectTriggers();
  for (const trigger of triggers) {
    if (trigger.getUniqueId() === triggerId) {
      ScriptApp.deleteTrigger(trigger);
      return true;
    }
  }
  return false;
}

/**
 * Formate une date en français
 */
function formatDateFr(date) {
  const options = { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  };
  return date.toLocaleDateString('fr-FR', options);
}
