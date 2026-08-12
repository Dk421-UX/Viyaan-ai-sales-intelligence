import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../backend/.env") });

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

const WORKSPACE_ID = "0fdc7644-9939-42d9-9f7b-4d0d03e0cda5";

async function testVariation(name, fn) {
  try {
    const res = await fn();
    if (res.error) {
      console.log(`❌ ${name} Error:`, JSON.stringify(res.error, null, 2));
    } else {
      console.log(`✅ ${name} Success:`, res.count !== undefined ? `count=${res.count}` : `data length=${res.data?.length}`);
    }
  } catch (err) {
    console.log(`❌ ${name} Exception:`, err.message);
  }
}

async function main() {
  await testVariation("Var 1: select count exact, head: true", () => 
    supabase
      .from("employees")
      .select("id, agm_teams!employees_agm_team_id_fkey!inner(id)", { count: "exact", head: true })
      .eq("workspace_id", WORKSPACE_ID)
      .eq("status", "active")
      .is("deleted_at", null)
  );

  await testVariation("Var 2: select count exact, head: false", () => 
    supabase
      .from("employees")
      .select("id, agm_teams!employees_agm_team_id_fkey!inner(id)", { count: "exact", head: false })
      .eq("workspace_id", WORKSPACE_ID)
      .eq("status", "active")
      .is("deleted_at", null)
  );

  await testVariation("Var 3: select count exact, head: true, with filter on nested deleted_at", () => 
    supabase
      .from("employees")
      .select("id, agm_teams!employees_agm_team_id_fkey!inner(id)", { count: "exact", head: true })
      .eq("workspace_id", WORKSPACE_ID)
      .eq("status", "active")
      .is("deleted_at", null)
      .is("agm_teams.deleted_at", null)
  );

  await testVariation("Var 4: select count exact, head: false, with filter on nested deleted_at", () => 
    supabase
      .from("employees")
      .select("id, agm_teams!employees_agm_team_id_fkey!inner(id)", { count: "exact", head: false })
      .eq("workspace_id", WORKSPACE_ID)
      .eq("status", "active")
      .is("deleted_at", null)
      .is("agm_teams.deleted_at", null)
  );

  await testVariation("Var 5: select only id, manually filter or head: false", () => 
    supabase
      .from("employees")
      .select("id, agm_teams!employees_agm_team_id_fkey!inner(id)")
      .eq("workspace_id", WORKSPACE_ID)
      .eq("status", "active")
      .is("deleted_at", null)
      .is("agm_teams.deleted_at", null)
  );
}

main().catch(console.error);
