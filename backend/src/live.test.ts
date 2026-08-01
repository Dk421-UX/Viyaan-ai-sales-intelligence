/**
 * Viyaan AI — Full CRUD Live Integration Tests
 * Run: npx vitest run --config backend/vitest.live.config.ts
 */
import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { createApp } from "./app.js";
import { EmployeeService } from "./modules/employees/employee.service.js";

const WORKSPACE_ID = "0fdc7644-9939-42d9-9f7b-4d0d03e0cda5";

describe("EmployeeService — live DB CRUD", () => {
  const svc = new EmployeeService();
  let employeeId: string;

  it("1. Creates a new employee session (login)", async () => {
    const result = await svc.createOrLoadEmployeeSession({
      name: "ViyaanIntegTest",
      position: "Sales Executive",
      department: "Sales",
      office: "Test Office",
    });
    expect(result.status).toBe("success");
    expect((result as any).employee.name).toBe("ViyaanIntegTest");
    employeeId = (result as any).employee.id;
  });

  it("2. Disables employee", async () => {
    const updated = await svc.updateEmployeeStatus(WORKSPACE_ID, employeeId, "disabled");
    expect((updated as any).status).toBe("disabled");
  });

  it("3. Disabled employee login is blocked", async () => {
    await expect(svc.createOrLoadEmployeeSession({
      name: "ViyaanIntegTest", position: "Sales Executive",
      department: "Sales", office: "Test Office", employeeId,
    })).rejects.toThrow();
  });

  it("4. Re-enables employee", async () => {
    const updated = await svc.updateEmployeeStatus(WORKSPACE_ID, employeeId, "active");
    expect((updated as any).status).toBe("active");
  });

  it("5. Soft-deletes employee without 500", async () => {
    const result = await svc.deleteEmployee(WORKSPACE_ID, employeeId);
    expect((result as any).status).toBe("deleted");
  });
});

describe("Admin HTTP endpoints — live DB", () => {
  const app = createApp();
  let adminToken: string;
  let workspaceId: string;

  it("6. Admin login returns token", async () => {
    const res = await request(app)
      .post("/api/v1/admin-public/login")
      .send({ username: "admin", password: "viyaan-admin-2026" });
    expect(res.status).toBe(200);
    adminToken = res.body.data.token;
    workspaceId = res.body.data.workspaceId;
  });

  it("7. Admin can list employees", async () => {
    const res = await request(app)
      .get("/api/v1/admin/employees")
      .set("Authorization", `Bearer ${adminToken}`)
      .set("x-workspace-id", workspaceId);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it("8. Admin dashboard accessible", async () => {
    const res = await request(app)
      .get("/api/v1/admin/dashboard")
      .set("Authorization", `Bearer ${adminToken}`)
      .set("x-workspace-id", workspaceId);
    expect(res.status).toBe(200);
  });

  it("9. Employee denied admin access", async () => {
    const sess = await request(app).post("/api/v1/employees/session")
      .send({ name: "DenyTestUser99", position: "Sales Executive", department: "Sales", office: "Test" });
    expect(sess.status).toBe(201);
    const empToken = sess.body.data.accessToken;
    const empWsId = sess.body.data.workspace?.id;
    const res = await request(app).get("/api/v1/admin/dashboard")
      .set("Authorization", `Bearer ${empToken}`)
      .set("x-workspace-id", empWsId);
    expect([401, 403]).toContain(res.status);
    // cleanup
    await new EmployeeService().deleteEmployee(empWsId, sess.body.data.employee.id);
  });

  it("10. Admin can create, disable and delete employee via HTTP", async () => {
    const sess = await request(app).post("/api/v1/employees/session")
      .send({ name: "HTTPCRUDTest99", position: "Sales Executive", department: "Sales", office: "Main" });
    expect(sess.status).toBe(201);
    const empId = sess.body.data.employee.id;

    const dis = await request(app).patch(`/api/v1/admin/employees/${empId}`)
      .set("Authorization", `Bearer ${adminToken}`).set("x-workspace-id", workspaceId)
      .send({ status: "disabled" });
    expect(dis.status).toBe(200);

    const del = await request(app).delete(`/api/v1/admin/employees/${empId}`)
      .set("Authorization", `Bearer ${adminToken}`).set("x-workspace-id", workspaceId);
    expect(del.status).toBe(200);
  });
});

describe("Performance Intelligence API — live DB", () => {
  const app = createApp();
  let adminToken: string;
  let workspaceId: string;
  let employeeId: string;
  let employeeToken: string;
  let testKpiId: string;

  it("11. Admins can authenticate", async () => {
    const res = await request(app)
      .post("/api/v1/admin-public/login")
      .send({ username: "admin", password: "viyaan-admin-2026" });
    expect(res.status).toBe(200);
    adminToken = res.body.data.token;
    workspaceId = res.body.data.workspaceId;
  });

  it("12. Admin can create a custom KPI", async () => {
    const res = await request(app)
      .post("/api/v1/performance/kpis")
      .set("Authorization", `Bearer ${adminToken}`)
      .set("x-workspace-id", workspaceId)
      .send({
        kpiName: "Test Site Visits",
        description: "Visits to property site",
        category: "site_visits",
        targetValue: 2,
        weight: 30,
        unit: "count",
        status: "active"
      });
    expect(res.status).toBe(201);
    expect(res.body.data.kpi_name).toBe("Test Site Visits");
    testKpiId = res.body.data.id;
  });

  it("13. Create a test employee and login", async () => {
    const sess = await request(app).post("/api/v1/employees/session")
      .send({ name: "PerfTestUser", position: "Sales Executive", department: "Sales", office: "Test Office" });
    expect(sess.status).toBe(201);
    employeeId = sess.body.data.employee.id;
    employeeToken = sess.body.data.accessToken;
  });

  it("14. Employee can submit daily performance entry", async () => {
    const res = await request(app)
      .post("/api/v1/performance/daily")
      .set("Authorization", `Bearer ${employeeToken}`)
      .set("x-workspace-id", workspaceId)
      .send({
        date: "2026-07-31",
        siteVisits: 1,
        calls: 15,
        meetings: 2,
        bookings: 0,
        followUps: 5,
        reVisits: 0,
        rnr: 0,
        walkIns: 0,
        drops: 0
      });
    expect(res.status).toBe(201);
    expect(res.body.data.date).toBe("2026-07-31");
  });

  it("15. Duplicate entry for the same day is rejected", async () => {
    const res = await request(app)
      .post("/api/v1/performance/daily")
      .set("Authorization", `Bearer ${employeeToken}`)
      .set("x-workspace-id", workspaceId)
      .send({
        date: "2026-07-31",
        siteVisits: 2
      });
    expect(res.status).toBe(409);
  });

  it("16. Employee performance history reflects calculations", async () => {
    const res = await request(app)
      .get("/api/v1/performance/history")
      .set("Authorization", `Bearer ${employeeToken}`)
      .set("x-workspace-id", workspaceId);
    expect(res.status).toBe(200);
    expect(res.body.data.scores.length).toBeGreaterThan(0);
    
    const dailyScore = res.body.data.scores.find((s: any) => s.period_type === "daily");
    expect(dailyScore).toBeDefined();
    expect(Number(dailyScore.overall_score)).toBeGreaterThan(0);
  });

  it("17. Cleanup test KPI and employee", async () => {
    const { EmployeeService } = await import("./modules/employees/employee.service.js");
    await new EmployeeService().deleteEmployee(workspaceId, employeeId);
    
    await request(app)
      .patch(`/api/v1/performance/kpis/${testKpiId}/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`)
      .set("x-workspace-id", workspaceId);
  });
});
