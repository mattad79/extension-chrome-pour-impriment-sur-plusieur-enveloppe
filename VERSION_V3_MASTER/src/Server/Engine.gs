/**
 * ------------------------------------------------------------------
 * ENGINE.GS
 * Coeur du réacteur V3
 * Implémente : Batching, Logique Conditionnelle, Étiquettes.
 * ------------------------------------------------------------------
 */

const BATCH_SIZE = 50; // Evo #12: Traitement par lots

/**
 * Point d'entrée principal appelé par le Client
 * @param {Object} config - Configuration {templateId, format, ...}
 * @param {boolean} continuePrevious - Si true, reprend le job existant
 */
function startGenerationEngine(config, continuePrevious) {
  if (!config) {
    throw new Error("⚠️ ERREUR D'UTILISATION : Cette fonction ne peut pas être lancée directement depuis l'éditeur. Veuillez passer par le menu '🚀 Ouvrir le Panneau V3' dans l'interface Google Sheets/Docs pour configurer et lancer l'impression.");
  }
  const userProperties = PropertiesService.getUserProperties();
  let jobState;

  if (continuePrevious) {
    // Reprise
    const saved = userProperties.getProperty('CURRENT_JOB');
    if (!saved) throw new Error("Aucun travail en attente trouvé.");
    jobState = JSON.parse(saved);
  } else {
    // Nouveau Job
    jobState = {
      config: config,
      processedIndex: 0,
      totalCount: 0, // Sera rempli plus tard
      outputDocId: null,
      errors: []
    };
    
    // Init Output Doc
    const template = DriveApp.getFileById(config.templateId);
    const newFile = template.makeCopy('Enveloppes_' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'HHmm'));
    jobState.outputDocId = newFile.getId();
    
    // Clear body (sauf si étiquettes ? Non, on vide tout et on reconstruit)
    const doc = DocumentApp.openById(jobState.outputDocId);
    doc.getBody().clear();
    if(config.format !== 'Labels') {
      applyPageFormat(doc, config.format);
    }
    doc.saveAndClose();
  }

  // Récupération des Data
  const data = fetchAllData(config); // Abstraction pour récupérer les data selon Sheets ou Docs
  jobState.totalCount = data.length;

  // Calcul du Batch
  const start = jobState.processedIndex;
  const end = Math.min(start + BATCH_SIZE, data.length);
  const dataBatch = data.slice(start, end);
  
  // PROCESSING DU BATCH
  processBatchItems(jobState.outputDocId, config.templateId, dataBatch, config);

  // Mise à jour de l'état
  jobState.processedIndex = end;
  
  if (jobState.processedIndex >= jobState.totalCount) {
    // FINI
    userProperties.deleteProperty('CURRENT_JOB');
    
    // GENERATION DU NOM FINAL (Smart Naming)
    const pattern = config.fileNamePattern || "Enveloppes - {{Date}}";
    const firstRowItem = data[0] || {}; // Utilise la 1ère ligne pour les variables (Merge global)
    const finalName = generateFileName(pattern, firstRowItem);

    // GESTION DU FORMAT DE SORTIE (Evo #1)
    let docUrl;
    const finalDocFile = DriveApp.getFileById(jobState.outputDocId);
    
    if (jobState.config.outputType === 'PDF') {
      // 1. Convertir en PDF
      const pdfBlob = finalDocFile.getAs(MimeType.PDF);
      const pdfFile = DriveApp.createFile(pdfBlob).setName(finalName + ".pdf");
      docUrl = pdfFile.getUrl();
      
      // 2. Supprimer (Trash) le Google Doc temporaire
      finalDocFile.setTrashed(true);
    } else {
      // Default: Google Doc
      finalDocFile.setName(finalName);
      docUrl = DocumentApp.openById(jobState.outputDocId).getUrl();
    }
    
    // ANALYTICS UPDATE (Phase D)
    try {
      incrementStats(jobState.totalCount);
      logAction("BATCH_COMPLETE", `Traitement de ${jobState.totalCount} items terminé.`);
    } catch(e) { console.log(e); }
    
    return { 
      status: 'COMPLETE', 
      processed: jobState.processedIndex, 
      total: jobState.totalCount,
      url: docUrl 
    };
  } else {
    // A SUIVRE
    userProperties.setProperty('CURRENT_JOB', JSON.stringify(jobState));
    return { 
      status: 'PARTIAL', 
      processed: jobState.processedIndex, 
      total: jobState.totalCount 
    };
  }
}

