import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../backend/.env") });

const PORT = process.env.API_PORT || 4000;
const API_BASE_URL = `http://localhost:${PORT}/api/${process.env.API_VERSION || "v1"}`;

async function main() {
  console.log("Simulating Admin Login...");
  const loginRes = await fetch(`${API_BASE_URL}/admin-public/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "admin",
      password: "viyaan-admin-2026"
    })
  });
  const loginJson = await loginRes.json();
  if (loginRes.status !== 200) {
    throw new Error("Admin login failed: " + JSON.stringify(loginJson));
  }

  const token = loginJson.data.token;
  const workspaceId = loginJson.data.workspaceId;
  console.log(`✅ Admin logged in. Token: Bearer ${token.substring(0, 10)}..., Workspace: ${workspaceId}`);

  console.log("\nCalling /performance/organization...");
  const perfRes = await fetch(`${API_BASE_URL}/performance/organization`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "x-workspace-id": workspaceId
    }
  });
  const perfJson = await perfRes.json();
  console.log("API Status:", perfRes.status);
  console.log("API Response:", JSON.stringify(perfJson, null, 2));
}

main().catch(console.error);
