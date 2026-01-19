/**
 * ------------------------------------------------------------------
 * SLIDESENGINE.GS
 * Moteur de fusion pour Google Slides (Certificats, Diplômes, Badges)
 * Ultimate Printer V4
 * ------------------------------------------------------------------
 */

/**
 * Point d'entrée principal pour le merge Slides
 * @param {Object} config - Configuration {spreadsheetId, sheetName, outputType, ...}
 */
function startSlidesMerge(config) {
  if (!config || !config.spreadsheetId) {
    throw new Error("⚠️ Configuration invalide. Veuillez sélectionner un Spreadsheet source.");
  }
  
  const userProperties = PropertiesService.getUserProperties();
  
  // 1. Vérification Quota Freemium
  const quota = checkQuota();
  if (!quota.isPremium && quota.remaining <= 0) {
    return {
      status: 'QUOTA_EXCEEDED',
      message: "Votre kit d'essai est épuisé (700 lignes). Passez à la version Solo ou Pro pour continuer.",
      upgradeUrl: 'https://your-stripe-link.com'
    };
  }
  
  // 2. Récupérer les données du Spreadsheet
  const data = fetchDataFromSpreadsheet(config.spreadsheetId, config.sheetName);
  if (!data || data.length === 0) {
    throw new Error("Aucune donnée trouvée dans le Spreadsheet sélectionné.");
  }
  
  // 3. Limiter au quota restant si non-premium
  let dataToProcess = data;
  if (!quota.isPremium) {
    const maxRows = Math.min(data.length, quota.remaining);
    dataToProcess = data.slice(0, maxRows);
  }
  
  // 4. Copier la présentation template
  const presentation = SlidesApp.getActivePresentation();
  const templateSlide = presentation.getSlides()[0]; // Premier slide = template
  
  // 5. Traiter chaque ligne
  const errors = [];
  dataToProcess.forEach((row, index) => {
    try {
      // Dupliquer le slide template
      const newSlide = templateSlide.duplicate();
      
      // Remplacer les tags
      replaceSlideTags(newSlide, row);
      
      // Ajouter watermark si gratuit
      if (!quota.isPremium) {
        addSlideWatermark(newSlide);
      }
    } catch (e) {
      errors.push({ row: index + 2, error: e.message });
    }
  });
  
  // 6. Supprimer le slide template original
  templateSlide.remove();
  
  // 7. Incrémenter le compteur d'usage
  if (!quota.isPremium) {
    incrementUsage(dataToProcess.length);
  }
  
  // 8. Export selon le type demandé
  let outputUrl;
  if (config.outputType === 'PDF') {
    outputUrl = exportPresentationAsPdf(presentation);
  } else {
    outputUrl = presentation.getUrl();
  }
  
  // 9. Analytics
  try {
    incrementStats(dataToProcess.length);
    logAction("SLIDES_MERGE", `${dataToProcess.length} slides générés.`);
  } catch(e) { console.log(e); }
  
  return {
    status: 'COMPLETE',
    processed: dataToProcess.length,
    total: data.length,
    url: outputUrl,
    errors: errors
  };
}

/**
 * Récupère les données d'un Spreadsheet externe
 */
function fetchDataFromSpreadsheet(spreadsheetId, sheetName) {
  try {
    const ss = SpreadsheetApp.openById(spreadsheetId);
    const sheet = sheetName ? ss.getSheetByName(sheetName) : ss.getActiveSheet();
    
    if (!sheet) throw new Error("Feuille non trouvée: " + sheetName);
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    
    // Convertir en tableau d'objets
    const structured = [];
    for (let i = 1; i < data.length; i++) {
      let obj = {};
      headers.forEach((h, idx) => {
        obj[h.toString()] = data[i][idx];
      });
      structured.push(obj);
    }
    
    return structured;
  } catch (e) {
    throw new Error("Erreur lecture Spreadsheet: " + e.message);
  }
}