/**
 * Traite une liste d'éléments et les ajoute au Doc final
 */
function processBatchItems(destDocId, templateId, items, config) {
   const destDoc = DocumentApp.openById(destDocId);
   const destBody = destDoc.getBody();
   const templateFile = DriveApp.getFileById(templateId);
 
   // Pour les étiquettes, on a besoin d'une logique différente (Tableau)
   if (config.format === 'Labels') {
      processLabelsBatch(destBody, templateFile, items, config);
   } else {
      processEnvelopesBatch(destDoc, destBody, templateFile, items, config);
   }
   
   destDoc.saveAndClose();
 }
 
 /**
  * Mode Enveloppes Classique : 1 Page par item
  * [FIX #3] Validation adresses déplacée vers fetchAllData()
  */
 function processEnvelopesBatch(destDoc, destBody, templateFile, items, config) {
   items.forEach((item, index) => {
     // 1. Créer copie temporaire pour merge
     const tempId = templateFile.makeCopy('tmp').getId();
     const tempDoc = DocumentApp.openById(tempId);
     const tempBody = tempDoc.getBody();
     
     // 2. MERGE AVANCÉ (Evo #5)
     performAdvancedMerge(tempBody, item);
     
     // 3. Append to Master
     tempDoc.saveAndClose();
     const flushedBody = DocumentApp.openById(tempId).getBody();
     
     appendBodyContent(destBody, flushedBody);
     
     // Saut de page sauf le dernier
     destBody.appendPageBreak(); 
     
     DriveApp.getFileById(tempId).setTrashed(true);
   });
 }
 
 /**
  * Mode Étiquettes : Remplissage de grille (3 colonnes par défaut)
  * [FIX #3] Validation adresses déplacée vers fetchAllData()
  */
 function processLabelsBatch(destBody, templateFile, items, config) {
   // 1. Définir la structure (Avery 3x8 = 24 labels/page approx)
   const COLS = 3;
   // const ROWS = 8; // On laisse le flow remplir les pages
 
   // 2. Préparer le contenu du template (Une seule fois pour perf)
   const tempId = templateFile.makeCopy('tmp_lbl').getId();
   const tempDoc = DocumentApp.openById(tempId);
   const tempBody = tempDoc.getBody();
   const templateElements = [];
   for(let i=0; i<tempBody.getNumChildren(); i++) {
      templateElements.push(tempBody.getChild(i).copy());
   }
   tempDoc.saveAndClose();
   DriveApp.getFileById(tempId).setTrashed(true);
 
   // 3. Obtenir ou Créer la Table dans le doc de destination
   let table = null;
   // On cherche la dernière table ou on en crée une
   const numChildren = destBody.getNumChildren();
   if (numChildren > 0) {
     const last = destBody.getChild(numChildren - 1);
     if (last.getType() === DocumentApp.ElementType.TABLE) {
        table = last.asTable();
     }
   }
   
   if (!table) {
     table = destBody.appendTable();
   }
 
   // 4. Remplissage
   let currentRow = null;
   if (table.getNumRows() > 0) {
      const lastRow = table.getRow(table.getNumRows() - 1);
      if (lastRow.getNumCells() < COLS) {
         currentRow = lastRow;
      }
   }
 
   items.forEach((item, index) => {
      // Nouvelle ligne nécessaire ?
      if (!currentRow || currentRow.getNumCells() >= COLS) {
         currentRow = table.appendTableRow();
      }
      
      // Création de la cellule
      const cell = currentRow.appendTableCell();
      
      // CLONE DU TEMPLATE DANS LA CELLULE
      cell.clear(); 
      
      templateElements.forEach(el => {
         const type = el.getType();
         let newEl;
         if (type === DocumentApp.ElementType.PARAGRAPH) newEl = cell.appendParagraph(el.copy());
         else if (type === DocumentApp.ElementType.INLINE_IMAGE) newEl = cell.appendImage(el.copy());
         else if (type === DocumentApp.ElementType.TABLE) newEl = cell.appendTable(el.copy());
      });
      
      // MERGE VARIABLES DANS LA CELLULE
      performAdvancedMerge(cell, item);
   });
 }

