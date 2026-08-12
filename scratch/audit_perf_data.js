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
  console.log("Auditing performance database data...");

  const { data: teams } = await supabase.from("agm_teams").select("id, team_name, deleted_at");
  console.log("\n=== AGM TEAMS ===");
  console.log(teams);

  const { data: employees } = await supabase.from("employees").select("id, full_name, status, agm_team_id, deleted_at");
  console.log("\n=== EMPLOYEES ===");
  console.log(employees);

  const currentMonthStart = "2026-08-01";
  const currentMonthEnd = "2026-08-31";

  const { data: perf } = await supabase
    .from("employee_performance")
    .select(`
      *,
      employees!employee_performance_employee_id_fkey!inner(
        id,
        full_name,
        status,
        deleted_at,
        agm_team_id
      )
    `)
    .gte("date", currentMonthStart)
    .lte("date", currentMonthEnd)
    .is("deleted_at", null);

  console.log("\n=== PERFORMANCE ENTRIES ===");
  console.log(JSON.stringify(perf, null, 2));
}

main().catch(console.error);
