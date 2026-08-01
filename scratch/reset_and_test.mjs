import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
dotenv.config({ path: path.join(rootDir, "backend/.env") });

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

const PORT = process.env.API_PORT || 4000;
const API_BASE_URL = `http://localhost:${PORT}/api/${process.env.API_VERSION || "v1"}`;

async function main() {
  console.log("1. Resetting Suresh Team assigned_agm_user_id to NULL...");
  const { error: resetErr } = await supabase
    .from("agm_teams")
    .update({ assigned_agm_user_id: null })
    .eq("team_name", "Suresh Team");
  
  if (resetErr) {
    throw new Error("Failed to reset Suresh Team: " + resetErr.message);
  }
  console.log("✅ Reset successful.");

  console.log("\n2. Simulating Suresh (AGM) Login...");
  const loginRes = await fetch(`${API_BASE_URL}/employees/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Suresh",
      position: "Assistant General Manager",
      department: "Sales",
      office: "Head Office"
    })
  });

  const loginJson = await loginRes.json();
  if (loginRes.status !== 201 && loginRes.status !== 200) {
    throw new Error("Login failed: " + JSON.stringify(loginJson));
  }

  const token = loginJson.data.accessToken;
  const workspaceId = loginJson.data.workspace.id;
  const employeeId = loginJson.data.employee.id;
  console.log("✅ Login successful. Token obtained.");

  console.log("\n3. Verifying database team assignment for Suresh Team...");
  const { data: team, error: teamErr } = await supabase
    .from("agm_teams")
    .select("assigned_agm_user_id")
    .eq("team_name", "Suresh Team")
    .maybeSingle();

  if (teamErr || !team) {
    throw new Error("Failed to query team: " + (teamErr?.message || "Not found"));
  }

  console.log("Database assigned_agm_user_id:", team.assigned_agm_user_id);
  console.log("Expected employeeId:", employeeId);
  if (team.assigned_agm_user_id === employeeId) {
    console.log("✅ SUCCESS: Suresh Team was auto-assigned to Suresh's Employee ID!");
  } else {
    throw new Error("FAIL: Suresh Team was NOT assigned to Suresh's Employee ID!");
  }

  console.log("\n4. Fetching Dashboard metrics...");
  const dashRes = await fetch(`${API_BASE_URL}/agm-workspace/dashboard`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "x-workspace-id": workspaceId
    }
  });
  const dashJson = await dashRes.json();
  console.log("Dashboard Data:", JSON.stringify(dashJson, null, 2));
  
  if (
    dashJson.data?.totalTeamMembers === 1 && 
    dashJson.data?.completedProfiles === 1 &&
    dashJson.data?.pendingProfiles === 0
  ) {
    console.log("✅ SUCCESS: Dashboard counts match expected metrics.");
  } else {
    throw new Error("FAIL: Dashboard counts are incorrect!");
  }

  console.log("\n5. Fetching Team Members list...");
  const membersRes = await fetch(`${API_BASE_URL}/agm-workspace/team-members`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "x-workspace-id": workspaceId
    }
  });
  const membersJson = await membersRes.json();
  console.log("Members Data:", JSON.stringify(membersJson, null, 2));

  if (membersJson.data && membersJson.data.length === 1) {
    console.log("✅ SUCCESS: Team members directory returned exactly 1 member (DK).");
  } else {
    throw new Error("FAIL: Team members directory returned empty or incorrect members list!");
  }

  console.log("\n=============================================");
  console.log("🎉 ALL AGM DASHBOARD TESTS PASSED SUCCESSFULLY!");
  console.log("=============================================");
}

main().catch((err) => {
  console.error("\n❌ Test failed:", err.message);
  process.exit(1);
});
