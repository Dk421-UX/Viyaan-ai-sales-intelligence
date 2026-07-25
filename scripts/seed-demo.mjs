/**
 * seed-demo.mjs
 *
 * Seeds realistic demo data into the Viyaan AI platform for sandbox / staging environments.
 *
 * This script creates:
 *   - 3 demo customers
 *   - 1 demo conversation per customer (with AI analysis results)
 *   - 2 memory facts per customer
 *   - 1 follow-up task per customer
 *
 * DO NOT run this script against the production database.
 * Use only on local dev or a dedicated staging Supabase project.
 *
 * Run: node scripts/seed-demo.mjs
 * Or:  npm run seed:demo
 *
 * Required env vars (from backend/.env):
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 *
 * Required: At least one workspace must exist. The script uses the first available workspace.
 */

import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../backend/.env") });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

// ─── Demo Data Definitions ────────────────────────────────────────────────────

const DEMO_CUSTOMERS = [
  {
    name: "Ramesh Kumar",
    phone: "9876543210",
    email: "ramesh.kumar@example.com",
    buyingStage: "Comparing",
    source: "Walk-in",
    notes: "Interested in 2BHK in Manapakkam area. Has visited two other projects.",
    requirements: { configuration: "2BHK", location: "Manapakkam", budget: "55-65 lakhs" }
  },
  {
    name: "Priya Venkatesh",
    phone: "9988776655",
    email: "priya.v@example.com",
    buyingStage: "Site Visit Planned",
    source: "Referral",
    notes: "NRI customer looking for investment. Referred by existing customer.",
    requirements: { configuration: "3BHK", location: "Siruseri", budget: "80-1 Cr" }
  },
  {
    name: "Arun Chandrasekaran",
    phone: "9123456789",
    email: "arun.cs@example.com",
    buyingStage: "Negotiating",
    source: "Online",
    notes: "Ready to book pending final price negotiation. Timeline: end of month.",
    requirements: { configuration: "Plot", location: "Oragadam", budget: "40-50 lakhs" }
  }
];

const DEMO_CONVERSATIONS = [
  {
    transcript: "Sales: Good morning Ramesh! Welcome to Nova Edens. Ramesh: Hi, yes I've been looking at plots in Manapakkam. I've already seen two other projects. Sales: Great! Our Nova Edens project has 133 RERA registered plots starting from 885 sq.ft. What's your budget range? Ramesh: Around 55 to 65 lakhs. But the other project gave me more square feet for the same price. Sales: I understand. Let me show you the advantages of Nova Edens — CMDA approval, wider roads, and the location benefits.",
    summary: "Customer Ramesh Kumar visited to explore plots. He is comparing Nova Edens with two competitors and has a budget of 55-65 lakhs. Main objection is price per sq.ft comparison.",
    buyingStage: "Comparing",
    nextBestAction: "Send comparison sheet and invite for site visit"
  },
  {
    transcript: "Sales: Hello Priya! Thank you for calling. Priya: Hi, my brother told me about your project. I'm looking to invest. I'm based in Dubai. Sales: Great to hear! Nova's Siruseri project offers excellent returns. Are you looking for rental yield or capital appreciation? Priya: Mainly capital appreciation. Sales: Perfect. Our 3BHK units are priced at 85 lakhs. We also have NRI-friendly payment plans. Priya: Can you arrange a virtual site visit? Sales: Absolutely! I'll schedule it for this weekend.",
    summary: "NRI customer Priya Venkatesh connected via referral. Interested in 3BHK for capital appreciation. Site visit scheduled for this weekend.",
    buyingStage: "Site Visit Planned",
    nextBestAction: "Confirm virtual site visit this weekend and send NRI payment plan document"
  },
  {
    transcript: "Sales: Hi Arun, thanks for coming back! Arun: Yes, I've made up my mind about the plot. I just need a slightly better price. Sales: I understand. Our current offer is ₹2,200 per sq.ft for a 40×60 plot in phase 2. Arun: If you can do ₹2,100, I'll sign the booking today. Sales: Let me check with the manager and confirm within 2 hours.",
    summary: "Customer Arun Chandrasekaran is ready to book a 40x60 plot. Negotiating final price from ₹2,200 to ₹2,100 per sq.ft. Awaiting manager approval.",
    buyingStage: "Negotiating",
    nextBestAction: "Get manager approval for price concession and call Arun within 2 hours"
  }
];

const DEMO_MEMORY = [
  [
    { memoryType: "budget", value: "55-65 lakhs", confidence: 0.9, source: "conversation" },
    { memoryType: "requirement", value: "2BHK or Plot in Manapakkam area", confidence: 0.85, source: "conversation" }
  ],
  [
    { memoryType: "requirement", value: "3BHK for investment / capital appreciation", confidence: 0.95, source: "conversation" },
    { memoryType: "preference", value: "NRI customer based in Dubai — prefers virtual meetings", confidence: 0.9, source: "conversation" }
  ],
  [
    { memoryType: "budget", value: "40-50 lakhs, targeting ₹2,100/sq.ft", confidence: 0.95, source: "conversation" },
    { memoryType: "decision_factor", value: "Price concession of ₹100/sq.ft will trigger booking", confidence: 0.9, source: "conversation" }
  ]
];

