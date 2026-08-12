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

async function main() {
  console.log("Testing getPerformanceForOrg query with explicit filters...");
  const { data: orgPerf, error: orgError } = await supabase
    .from("employee_performance")
    .select(`
      *,
      employees!employee_performance_employee_id_fkey!inner(
        id,
        full_name,
        employee_code,
        status,
        deleted_at,
        agm_team_id,
        agm_teams!employees_agm_team_id_fkey!inner(team_name, deleted_at)
      )
    `)
    .eq("workspace_id", WORKSPACE_ID)
    .eq("employees.status", "active")
    .is("employees.deleted_at", null)
    .is("employees.agm_teams.deleted_at", null);

  if (orgError) {
    console.error("❌ getPerformanceForOrg Error:", orgError);
  } else {
    console.log("✅ getPerformanceForOrg Success, count:", orgPerf.length);
  }

  console.log("\nTesting getActiveEmployeesCount query with explicit filters...");
  const { count, error: countError } = await supabase
    .from("employees")
    .select("id, agm_teams!employees_agm_team_id_fkey!inner(id)", { count: "exact", head: true })
    .eq("workspace_id", WORKSPACE_ID)
    .eq("status", "active")
    .is("deleted_at", null)
    .is("agm_teams.deleted_at", null);

  if (countError) {
    console.error("❌ getActiveEmployeesCount Error:", countError);
  } else {
    console.log("✅ getActiveEmployeesCount Success, count:", count);
  }
}

main().catch(console.error);
