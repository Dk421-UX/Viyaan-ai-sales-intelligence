import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
dotenv.config({ path: path.join(rootDir, "backend/.env") });

const PORT = process.env.API_PORT || 4000;
const API_BASE_URL = `http://localhost:${PORT}/api/${process.env.API_VERSION || "v1"}`;

async function main() {
  console.log("Logging in Suresh...");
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
    console.error("Login failed:", loginJson);
    return;
  }

  const token = loginJson.data.accessToken;
  const workspaceId = loginJson.data.workspace.id;
  console.log("Token:", token);
  console.log("Workspace ID:", workspaceId);

  console.log("\nFetching AGM Dashboard...");
  const dashRes = await fetch(`${API_BASE_URL}/agm-workspace/dashboard`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "x-workspace-id": workspaceId
    }
  });
  const dashJson = await dashRes.json();
  console.log("Dashboard Status:", dashRes.status);
  console.log("Dashboard Data:", JSON.stringify(dashJson, null, 2));

  console.log("\nFetching AGM Team Members...");
  const membersRes = await fetch(`${API_BASE_URL}/agm-workspace/team-members`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "x-workspace-id": workspaceId
    }
  });
  const membersJson = await membersRes.json();
  console.log("Members Status:", membersRes.status);
  console.log("Members Data:", JSON.stringify(membersJson, null, 2));
}

main().catch(console.error);
