import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../backend/.env") });

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

const tables = [
  "workspaces",
  "roles",
  "employees",
  "employee_workspace_roles",
  "projects",
  "customers",
  "conversations",
  "customer_memory",
  "knowledge_documents",
  "knowledge_objects",
  "tasks",
  "notifications",
  "audit_logs",
  "ai_logs"
];

async function check() {
  console.log("Checking tables...");
  for (const table of tables) {
    const { data, error } = await supabase.from(table).select("*").limit(1);
    if (error) {
      console.log(`❌ Table ${table} check failed: ${error.message} (${error.code})`);
    } else {
      console.log(`✅ Table ${table} exists!`);
    }
  }

  // Check columns/features
  console.log("\nChecking specific columns...");
  
  // Check conversations audio_url, duration_seconds
  const { data: convs, error: convsErr } = await supabase.from("conversations").select("audio_url, duration_seconds").limit(1);
  if (convsErr) {
    console.log(`❌ Conversations audio/duration columns check failed: ${convsErr.message}`);
  } else {
    console.log("✅ Conversations has audio_url and duration_seconds columns!");
  }

  // Check customer_memory search_vector
  const { data: mems, error: memsErr } = await supabase.from("customer_memory").select("search_vector").limit(1);
  if (memsErr) {
    console.log(`❌ Customer_memory search_vector check failed: ${memsErr.message}`);
  } else {
    console.log("✅ Customer_memory has search_vector column!");
  }

  // Check match_knowledge_objects RPC function
  // We can test by calling it with dummy parameters
  const { data: rpcData, error: rpcErr } = await supabase.rpc("match_knowledge_objects", {
    query_embedding: Array(768).fill(0),
    match_threshold: 0.1,
    match_count: 1,
    filter_workspace_id: "00000000-0000-0000-0000-000000000000"
  });

  if (rpcErr) {
    console.log(`❌ RPC match_knowledge_objects check failed: ${rpcErr.message} (${rpcErr.code})`);
  } else {
    console.log("✅ RPC match_knowledge_objects exists and responded!");
  }
}

check().catch(console.error);
