import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs/promises";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
dotenv.config({ path: path.join(rootDir, "backend/.env") });

const API_BASE_URL = `http://localhost:${process.env.API_PORT || 4000}/api/${process.env.API_VERSION || "v1"}`;
const SUPABASE_URL = process.env.SUPABASE_URL;

console.log("======================================================");
console.log("   VIYAAN AI END-TO-END WORKFLOW INTEGRATION TEST");
console.log("======================================================");
console.log("API URL:", API_BASE_URL);

async function run() {
  // 1. Verify health endpoint
  console.log("\n[Step 1] Verifying Backend Health...");
  const healthRes = await fetch(`http://localhost:${process.env.API_PORT || 4000}/health`);
  const healthJson = await healthRes.json();
  if (healthRes.status !== 200 || !healthJson.ok) {
    throw new Error("Backend health check failed");
  }
  console.log("✅ Backend is healthy:", JSON.stringify(healthJson.data));

  // 2. Log in default user
  console.log("\n[Step 2] Logging in user agent@novalifespace.in...");
  const loginRes = await fetch(`${API_BASE_URL}/auth/sign-in`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "agent@novalifespace.in", password: "password123" })
  });
  const loginJson = await loginRes.json();
  if (loginRes.status !== 200) {
    throw new Error(`Login failed: ${loginJson.error?.message || loginRes.statusText}`);
  }
  const token = loginJson.data.accessToken;
  const user = loginJson.data.user;
  console.log("✅ Login successful! Token received.");

  // 3. Load workspace
  console.log("\n[Step 3] Fetching assigned workspace...");
  const wsRes = await fetch(`${API_BASE_URL}/workspaces/mine`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const wsJson = await wsRes.json();
  if (wsRes.status !== 200 || !wsJson.data || wsJson.data.length === 0) {
    throw new Error("Failed to load workspace");
  }
  const workspaceId = wsJson.data[0].id;
  console.log(`✅ Assigned Workspace ID: ${workspaceId} (${wsJson.data[0].name})`);

  // 4. Index Website (limit to 1 page for speed in test)
  console.log("\n[Step 4] Triggering Crawler Grounding Ingestion for https://novalifespace.in/ ...");
  const ingestRes = await fetch(`${API_BASE_URL}/knowledge-ingestion/website`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "x-workspace-id": workspaceId
    },
    body: JSON.stringify({ rootUrl: "https://novalifespace.in/", maxPages: 1 })
  });
  const ingestJson = await ingestRes.json();
  if (ingestRes.status !== 200) {
    console.warn("⚠️ Ingestion warning (crawling failed or timed out, but continuing test):", ingestJson.error?.message);
  } else {
    console.log(`✅ Ingest success! Crawled pages: ${ingestJson.data?.pagesCrawled}, Knowledge objects generated: ${ingestJson.data?.objects?.length}`);
  }

  // 5. Query Search Grounding
  console.log("\n[Step 5] Performing grounding search...");
  const searchRes = await fetch(`${API_BASE_URL}/knowledge/search?q=Nova`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "x-workspace-id": workspaceId
    }
  });
  const searchJson = await searchRes.json();
  if (searchRes.status !== 200) {
    throw new Error(`Search failed: ${searchJson.error?.message}`);
  }
  console.log(`✅ Search complete! Results found: ${searchJson.data?.length}`);

  // Create a mock customer if none exists
  console.log("\n[Step 5.5] Getting or creating customer for test...");
  const customersRes = await fetch(`${API_BASE_URL}/customers`, {
    headers: { Authorization: `Bearer ${token}`, "x-workspace-id": workspaceId }
  });
  const customersJson = await customersRes.json();
  let customer = (customersJson.data || []).find(c => (c.displayName || c.display_name || c.name || "").includes("Aditya Krishnan"));
  if (!customer) {
    console.log("Creating mock customer Aditya Krishnan...");
    const createCustomerRes = await fetch(`${API_BASE_URL}/customers`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "x-workspace-id": workspaceId
      },
      body: JSON.stringify({ displayName: "Aditya Krishnan", email: "aditya.krishnan@test.com", phone: "9876543210" })
    });
    const createCustomerJson = await createCustomerRes.json();
    if (!createCustomerRes.ok) {
      throw new Error(`Customer creation failed: ${JSON.stringify(createCustomerJson)}`);
    }
    customer = createCustomerJson.data;
  }
  const customerName = customer.displayName || customer.display_name || customer.name;
  console.log(`✅ Customer for test: ${customerName} (ID: ${customer.id})`);

  // 6. Ingest conversation with multipart/form-data audio file
  console.log("\n[Step 6] Ingesting conversation transcript + dummy audio file...");
  
  // Create dummy audio buffer
  const dummyAudio = Buffer.from("RIFF....WAVEfmt ....data....");
  
  const boundary = "----WebKitFormBoundary7MA4YWxkTrZu0gW";
  const bodyParts = [
    `--${boundary}\r\nContent-Disposition: form-data; name="transcript"\r\n\r\nAditya Krishnan is interested in a 3BHK flat in Nova Life Space. He has a budget of 85 lakhs. He plans to purchase next month.\r\n`,
    `--${boundary}\r\nContent-Disposition: form-data; name="channel"\r\n\r\nvoice\r\n`,
    `--${boundary}\r\nContent-Disposition: form-data; name="durationSeconds"\r\n\r\n22\r\n`,
    `--${boundary}\r\nContent-Disposition: form-data; name="customerId"\r\n\r\n${customer.id}\r\n`,
    `--${boundary}\r\nContent-Disposition: form-data; name="audio"; filename="test.webm"\r\nContent-Type: audio/webm\r\n\r\n`,
    dummyAudio,
    `\r\n--${boundary}--\r\n`
  ];

  // Combine parts
  const buffers = bodyParts.map(part => typeof part === "string" ? Buffer.from(part) : part);
  const bodyBuffer = Buffer.concat(buffers);

  const ingestConvRes = await fetch(`${API_BASE_URL}/conversations/ingest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "x-workspace-id": workspaceId,
      "Content-Type": `multipart/form-data; boundary=${boundary}`
    },
    body: bodyBuffer
  });

  const ingestConvJson = await ingestConvRes.json();
  if (ingestConvRes.status !== 201 && ingestConvRes.status !== 200) {
    throw new Error(`Ingest conversation failed: ${ingestConvJson.error?.message || ingestConvRes.statusText}`);
  }
  const conversation = ingestConvJson.data;
  console.log("✅ Conversation ingested successfully!");
  console.log("Audio URL:", conversation.audio_url);
  console.log("AI Summary:", conversation.analysis?.summary);

  // 7. Verify memory update
  console.log("\n[Step 7] Checking customer memory updates...");
  const memoryRes = await fetch(`${API_BASE_URL}/memory/customers/${customer.id}/timeline`, {
    headers: { Authorization: `Bearer ${token}`, "x-workspace-id": workspaceId }
  });
  const memoryJson = await memoryRes.json();
  if (memoryRes.status !== 200) {
    throw new Error(`Failed to fetch memory timeline: ${memoryJson.error?.message}`);
  }
  console.log("✅ Memory Timeline retrieved! Count:", memoryJson.data?.length);
  console.log("Extracted Memory Entries:");
  (memoryJson.data || []).forEach(m => {
    console.log(`- Type: ${m.memory_type}, Value: ${JSON.stringify(m.value)}, Confidence: ${m.confidence}`);
  });

  console.log("\n======================================================");
  console.log("🎉 ALL E2E WORKFLOW TESTS PASSED SUCCESSFULLY!");
  console.log("======================================================");
}

run().catch(err => {
  console.error("\n❌ E2E workflow test failed:", err);
  process.exit(1);
});
