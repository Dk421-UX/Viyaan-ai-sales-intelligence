import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../backend/.env") });

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

async function main() {
  const tables = ["customers", "conversations", "customer_memory", "tasks", "employees", "projects"];
  for (const t of tables) {
    const { data, error } = await supabase.from(t).select("*").limit(5);
    if (error) {
      console.error(`Error fetching ${t}:`, error);
    } else {
      console.log(`\n--- TABLE: ${t} (Count: ${data?.length || 0}) ---`);
      console.log(JSON.stringify(data, null, 2));
    }
  }
}

main().catch(console.error);
