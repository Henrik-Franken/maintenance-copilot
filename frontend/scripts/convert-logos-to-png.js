const fs = require('fs');
const path = require('path');

// Magenta Farbe
const MAGENTA = '#E20074';

async function convertSvgToPngWithColorReplace(svgPath, pngPath) {
  try {
    // Lese SVG
    let svgContent = fs.readFileSync(svgPath, 'utf-8');
    
    // Ersetze weiße Farbe mit Magenta
    svgContent = svgContent.replace(/#fff/gi, MAGENTA);
    svgContent = svgContent.replace(/#ffffff/gi, MAGENTA);
    svgContent = svgContent.replace(/fill:\s*#fff/gi, `fill: ${MAGENTA}`);
    svgContent = svgContent.replace(/fill:\s*white/gi, `fill: ${MAGENTA}`);
    svgContent = svgContent.replace(/fill="\s*#fff\s*"/gi, `fill="${MAGENTA}"`);
    svgContent = svgContent.replace(/fill="\s*white\s*"/gi, `fill="${MAGENTA}"`);
    
    // Speichere modifiziertes SVG temporär
    const tempSvgPath = path.join(path.dirname(pngPath), 'temp_tsi_magenta.svg');
    fs.writeFileSync(tempSvgPath, svgContent);
    
    // Versuche mit sharp zu konvertieren
    try {
      const sharp = require('sharp');
      
      // Konvertiere SVG zu PNG
      await sharp(tempSvgPath)
        .resize(1530, 314, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(pngPath);
      
      // Lösche temporäres SVG
      fs.unlinkSync(tempSvgPath);
      
      console.log(`✓ Konvertiert: ${path.basename(svgPath)} → ${path.basename(pngPath)}`);
      return true;
    } catch (sharpError) {
      console.log('Sharp nicht verfügbar, versuche alternativen Ansatz...');
      // Fallback: Verwende puppeteer oder andere Methode
      throw sharpError;
    }
  } catch (error) {
    console.error(`Fehler bei Konvertierung von ${svgPath}:`, error.message);
    return false;
  }
}

async function main() {
  const logosDir = path.join(__dirname, '../public/logos');
  const rootDir = path.join(__dirname, '../..');
  
  // TSI Logo: SVG zu PNG mit Magenta
  const tsiSvgPath = path.join(rootDir, 'TSI Logo.svg');
  const tsiPngPath = path.join(logosDir, 'tsi-logo.png');
  
  // DTC Logo: Bereits PNG, nur kopieren falls nötig
  const dtcPngSource = path.join(rootDir, 'DTC Logo.png');
  const dtcPngDest = path.join(logosDir, 'dtc-logo.png');
  
  console.log('Konvertiere Logos...');
  
  // Konvertiere TSI Logo
  if (fs.existsSync(tsiSvgPath)) {
    await convertSvgToPngWithColorReplace(tsiSvgPath, tsiPngPath);
  } else {
    console.log('TSI Logo.svg nicht gefunden im Root-Verzeichnis');
  }
  
  // Kopiere DTC Logo falls noch nicht vorhanden
  if (fs.existsSync(dtcPngSource) && !fs.existsSync(dtcPngDest)) {
    fs.copyFileSync(dtcPngSource, dtcPngDest);
    console.log(`✓ Kopiert: DTC Logo.png → dtc-logo.png`);
  }
  
  // Lösche alte SVG-Datei
  const oldSvgPath = path.join(logosDir, 'tsi-logo.svg');
  if (fs.existsSync(oldSvgPath)) {
    fs.unlinkSync(oldSvgPath);
    console.log('✓ Alte SVG-Datei gelöscht');
  }
  
  console.log('\n✓ Logo-Konvertierung abgeschlossen!');
}

main().catch(console.error);
