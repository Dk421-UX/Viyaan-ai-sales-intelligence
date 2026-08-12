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

async function main() {
  console.log("Cleaning up test data from the database...");

  // Delete employee_performance records for the test date
  const { data: perfData, error: perfError } = await supabase
    .from("employee_performance")
    .delete()
    .eq("date", "2026-07-31");
  if (perfError) {
    console.error("Error deleting performance records:", perfError);
  } else {
    console.log("Deleted performance records for 2026-07-31");
  }

  // Delete test KPIs
  const { data: kpiData, error: kpiError } = await supabase
    .from("kpi_master")
    .delete()
    .eq("kpi_name", "Test Site Visits");
  if (kpiError) {
    console.error("Error deleting KPI:", kpiError);
  } else {
    console.log("Deleted KPI 'Test Site Visits'");
  }

  console.log("Clean-up complete.");
}

main().catch(console.error);
