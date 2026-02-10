const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

async function getImageDimensions(imagePath) {
  const metadata = await sharp(imagePath).metadata();
  return {
    width: metadata.width,
    height: metadata.height,
    aspectRatio: metadata.width / metadata.height
  };
}

async function resizeLogoToAspectRatio(inputPath, outputPath, targetAspectRatio, preserveWidth = null) {
  try {
    const metadata = await sharp(inputPath).metadata();
    const currentAspectRatio = metadata.width / metadata.height;
    
    let newWidth, newHeight;
    
    if (preserveWidth) {
      // Behalte die Breite bei und passe nur die Höhe an
      newWidth = preserveWidth;
      newHeight = Math.round(preserveWidth / targetAspectRatio);
    } else {
      // Verwende die größere Dimension als Basis
      const baseDimension = Math.max(metadata.width, metadata.height);
      if (currentAspectRatio > targetAspectRatio) {
        // Bild ist breiter - Breite als Basis
        newWidth = baseDimension;
        newHeight = Math.round(baseDimension / targetAspectRatio);
      } else {
        // Bild ist höher - Höhe als Basis
        newHeight = baseDimension;
        newWidth = Math.round(baseDimension * targetAspectRatio);
      }
    }
    
    // Verwende temporäre Datei wenn Input und Output gleich sind
    const tempPath = inputPath === outputPath 
      ? outputPath.replace('.png', '_temp.png')
      : outputPath;
    
    await sharp(inputPath)
      .resize(newWidth, newHeight, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png()
      .toFile(tempPath);
    
    // Wenn temporäre Datei verwendet wurde, umbenennen
    if (inputPath === outputPath && tempPath !== outputPath) {
      fs.unlinkSync(outputPath);
      fs.renameSync(tempPath, outputPath);
    }
    
    const newMetadata = await sharp(outputPath).metadata();
    const finalAspectRatio = newMetadata.width / newMetadata.height;
    
    console.log(`  ${path.basename(inputPath)}: ${metadata.width}x${metadata.height} (${currentAspectRatio.toFixed(2)}) → ${newMetadata.width}x${newMetadata.height} (${finalAspectRatio.toFixed(2)})`);
    
    return { width: newMetadata.width, height: newMetadata.height, aspectRatio: finalAspectRatio };
  } catch (error) {
    console.error(`Fehler bei ${inputPath}:`, error.message);
    throw error;
  }
}

async function main() {
  const logosDir = path.join(__dirname, '../public/logos');
  const dtcPath = path.join(logosDir, 'dtc-logo.png');
  const tsiPath = path.join(logosDir, 'tsi-logo.png');
  
  console.log('Prüfe Seitenverhältnisse der Logos...\n');
  
  // Prüfe DTC Logo
  const dtcDims = await getImageDimensions(dtcPath);
  console.log(`DTC Logo: ${dtcDims.width}x${dtcDims.height} (Seitenverhältnis: ${dtcDims.aspectRatio.toFixed(2)})`);
  
  // Prüfe TSI Logo
  const tsiDims = await getImageDimensions(tsiPath);
  console.log(`TSI Logo: ${tsiDims.width}x${tsiDims.height} (Seitenverhältnis: ${tsiDims.aspectRatio.toFixed(2)})\n`);
  
  // Bestimme Ziel-Seitenverhältnis (verwende das des DTC Logos als Referenz)
  const targetAspectRatio = dtcDims.aspectRatio;
  console.log(`Ziel-Seitenverhältnis: ${targetAspectRatio.toFixed(2)} (basierend auf DTC Logo)\n`);
  
  // Stelle sicher, dass wir die Originalgrößen verwenden
  // Wenn Backups existieren, verwende diese
  const dtcBackup = path.join(logosDir, 'dtc-logo-backup.png');
  const tsiBackup = path.join(logosDir, 'tsi-logo-backup.png');
  
  if (fs.existsSync(dtcBackup)) {
    const backupDims = await getImageDimensions(dtcBackup);
    if (backupDims.width > dtcDims.width) {
      console.log('Stelle DTC Logo aus Backup wieder her...');
      fs.copyFileSync(dtcBackup, dtcPath);
      const restoredDims = await getImageDimensions(dtcPath);
      console.log(`  Wiederhergestellt: ${restoredDims.width}x${restoredDims.height}\n`);
    }
  } else {
    // Erstelle Backup
    fs.copyFileSync(dtcPath, dtcBackup);
  }
  
  if (fs.existsSync(tsiBackup)) {
    const backupDims = await getImageDimensions(tsiBackup);
    if (backupDims.width > tsiDims.width) {
      console.log('Stelle TSI Logo aus Backup wieder her...');
      fs.copyFileSync(tsiBackup, tsiPath);
      const restoredDims = await getImageDimensions(tsiPath);
      console.log(`  Wiederhergestellt: ${restoredDims.width}x${restoredDims.height}\n`);
    }
  } else {
    // Erstelle Backup
    fs.copyFileSync(tsiPath, tsiBackup);
  }
  
  // Lade aktualisierte Dimensionen
  const dtcDimsUpdated = await getImageDimensions(dtcPath);
  const tsiDimsUpdated = await getImageDimensions(tsiPath);
  
  console.log('Passe Logos an...\n');
  
  // Verwende die Breite des größeren Logos als Zielbreite
  const targetWidth = Math.max(dtcDimsUpdated.width, tsiDimsUpdated.width);
  const dtcNew = await resizeLogoToAspectRatio(dtcPath, dtcPath, targetAspectRatio, targetWidth);
  const tsiNew = await resizeLogoToAspectRatio(tsiPath, tsiPath, targetAspectRatio, targetWidth);
  
  console.log('\n✓ Beide Logos haben jetzt das gleiche Seitenverhältnis!');
  console.log(`  Finales Seitenverhältnis: ${targetAspectRatio.toFixed(2)}`);
}

main().catch(console.error);
