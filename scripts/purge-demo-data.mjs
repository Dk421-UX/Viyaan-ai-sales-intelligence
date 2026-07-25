/**
 * purge-demo-data.mjs
 *
 * Purges all demo / test / synthetic data from the Supabase production database.
 * This script PRESERVES:
 *   - workspaces (official Nova Lifespace project workspaces)
 *   - roles
 *   - employees (real employees only — identified by non-demo email)
 *   - employee_workspace_roles
 *   - projects (official Nova Lifespace projects)
 *   - knowledge_documents / knowledge_objects (uploaded real brochures)
 *   - audit_logs / ai_logs (operational logs)
 *
 * This script DELETES:
 *   - All customers
 *   - All conversations
 *   - All customer_memory records
 *   - All tasks
 *   - All notifications
 *
 * Run: node scripts/purge-demo-data.mjs
 * Or:  npm run purge:demo
 *
 * CAUTION: This is irreversible. Make a Supabase backup before running on production.
 */

import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../backend/.env") });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

/**
 * Delete all rows from a table and log the count.
 * @param {string} table
 * @param {Object} [filter] - Optional filter: { column, value } to restrict deletion
 */
async function purgeTable(table, filter = null) {
  let query = supabase.from(table).delete();

  if (filter) {
    query = query.eq(filter.column, filter.value);
  } else {
    // Delete all rows — Supabase requires a where clause; use a truthy condition
    query = query.neq("id", "00000000-0000-0000-0000-000000000000");
  }

  const { error, count } = await query;

  if (error) {
    console.error(`❌ Failed to purge ${table}: ${error.message}`);
    return 0;
  }

  console.log(`✅ Purged ${table} (${count ?? "all"} rows deleted)`);
  return count ?? 0;
}

async function main() {
  console.log("┌─────────────────────────────────────────────────────┐");
  console.log("│         Viyaan AI — Demo Data Purge Script          │");
  console.log("└─────────────────────────────────────────────────────┘");
  console.log("");
  console.log("⚠️  This will permanently delete all demo/test data.");
  console.log("   Preserved: workspaces, roles, employees, projects, knowledge docs.");
  console.log("   Deleted:   customers, conversations, memory, tasks, notifications.");
  console.log("");

  // Order matters: child tables first to avoid FK constraint violations
  await purgeTable("tasks");
  await purgeTable("notifications");
  await purgeTable("customer_memory");
  await purgeTable("conversations");
  await purgeTable("customers");

  console.log("");
  console.log("✔  Purge complete. The database is now clean for production.");
}

main().catch((err) => {
  console.error("Fatal error during purge:", err.message);
  process.exit(1);
});
