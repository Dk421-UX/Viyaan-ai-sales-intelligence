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