/**
 * Remplace les tags {{Variable}} dans un slide
 */
function replaceSlideTags(slide, data) {
  // 1. Parcourir tous les éléments de la page
  const shapes = slide.getShapes();
  
  shapes.forEach(shape => {
    if (shape.getText) {
      const textRange = shape.getText();
      let text = textRange.asString();
      
      // Remplacer chaque variable
      for (let key in data) {
        const value = (data[key] || "").toString();
        const regex = new RegExp(`\\{\\{\\s*${escapeRegex(key)}\\s*\\}\\}`, 'gi');
        text = text.replace(regex, value);
        
        // Support syntaxe alternative *|Key|*
        const altRegex = new RegExp(`\\*\\|${escapeRegex(key)}\\|\\*`, 'gi');
        text = text.replace(altRegex, value);
      }
      
      // Appliquer le nouveau texte
      textRange.setText(text);
    }
  });
  
  // 2. Traiter les images dynamiques (si URLs dans les données)
  processSlideImages(slide, data);
}

/**
 * Échappe les caractères spéciaux pour regex
 */
function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Traite les images dynamiques (QR, Photos, etc.)
 */
function processSlideImages(slide, data) {
  const shapes = slide.getShapes();
  
  shapes.forEach(shape => {
    if (shape.getText) {
      const text = shape.getText().asString();
      
      // QR Code: {{QR:FieldName}}
      const qrMatch = text.match(/\{\{QR:([^}]+)\}\}/);
      if (qrMatch) {
        const fieldName = qrMatch[1].trim();
        const value = data[fieldName] || fieldName;
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(value)}`;
        
        try {
          const blob = UrlFetchApp.fetch(qrUrl).getBlob();
          const position = shape.getLeft();
          const top = shape.getTop();
          const width = shape.getWidth();
          const height = shape.getHeight();
          
          slide.insertImage(blob, position, top, width, height);
          shape.remove();
        } catch (e) {
          console.warn("QR generation failed: " + e.message);
        }
      }
      
      // Image URL: {{IMAGE:FieldName}}
      const imgMatch = text.match(/\{\{IMAGE:([^}]+)\}\}/);
      if (imgMatch) {
        const fieldName = imgMatch[1].trim();
        const imageUrl = data[fieldName];
        
        if (imageUrl && imageUrl.toString().startsWith('http')) {
          try {
            const blob = UrlFetchApp.fetch(imageUrl).getBlob();
            const position = shape.getLeft();
            const top = shape.getTop();
            const width = shape.getWidth();
            const height = shape.getHeight();
            
            slide.insertImage(blob, position, top, width, height);
            shape.remove();
          } catch (e) {
            console.warn("Image fetch failed: " + e.message);
          }
        }
      }
    }
  });
}

/**
 * Ajoute un watermark discret sur le slide (version gratuite)
 */
function addSlideWatermark(slide) {
  const watermark = slide.insertTextBox("Generated by Ultimate Printer", 10, 10, 200, 20);
  watermark.getText().getTextStyle()
    .setFontSize(8)
    .setForegroundColor('#CCCCCC');
}

/**
 * Exporte la présentation en PDF
 */
function exportPresentationAsPdf(presentation) {
  const presentationId = presentation.getId();
  const blob = DriveApp.getFileById(presentationId).getAs(MimeType.PDF);
  
  const fileName = presentation.getName() + '_export.pdf';
  const pdfFile = DriveApp.createFile(blob).setName(fileName);
  
  return pdfFile.getUrl();
}

/**
 * Exporte chaque slide en PNG séparé
 */
function exportSlidesAsPng(presentation) {
  const slides = presentation.getSlides();
  const urls = [];
  
  slides.forEach((slide, index) => {
    const thumbnail = slide.getThumbnail();
    // Note: getThumbnail retourne une URL, pas un blob directement
    urls.push(thumbnail.getUrl());
  });
  
  return urls;
}
