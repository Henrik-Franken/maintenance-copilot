/**
 * Entfernt IDs aus Dateinamen in n8n_workflows/
 * 
 * Beispiel:
 * 9hsNWxFYQEYz3uKD-Get_Teams.json → Get_Teams.json
 * 
 * Aufruf: node scripts/remove-ids-from-filenames.js [workflow-dir]
 */

const path = require('path');
const fs = require('fs');

const workflowsDir = path.resolve(__dirname, '..', process.argv[2] || 'n8n_workflows');

if (!fs.existsSync(workflowsDir)) {
  console.error('❌ Ordner nicht gefunden:', workflowsDir);
  process.exit(1);
}

const files = fs.readdirSync(workflowsDir).filter((f) => f.endsWith('.json'));

console.log('🔄 Entferne IDs aus Dateinamen\n');
console.log('Ordner:', workflowsDir);
console.log('Dateien:', files.length, '\n');

function removeIdFromFilename(filename) {
  // Pattern: ID-Name.json oder ID_Name.json
  // ID ist normalerweise 16 Zeichen vor dem Bindestrich
  const match = filename.match(/^[A-Za-z0-9]{16}[-_](.+)$/);
  if (match) {
    return match[1]; // Nur der Teil nach dem Bindestrich
  }
  return filename; // Keine ID gefunden, unverändert
}

let renamed = 0;
let skipped = 0;

for (const file of files) {
  const oldPath = path.join(workflowsDir, file);
  const newName = removeIdFromFilename(file);
  const newPath = path.join(workflowsDir, newName);
  
  if (file === newName) {
    console.log(`⏭️  ${file} (keine ID gefunden)`);
    skipped++;
    continue;
  }
  
  // Prüfe ob Ziel-Datei bereits existiert
  if (fs.existsSync(newPath) && oldPath !== newPath) {
    console.log(`⚠️  ${file} → ${newName} (Ziel existiert bereits, übersprungen)`);
    skipped++;
    continue;
  }
  
  try {
    fs.renameSync(oldPath, newPath);
    console.log(`✅ ${file} → ${newName}`);
    renamed++;
    
    // Benenne auch Backup-Dateien um, falls vorhanden
    const backupOldPath = oldPath + '.supabase-backup';
    const backupNewPath = newPath + '.supabase-backup';
    if (fs.existsSync(backupOldPath)) {
      fs.renameSync(backupOldPath, backupNewPath);
      console.log(`   📦 Backup umbenannt: ${path.basename(backupOldPath)} → ${path.basename(backupNewPath)}`);
    }
  } catch (e) {
    console.error(`❌ Fehler beim Umbenennen von ${file}:`, e.message);
  }
}

console.log('\n📊 Zusammenfassung:');
console.log(`  ✅ Umbenannt: ${renamed}`);
console.log(`  ⏭️  Übersprungen: ${skipped}`);
