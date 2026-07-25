import FormData from "form-data";
import { supabaseAdmin } from "../backend/src/config/supabase.js";

async function testDocumentIngest() {
  console.log("=== STARTING DOCUMENT INGEST INTEGRATION TEST ===");

  const API_BASE_URL = "http://localhost:4000/api/v1";

  // 1. Get employee credentials
  const { data: employee } = await supabaseAdmin
    .from("employees")
    .select("*")
    .eq("full_name", "Dharani Branch Exec")
    .maybeSingle();

  if (!employee) {
    console.error("Employee 'Dharani Branch Exec' not found in database.");
    return;
  }

  // Generate employee session token
  const sessionRes = await fetch(`${API_BASE_URL}/employees/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Dharani Branch Exec",
      position: "Sales Executive",
      department: "Sales",
      office: "OMR Office"
    })
  });

  const sessionJson: any = await sessionRes.json();
  const token = sessionJson.data?.accessToken;
  const workspaceId = sessionJson.data?.workspace?.id;

  if (!token || !workspaceId) {
    console.error("Failed to login as employee.", sessionJson);
    return;
  }

  // 2. Fetch or create a test customer
  const { data: customer } = await supabaseAdmin
    .from("customers")
    .select("*")
    .eq("workspace_id", workspaceId)
    .limit(1)
    .maybeSingle();

  let customerId = customer?.id;
  if (!customerId) {
    // Create lead
    const leadRes = await fetch(`${API_BASE_URL}/customers`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        "x-workspace-id": workspaceId
      },
      body: JSON.stringify({
        displayName: "John Doe Document Test",
        phone: "9876543210",
        email: "john.doc.test@gmail.com",
        source: "Website"
      })
    });
    const leadJson: any = await leadRes.json();
    customerId = leadJson.data?.id;
  }

  console.log("Using customer ID:", customerId);

  // 3. Upload text file as a document
  const form = new FormData();
  form.append("channel", "text");
  form.append("customerId", customerId);
  form.append("document", Buffer.from("Customer wants to buy a 3BHK apartment in Orchid Square. Budget is around 1.5 Crores. Immediate booking planned."), {
    filename: "transcript_notes.txt",
    contentType: "text/plain"
  });

  console.log("Sending ingest request...");
  const ingestRes = await fetch(`${API_BASE_URL}/conversations/ingest`, {
    method: "POST",
    headers: {
      ...form.getHeaders(),
      "Authorization": `Bearer ${token}`,
      "x-workspace-id": workspaceId
    },
    body: form.getBuffer()
  });

  console.log("Ingest response status:", ingestRes.status);
  const ingestJson: any = await ingestRes.json();
  console.log("Ingest response data:", JSON.stringify(ingestJson, null, 2));

  if (ingestRes.status === 201) {
    console.log("DOCUMENT INGEST INTEGRATION TEST PASSED SUCCESSFULLY!");
  } else {
    console.error("DOCUMENT INGEST INTEGRATION TEST FAILED!");
  }
}

testDocumentIngest();
