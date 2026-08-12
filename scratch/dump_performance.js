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
  const { data: allPerf, error } = await supabase
    .from("employee_performance")
    .select(`
      *,
      employees!employee_performance_employee_id_fkey(
        id,
        full_name,
        status,
        deleted_at,
        agm_team_id
      )
    `);
  if (error) {
    console.error(error);
    return;
  }

  console.log(`Total employee_performance rows: ${allPerf.length}`);
  allPerf.forEach(p => {
    console.log(`Date: ${p.date}, Employee: ${p.employees?.full_name} (${p.employee_id}), TeamID: ${p.employees?.agm_team_id}, Status: ${p.employees?.status}, DeletedAt: ${p.employees?.deleted_at}, Calls: ${p.calls}, Meetings: ${p.meetings}, Site Visits: ${p.site_visits}, Bookings: ${p.bookings}`);
  });
}

main().catch(console.error);
