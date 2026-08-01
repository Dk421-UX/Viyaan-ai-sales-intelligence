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
  // Find Suresh
  const { data: suresh } = await supabase
    .from("employees")
    .select("id")
    .eq("full_name", "Suresh")
    .maybeSingle();

  if (!suresh) {
    console.error("Suresh employee not found.");
    return;
  }

  console.log("Suresh ID:", suresh.id);

  // Find Suresh Team
  const { data: team } = await supabase
    .from("agm_teams")
    .select("id")
    .eq("team_name", "Suresh Team")
    .maybeSingle();

  if (!team) {
    console.error("Suresh Team not found.");
    return;
  }

  console.log("Suresh Team ID:", team.id);

  // Update Suresh Team assigned_agm_user_id
  const { data: updatedTeam, error } = await supabase
    .from("agm_teams")
    .update({ assigned_agm_user_id: suresh.id })
    .eq("id", team.id)
    .select();

  if (error) {
    console.error("Error updating team:", error.message);
  } else {
    console.log("Updated team:", JSON.stringify(updatedTeam, null, 2));
  }
}

main().catch(console.error);