const DEMO_TASKS = [
  { title: "Send comparison sheet to Ramesh", priority: "high", dueInDays: 1 },
  { title: "Schedule virtual site visit for Priya", priority: "high", dueInDays: 2 },
  { title: "Get manager approval for Arun's price negotiation", priority: "urgent", dueInDays: 0 }
];

// ─── Seeding Logic ────────────────────────────────────────────────────────────

async function getFirstWorkspace() {
  const { data, error } = await supabase
    .from("workspaces")
    .select("id, name")
    .limit(1)
    .single();

  if (error || !data) {
    throw new Error("No workspace found. Run the production seed first: npm run seed:projects");
  }

  return data;
}

async function getFirstEmployee(workspaceId) {
  const { data, error } = await supabase
    .from("employee_workspace_roles")
    .select("employee_id")
    .eq("workspace_id", workspaceId)
    .limit(1)
    .single();

  if (error || !data) return null;
  return data.employee_id;
}

async function seedCustomer(customerData, workspaceId) {
  const { data, error } = await supabase
    .from("customers")
    .insert({
      id: randomUUID(),
      workspace_id: workspaceId,
      name: customerData.name,
      phone: customerData.phone,
      email: customerData.email,
      buying_stage: customerData.buyingStage,
      source: customerData.source,
      notes: customerData.notes,
      requirements: customerData.requirements,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })
    .select("id")
    .single();

  if (error) {
    // Handle duplicate phone
    if (error.code === "23505") {
      const { data: existing } = await supabase
        .from("customers")
        .select("id")
        .eq("workspace_id", workspaceId)
        .eq("phone", customerData.phone)
        .single();
      console.log(`  ↩ Customer '${customerData.name}' already exists, reusing.`);
      return existing?.id;
    }
    throw new Error(`Failed to seed customer '${customerData.name}': ${error.message}`);
  }

  console.log(`  ✅ Created customer: ${customerData.name} (${data.id})`);
  return data.id;
}

async function seedConversation(customerId, workspaceId, employeeId, convData) {
  const { data, error } = await supabase
    .from("conversations")
    .insert({
      id: randomUUID(),
      workspace_id: workspaceId,
      customer_id: customerId,
      employee_id: employeeId,
      transcript: convData.transcript,
      summary: convData.summary,
      buying_stage: convData.buyingStage,
      next_best_action: convData.nextBestAction,
      status: "completed",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(`Failed to seed conversation: ${error.message}`);
  }

  console.log(`     ✅ Created conversation (${data.id})`);
  return data.id;
}

async function seedMemory(customerId, workspaceId, memoryFacts) {
  for (const fact of memoryFacts) {
    const { error } = await supabase.from("customer_memory").insert({
      id: randomUUID(),
      workspace_id: workspaceId,
      customer_id: customerId,
      memory_type: fact.memoryType,
      value: fact.value,
      confidence: fact.confidence,
      source: fact.source,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    if (error && error.code !== "23505") {
      console.warn(`     ⚠️  Memory insert warning: ${error.message}`);
    }
  }
  console.log(`     ✅ Seeded ${memoryFacts.length} memory facts`);
}

async function seedTask(customerId, workspaceId, employeeId, taskData) {
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + taskData.dueInDays);

  const { error } = await supabase.from("tasks").insert({
    id: randomUUID(),
    workspace_id: workspaceId,
    customer_id: customerId,
    assigned_to: employeeId,
    title: taskData.title,
    priority: taskData.priority,
    status: "pending",
    due_at: dueDate.toISOString(),
    source: "demo",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  });

  if (error) {
    console.warn(`     ⚠️  Task insert warning: ${error.message}`);
  } else {
    console.log(`     ✅ Created task: "${taskData.title}"`);
  }
}

async function main() {
  console.log("┌─────────────────────────────────────────────────────┐");
  console.log("│          Viyaan AI — Demo Data Seed Script          │");
  console.log("└─────────────────────────────────────────────────────┘");
  console.log("");
  console.log("⚠️  This seeds demo data into your database.");
  console.log("   Only run against local dev or staging — NOT production.");
  console.log("");

  const workspace = await getFirstWorkspace();
  console.log(`Using workspace: ${workspace.name} (${workspace.id})\n`);

  const employeeId = await getFirstEmployee(workspace.id);

  for (let i = 0; i < DEMO_CUSTOMERS.length; i++) {
    const customer = DEMO_CUSTOMERS[i];
    console.log(`→ Seeding customer ${i + 1}/${DEMO_CUSTOMERS.length}: ${customer.name}`);

    const customerId = await seedCustomer(customer, workspace.id);
    if (!customerId) continue;

    await seedConversation(customerId, workspace.id, employeeId, DEMO_CONVERSATIONS[i]);
    await seedMemory(customerId, workspace.id, DEMO_MEMORY[i]);
    await seedTask(customerId, workspace.id, employeeId, DEMO_TASKS[i]);

    console.log("");
  }

  console.log("✔  Demo seed complete!");
  console.log("   Created 3 customers, 3 conversations, 6 memory facts, 3 tasks.");
}

main().catch((err) => {
  console.error("Fatal error during demo seed:", err.message);
  process.exit(1);
});