/**
 * Evo #5 : Logique Conditionnelle & Remplacement Smart
 */
function performAdvancedMerge(body, data) {
  // 1. GESTION DES BLOCS CONDITIONNELS {{#if condition}}...{{/if}}
  // Note: Apps Script replaceText ne supporte pas le multiline facile sur tout le doc.
  // On fait une passe texte par texte sur les paragraphes ?
  // Pour V3, on supporte les conditions INLINE (dans le même paragraphe).
  
  // Ex: {{#if Civilite=M.}}Cher Monsieur{{/if}}
  const regex = /\{\{#if\s+([^=]+)=([^\}]+)\}\}([\s\S]*?)\{\{\/if\}\}/g;
  
  // On doit itérer sur les éléments qui contiennent du texte
  // Pour simplifier, on assume que le body.getText() n'est pas inscriptible direct.
  // On utilise replaceText avec une fonction de callback ? Non, replaceText prend string.
  
  // WORKAROUND : On ne peut pas facilement utiliser de callback avec replaceText.
  // On doit trouver les match, évaluer, et remplacer par la valeur.
  // C'est complexe sans tout casser.
  
  // Approche Simplifiée V3 : On pré-calcule les valeurs conditionnelles si elles sont simples.
  // OU : on assume que l'utilisateur utilise {{#if Civilite=M.}} en espérant que ça marche.
  
  // VRAIE SOLUTION ROBUSTE :
  // On parcourt les Paragraphs.
  const paragraphs = body.getParagraphs();
  paragraphs.forEach(p => {
    let text = p.getText();
    if(text.includes('{{#if')) {
      const newText = text.replace(regex, (match, key, val, content) => {
         const userVal = (data[key.trim()] || "").toString();
         // Condition simple d'égalité
         if(userVal.toLowerCase() === val.trim().toLowerCase()) return content;
         return "";
      });
      if(newText !== text) p.setText(newText);
    }
  });

  // 2. Remplacement des Variables Simples
  for (let key in data) {
     const val = data[key] || "";
     
     // Support Special Tags: {{QR:...}} and {{IMAGE:...}} (Evo #6 & #7)
     // Remplacement standard (Texte)
     body.replaceText(`{{${key}}}`, val);
     body.replaceText(`\\*\\|${key}\\|\\*`, val);
  }

  // 3. POWER FEATURES: QR CODES & IMAGES (Pass textuelle finale)
  
  // A. QR CODES
  const qrRegex = /\{\{QR:([^}]+)\}\}/g; // Penser à scanner le text
  processImageTags(body, data, qrRegex, 'QR');

  // B. BARCODES
  const barRegex = /\{\{BARCODE:([^}]+)\}\}/g;
  processImageTags(body, data, barRegex, 'BARCODE');
  
  // C. IMAGES (URL)
  const imgRegex = /\{\{IMAGE:([^}]+)\}\}/g;
  processImageTags(body, data, imgRegex, 'IMAGE');
}




/**
 * Helper pour traiter les tags d'images (QR, Barcode, Image URL)
 * [FIX #2a] Amélioration du logging
 */
