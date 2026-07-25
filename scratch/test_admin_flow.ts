import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env configuration
dotenv.config({ path: path.join(__dirname, "../backend/.env") });

const API_BASE = "http://localhost:4000/api/v1";

async function testAdminFlow() {
  console.log("=== STARTING ADMIN FLOW INTEGRATION TEST ===");

  // 1. Test Admin Login with valid credentials
  try {
    const res = await fetch(`${API_BASE}/admin-public/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "admin",
        password: "viyaan-admin-2026"
      })
    });
    const json = await res.json();
    console.log("Admin Login response status:", res.status);
    console.log("Admin Login response data:", JSON.stringify(json));
  } catch (err) {
    console.error("Admin Login failed:", err);
  }

  // 2. Test Workspace lookup default
  try {
    const res = await fetch(`${API_BASE}/workspaces-public/default`);
    const json = await res.json();
    console.log("Public Default Workspace response status:", res.status);
    console.log("Workspace Data:", JSON.stringify(json));
  } catch (err) {
    console.error("Workspace default fetch failed:", err);
  }

  // 3. Test Employee Session endpoint lookup behavior
  try {
    const res = await fetch(`${API_BASE}/employees/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Dharani Branch Exec",
        position: "Sales Executive",
        department: "Sales",
        office: "OMR Office"
      })
    });
    const json = await res.json();
    console.log("Employee Session status:", res.status);
    console.log("Employee Session data:", JSON.stringify(json));
  } catch (err) {
    console.error("Employee session failed:", err);
  }

  console.log("=== ADMIN FLOW INTEGRATION TEST COMPLETE ===");
}

testAdminFlow();
