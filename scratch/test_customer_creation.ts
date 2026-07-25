import { supabaseAdmin } from "../backend/src/config/supabase.js";

async function testCustomerCreation() {
  console.log("=== TESTING CUSTOMER CREATION DATABASE INSERT ===");
  
  // Try inserting a customer directly into the DB to see if any database triggers, constraint, or columns throw a 500 error!
  try {
    const { data, error } = await supabaseAdmin
      .from("customers")
      .insert({
        workspace_id: "0fdc7644-9939-42d9-9f7b-4d0d03e0cda5",
        display_name: "Test Customer Insert Direct",
        phone: "1234567890",
        email: "test.direct@gmail.com",
        source: "Direct",
        assigned_employee_id: null
      })
      .select("*");
      
    if (error) {
      console.error("Supabase Error during insert:", error);
    } else {
      console.log("Insert Succeeded:", JSON.stringify(data, null, 2));
    }
  } catch (err) {
    console.error("Exception thrown:", err);
  }
}

testCustomerCreation();