function processImageTags(body, data, regex, type) {
  let found = true;
  while (found) {
    // On doit ré-évaluer findText car la structure change quand on insère une image
    const element = body.findText(regex.source);
    if (!element) {
      found = false; 
    } else {
      const match = element.getElement();
      const text = match.getText();
      // Extraction de la clé (ex: "Nom" dans {{QR:Nom}})
      // Attention findText retourne l'élément complet, il faut re-matcher le string
      const fullMatchString = text.match(regex);
      if(fullMatchString && fullMatchString.length > 0) {
         const fullTag = fullMatchString[0];
         const key = fullMatchString[1];
         const value = (data[key] || key).toString(); // Si pas dans data, on prend la clé comme valeur brute
         
         if (value) {
            // Génération du Blob
            let blob = null;
            if (type === 'QR') {
               const url = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(value)}`;
               blob = UrlFetchApp.fetch(url).getBlob();
            } else if (type === 'BARCODE') {
               // API librebarcode ou autre
               const url = `https://bwipjs-api.metafloor.com/?bcid=code128&text=${encodeURIComponent(value)}&scale=2`;
               blob = UrlFetchApp.fetch(url).getBlob();
            } else if (type === 'IMAGE') {
               // C'est une URL directe (ex: signature)
               if(value.startsWith('http')) {
                 try { blob = UrlFetchApp.fetch(value).getBlob(); } 
                 catch(e) { console.warn(`⚠️ Image fetch failed for ${value}: ${e.message}`); }
               }
            }
            
            if (blob) {
               // Remplacement
               const startOffset = match.getStartOffset();
               const endOffset = match.getEndOffsetInclusive();
               match.deleteText(startOffset, endOffset); // Supprime le tag
               const img = match.getParent().asParagraph().insertInlineImage(startOffset, blob);
               
               // Resize si besoin (ex: QR code standard)
               if(type === 'QR') { img.setWidth(100).setHeight(100); }
               if(type === 'BARCODE') { img.setHeight(50); }
               if(type === 'IMAGE') { img.setWidth(150); } // Taille par défaut signature
            } else {
               // Fallback: remove tag
               match.deleteText(match.getStartOffset(), match.getEndOffsetInclusive());
            }
         }
      }
    }
  }
}

/**
 * Helper: Copie le contenu d'un body à l'autre
 */
function appendBodyContent(dest, src) {
  const total = src.getNumChildren();
  for (let j = 0; j < total; j++) {
    const elt = src.getChild(j).copy();
    const type = elt.getType();
    if (type == DocumentApp.ElementType.PARAGRAPH) dest.appendParagraph(elt);
    else if (type == DocumentApp.ElementType.TABLE) dest.appendTable(elt);
    else if (type == DocumentApp.ElementType.LIST_ITEM) dest.appendListItem(elt);
    else if (type == DocumentApp.ElementType.INLINE_IMAGE) dest.appendImage(elt);
  }
}

/**
 * Helper: Format de page
 */
function applyPageFormat(doc, format) {
   const f = 2.83465; // pts per mm
   let w, h;
   
   // ISO Envelopes
   if (format === 'DL') { w=220; h=110; }
   else if (format === 'C4') { w=324; h=229; }
   else if (format === 'C5') { w=229; h=162; }
   else if (format === 'C6') { w=162; h=114; }
   
   // US Envelopes (inches to mm approx for logic, or direct pts)
   // #10 = 4.125 x 9.5 in = 104.8 x 241.3 mm
   else if (format === 'US_10') { w=241.3; h=104.8; }
   // Monarch = 3.875 x 7.5 in = 98.4 x 190.5 mm
   else if (format === 'US_Monarch') { w=190.5; h=98.4; }
   
   // ISO Paper
   else if (format === 'A3') { w=297; h=420; }
   else if (format === 'A4') { w=210; h=297; }
   else if (format === 'A5') { w=148; h=210; }
   else if (format === 'B4') { w=250; h=353; }
   else if (format === 'B5') { w=176; h=250; }
   
   // US Paper
   // Letter = 8.5 x 11 in = 215.9 x 279.4 mm
   else if (format === 'US_Letter') { w=215.9; h=279.4; }
   // Legal = 8.5 x 14 in = 215.9 x 355.6 mm
   else if (format === 'US_Legal') { w=215.9; h=355.6; }
   // Tabloid = 11 x 17 in = 279.4 x 431.8 mm
   else if (format === 'US_Tabloid') { w=279.4; h=431.8; }
   
   // Default to A4 if unknown
   else { w=210; h=297; } 
   
   doc.getBody().setPageWidth(w*f).setPageHeight(h*f);
   doc.getBody().setMarginTop(10*f).setMarginBottom(10*f).setMarginLeft(10*f).setMarginRight(10*f);
}

/**
 * Data Fetcher Abstraction
 * [FIX #3] Validation adresses centralisée ici
 * [FIX #4] Validation inputs numériques
 */
