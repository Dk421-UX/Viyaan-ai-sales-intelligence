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
  console.log("=== WORKSPACES ===");
  const { data: workspaces, error: wsErr } = await supabase.from("workspaces").select("*");
  console.log(JSON.stringify(workspaces, null, 2));

  console.log("\n=== AGM TEAMS ===");
  const { data: teams, error: teamErr } = await supabase.from("agm_teams").select("*");
  console.log(JSON.stringify(teams, null, 2));

  console.log("\n=== EMPLOYEES ===");
  const { data: employees, error: empErr } = await supabase.from("employees").select("*");
  console.log(JSON.stringify(employees, null, 2));

  console.log("\n=== ROLES ===");
  const { data: roles, error: roleErr } = await supabase.from("employee_workspace_roles").select("*");
  console.log(JSON.stringify(roles, null, 2));
}

main().catch(console.error);
