const API_BASE = "http://localhost:4000/api/v1";

async function testDuplicateNames() {
  console.log("=== STARTING DUPLICATE NAME MATCH TEST ===");

  // 1. Create first profile: Name "Arjun", Role "Sales Executive", Branch "OMR Office"
  console.log("Creating/Reusing profile 1...");
  const res1 = await fetch(`${API_BASE}/employees/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Arjun",
      position: "Sales Executive",
      department: "Sales",
      office: "OMR Office"
    })
  });
  const json1 = await res1.json();
  console.log("Result 1 status:", res1.status);
  console.log("Result 1 employee_code:", json1.data?.employee?.employee_code);

  // 2. Create second profile: Name "Arjun", Role "Manager", Branch "OMR Office"
  // Since Arjun is now a Manager, it should create a NEW profile!
  console.log("\nCreating/Reusing profile 2 (different designation)...");
  const res2 = await fetch(`${API_BASE}/employees/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Arjun",
      position: "Manager",
      department: "Sales",
      office: "OMR Office"
    })
  });
  const json2 = await res2.json();
  console.log("Result 2 status:", res2.status);
  console.log("Result 2 employee_code:", json2.data?.employee?.employee_code);

  // 3. Now let's try to query session for just name "Arjun"
  // Since there are multiple "Arjun" profiles, it should return "multiple_matches" status!
  console.log("\nQuerying session with name 'Arjun' (lookup only)...");
  const res3 = await fetch(`${API_BASE}/employees/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Arjun"
    })
  });
  const json3 = await res3.json();
  console.log("Result 3 status:", res3.status);
  console.log("Result 3 status string:", json3.data?.status);
  console.log("Result 3 profiles matches list:", JSON.stringify(json3.data?.profiles));

  console.log("=== DUPLICATE NAME MATCH TEST COMPLETE ===");
}

testDuplicateNames();
