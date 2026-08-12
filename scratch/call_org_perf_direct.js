import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { PerformanceService } from "../backend/dist/modules/performance/performance.service.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../backend/.env") });

const WORKSPACE_ID = "0fdc7644-9939-42d9-9f7b-4d0d03e0cda5";

async function main() {
  console.log("Directly calling PerformanceService.getOrganizationPerformance...");
  const service = new PerformanceService();
  const result = await service.getOrganizationPerformance(WORKSPACE_ID);
  console.log("Result:", JSON.stringify(result, null, 2));
}

main().catch(console.error);
