import { supabaseAdmin } from "../backend/src/config/supabase.js";

async function viewEmployees() {
  console.log("=== EMPLOYEES IN DATABASE ===");
  const { data, error } = await supabaseAdmin
    .from("employees")
    .select("*")
    .is("deleted_at", null);
  if (error) {
    console.error("Error fetching employees:", error);
    return;
  }
  console.log(JSON.stringify(data, null, 2));
}

viewEmployees();
