/**
 * Konvertiert Supabase-Nodes in n8n Workflows zu PostgreSQL-Nodes
 * 
 * Aufruf: node scripts/convert-supabase-to-postgres.js [workflow-dir]
 * Default: n8n_workflows/
 * 
 * Wandelt um:
 * - n8n-nodes-base.supabase → n8n-nodes-base.postgres
 * - Supabase Credentials → PostgreSQL Credentials ("Maintenance Copilot DB")
 * - Supabase Operationen → PostgreSQL SQL Queries
 */

const path = require('path');
const fs = require('fs');

const workflowsDir = path.resolve(__dirname, '..', process.argv[2] || 'n8n_workflows');

if (!fs.existsSync(workflowsDir)) {
  console.error('❌ Ordner nicht gefunden:', workflowsDir);
  process.exit(1);
}

const files = fs.readdirSync(workflowsDir).filter((f) => f.endsWith('.json'));

console.log('🔄 Konvertiere Supabase → PostgreSQL in Workflows\n');
console.log('Ordner:', workflowsDir);
console.log('Dateien:', files.length, '\n');

// Mapping von Supabase Operationen zu PostgreSQL Queries
function convertSupabaseOperation(operation, tableId, params = {}) {
  const tableName = `"${tableId}"`; // Tabellennamen in Anführungszeichen für PostgreSQL
  
  switch (operation) {
    case 'getAll':
      return {
        operation: 'executeQuery',
        query: `SELECT * FROM ${tableName}${params.returnAll ? '' : ' LIMIT 100'}`,
        options: {}
      };
    
    case 'get':
      // get benötigt normalerweise eine ID
      return {
        operation: 'executeQuery',
        query: `SELECT * FROM ${tableName} WHERE id = $1`,
        additionalFields: {
          queryParameters: params.id ? [params.id] : []
        },
        options: {}
      };
    
    case 'insert':
      // insert - generisch, muss angepasst werden
      return {
        operation: 'executeQuery',
        query: `INSERT INTO ${tableName} DEFAULT VALUES RETURNING *`,
        options: {}
      };
    
    case 'update':
      // update - generisch
      return {
        operation: 'executeQuery',
        query: `UPDATE ${tableName} SET ... WHERE id = $1 RETURNING *`,
        options: {}
      };
    
    case 'delete':
      return {
        operation: 'executeQuery',
        query: `DELETE FROM ${tableName} WHERE id = $1 RETURNING *`,
        options: {}
      };
    
    default:
      // Fallback: SELECT *
      return {
        operation: 'executeQuery',
        query: `SELECT * FROM ${tableName}`,
        options: {}
      };
  }
}

function convertNode(node) {
  if (node.type !== 'n8n-nodes-base.supabase') {
    return node; // Nicht ändern
  }
  
  const params = node.parameters || {};
  const operation = params.operation || 'getAll';
  const tableId = params.tableId || '';
  
  // Konvertiere zu PostgreSQL Node
  const postgresParams = convertSupabaseOperation(operation, tableId, params);
  
  // Neue Node-Struktur
  const newNode = {
    ...node,
    type: 'n8n-nodes-base.postgres',
    typeVersion: 2,
    parameters: postgresParams,
    credentials: {
      postgres: {
        id: '1', // Wird von n8n beim Import gesetzt
        name: 'Maintenance Copilot DB'
      }
    }
  };
  
  // Entferne alte Supabase-spezifische Felder
  delete newNode.credentials?.supabaseApi;
  
  // Passe Node-Namen an
  if (newNode.name) {
    newNode.name = newNode.name.replace(/Supabase|supabase/gi, 'PostgreSQL');
  }
  
  return newNode;
}

function convertWorkflow(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const workflow = JSON.parse(raw);
    
    let changed = false;
    const convertedNodes = workflow.nodes.map(node => {
      const converted = convertNode(node);
      if (converted !== node) {
        changed = true;
      }
      return converted;
    });
    
    if (!changed) {
      return { ok: true, changed: false, name: workflow.name || path.basename(filePath) };
    }
    
    // Backup erstellen
    const backupPath = filePath + '.supabase-backup';
    fs.writeFileSync(backupPath, raw);
    
    // Workflow mit konvertierten Nodes speichern
    workflow.nodes = convertedNodes;
    fs.writeFileSync(filePath, JSON.stringify(workflow, null, 2));
    
    return { 
      ok: true, 
      changed: true, 
      name: workflow.name || path.basename(filePath),
      backup: backupPath
    };
  } catch (e) {
    console.error('  ❌ Fehler:', filePath, e.message);
    return { ok: false, name: path.basename(filePath), error: e.message };
  }
}

async function main() {
  const results = { ok: 0, changed: 0, unchanged: 0, fail: 0 };
  
  for (const f of files) {
    const filePath = path.join(workflowsDir, f);
    console.log(`📄 ${f}:`);
    
    const result = convertWorkflow(filePath);
    
    if (result.ok) {
      results.ok++;
      if (result.changed) {
        results.changed++;
        console.log(`  ✅ Konvertiert (Backup: ${path.basename(result.backup)})`);
      } else {
        results.unchanged++;
        console.log(`  ⏭️  Keine Supabase-Nodes gefunden`);
      }
    } else {
      results.fail++;
      console.log(`  ❌ Fehler: ${result.error}`);
    }
    console.log('');
  }
  
  console.log('📊 Zusammenfassung:');
  console.log(`  ✅ Erfolgreich: ${results.ok}`);
  console.log(`  🔄 Konvertiert: ${results.changed}`);
  console.log(`  ⏭️  Unverändert: ${results.unchanged}`);
  console.log(`  ❌ Fehlgeschlagen: ${results.fail}`);
  
  if (results.changed > 0) {
    console.log('\n💡 Nächste Schritte:');
    console.log('  1. Prüfe die konvertierten Workflows');
    console.log('  2. Passe SQL-Queries bei Bedarf an');
    console.log('  3. Importiere die Workflows in n8n');
    console.log('  4. Stelle sicher, dass "Maintenance Copilot DB" Credential existiert');
  }
}

main().catch((err) => {
  console.error('❌ Fehler:', err);
  process.exit(1);
});