function fetchAllData(config) {
   try {
     const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
     const data = sheet.getDataRange().getValues(); // Headers inclus
     const headers = data[0];
     
     // Mapping array -> object
     let structured = [];
     for(let i=1; i<data.length; i++) {
        let obj = {};
        headers.forEach((h, idx) => {
           obj[h.toString()] = data[i][idx];
        });
        
        // --- EVO #1: SMART FILTERING ---
        if (config.filter && config.filter.enabled) {
           const col = config.filter.col;
           const val = config.filter.val;
           const op = config.filter.op;
           const itemVal = (obj[col] || "").toString().toLowerCase();
           const filterVal = (val || "").toString().toLowerCase();
           
           let keep = true;
           if (op === '==') keep = (itemVal == filterVal);
           else if (op === '!=') keep = (itemVal != filterVal);
           else if (op === 'contains') keep = (itemVal.includes(filterVal));
           else if (op === '!empty') keep = (itemVal.trim() !== "");
           
           if (!keep) continue; // Skip this item
        }
        
        structured.push(obj);
     }
     
     // --- EVO #14: ROW SELECTION ---
     // [FIX #4] Validation inputs numériques
     if (config.rowSelection && config.rowSelection.enabled) {
        const start = parseInt(config.rowSelection.start) || 2;
        const end = parseInt(config.rowSelection.end) || 0;
        
        // Fix: Validation inputs numériques
        if (end && end < start) {
          console.warn(`⚠️ Row selection invalid: start(${start}) > end(${end}). Using all rows.`);
        } else {
          // Adjust indices: structured[0] = row 2 of sheet (first data row)
          const startIdx = Math.max(0, start - 2);
          const endIdx = end ? Math.min(structured.length, end - 1) : structured.length;
          structured = structured.slice(startIdx, endIdx);
        }
     }
     
     // --- EVO #6: ADDRESS VALIDATION (Centralisé - FIX #3) ---
     if (config.validateAddress) {
       const validatedData = [];
       for (const item of structured) {
         if (validateAddress(item, null)) { // Clé API gérée côté serveur
           validatedData.push(item);
         } else {
           console.log("🚫 Adresse Invalide (Skipped): " + JSON.stringify(item));
         }
       }
       structured = validatedData;
     }
     
     return structured;
   } catch(e) {
     return []; // Cas "Docs standalone" sans data source
   }
}

/**
 * EVO #6: ADDRESS VALIDATION HELPER
 * Returns true if address seems valid, false otherwise.
 * [FIX #2b] Amélioration du logging
 */
function validateAddress(item, apiKey) {
  // 1. Construct Address String
  // On cherche des colonnes standards
  const parts = [];
  ['Adresse', 'Address', 'Rue', 'Street', 'CP', 'Zip', 'Ville', 'City', 'Pays', 'Country'].forEach(k => {
     // Recherche insensible à la casse
     const key = Object.keys(item).find(ik => ik.toLowerCase() === k.toLowerCase());
     if(key && item[key]) parts.push(item[key]);
  });
  
  if(parts.length === 0) return true; // Pas d'adresse détectée = on ne bloque pas
  
  const fullAddress = parts.join(", ");
  
  // 2. Call Maps Service
  try {
     // Use built-in Maps Service (Simple, Quota based)
     // Si API Key fournie (Advanced), on pourrait utiliser UrlFetch, mais Maps.newGeocoder est plus simple intégrée.
     // Maps.setAuthentication(apiKey); // Note: GAS Maps service doesn't use API Key directly this way usually.
     
     const response = Maps.newGeocoder().setLanguage('fr').geocode(fullAddress);
     
     // Check results
     if (response.status === 'OK' && response.results.length > 0) {
        // Strict check: location_type ROOFTOP or RANGE_INTERPOLATED ?
        // For general use, OK is enough.
        return true;
     } else {
        return false;
     }
  } catch(e) {
     console.warn("⚠️ Address Validation Error: " + e.message);
     return true; // Fail safe: print anyway if error
  }
}

/**
 * Helper: Générateur de Nom Intelligent
 */
function generateFileName(pattern, dataRow) {
  let name = pattern;
  
  // 1. Date variables
  const now = new Date();
  const dateStr = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  name = name.replace(/\{\{Date\}\}/gi, dateStr);
  
  // 2. Data variables (Simple replace)
  if (dataRow) {
    for (let key in dataRow) {
      const val = dataRow[key];
      // Replace all occurrences using split/join
      name = name.split('{{' + key + '}}').join(val);
    }
  }
  
  // Cleanup incase of unused vars or empty
  if (!name || name.trim() === "") return "Document sans titre";
  return name;
}
