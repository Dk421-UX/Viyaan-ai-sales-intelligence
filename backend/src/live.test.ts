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

  it("16b. Regression test: PostgREST relationship ambiguity and repository methods work", async () => {
    const { PerformanceRepository } = await import("./modules/performance/performance.repository.js");
    const repo = new PerformanceRepository();

    // 1. Verify getPerformanceForOrg works and no longer produces PGRST201
    const orgPerf = await repo.getPerformanceForOrg(workspaceId, "2026-07-01", "2026-08-31");
    expect(orgPerf).toBeDefined();
    expect(Array.isArray(orgPerf)).toBe(true);

    // 2. Verify getPerformanceForTeam works and no longer produces PGRST201
    const teamPerf = await repo.getPerformanceForTeam(workspaceId, "00000000-0000-0000-0000-000000000000", "2026-07-01", "2026-08-31");
    expect(teamPerf).toBeDefined();
    expect(Array.isArray(teamPerf)).toBe(true);

    // 3. Verify both relationships (employee_id and last_edited_by) can be resolved
    const { supabaseAdmin } = await import("./config/supabase.js");
    const { data, error } = await supabaseAdmin
      .from("employee_performance")
      .select(`
        id,
        owner:employees!employee_performance_employee_id_fkey(id, full_name),
        editor:employees!employee_performance_last_edited_by_fkey(id, full_name)
      `)
      .eq("workspace_id", workspaceId)
      .eq("employee_id", employeeId);

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.length).toBeGreaterThan(0);
    expect(data![0].owner).toBeDefined();
    expect(data![0].owner!.id).toBe(employeeId);
    expect(data![0].editor).toBeNull(); // not edited yet
  });

  it("16c. Regression test: Disabled employee performance records are ignored in org performance", async () => {
    const { EmployeeService } = await import("./modules/employees/employee.service.js");
    const { PerformanceService } = await import("./modules/performance/performance.service.js");
    const { supabaseAdmin } = await import("./config/supabase.js");
    
    const empSvc = new EmployeeService();
    const perfSvc = new PerformanceService();

    // 1. Create a test employee
    const sess = await empSvc.createOrLoadEmployeeSession({
      name: "TempDisabledTestEmp",
      position: "Sales Executive",
      department: "Sales",
      office: "Test Office"
    });
    const tempEmpId = (sess as any).employee.id;

    // 2. Assign employee to a valid team (Suresh Team)
    const teamId = "e840e092-bdcd-4627-b68f-20322b573330";
    await supabaseAdmin
      .from("employees")
      .update({ agm_team_id: teamId })
      .eq("id", tempEmpId);

    // 3. Submit positive performance metrics for tomorrow
    const testDate = "2026-08-20";
    
    await supabaseAdmin
      .from("employee_performance")
      .delete()
      .eq("employee_id", tempEmpId)
      .eq("date", testDate);

    await perfSvc.submitDailyPerformance(workspaceId, tempEmpId, {
      date: testDate,
      calls: 100,
      meetings: 50,
      siteVisits: 10,
      bookings: 5,
      followUps: 20
    });

    // 4. Calculate org performance for August 2026 when employee is active
    let result = await perfSvc.getOrganizationPerformance(workspaceId);
    expect(result.overallScore).toBeGreaterThan(0);

    // 5. Disable employee
    await empSvc.updateEmployeeStatus(workspaceId, tempEmpId, "disabled");

    // 6. Calculate org performance for August 2026 when employee is disabled
    result = await perfSvc.getOrganizationPerformance(workspaceId);
    expect(result.overallScore).toBe(0);

    // 7. Cleanup
    await supabaseAdmin
      .from("employee_performance")
      .delete()
      .eq("employee_id", tempEmpId);
    await empSvc.deleteEmployee(workspaceId, tempEmpId);
  });

  it("16d. Regression test: Employee with no assigned team is ignored in org performance", async () => {
    const { EmployeeService } = await import("./modules/employees/employee.service.js");
    const { PerformanceService } = await import("./modules/performance/performance.service.js");
    const { supabaseAdmin } = await import("./config/supabase.js");
    
    const empSvc = new EmployeeService();
    const perfSvc = new PerformanceService();

    // 1. Create a test employee (agm_team_id will be null by default)
    const sess = await empSvc.createOrLoadEmployeeSession({
      name: "TempNoTeamTestEmp",
      position: "Sales Executive",
      department: "Sales",
      office: "Test Office"
    });
    const tempEmpId = (sess as any).employee.id;

    // 2. Submit positive performance metrics
    const testDate = "2026-08-21";
    await supabaseAdmin
      .from("employee_performance")
      .delete()
      .eq("employee_id", tempEmpId)
      .eq("date", testDate);

    await perfSvc.submitDailyPerformance(workspaceId, tempEmpId, {
      date: testDate,
      calls: 100,
      meetings: 50,
      siteVisits: 10,
      bookings: 5,
      followUps: 20
    });

    // 3. Calculate org performance for August 2026
    const result = await perfSvc.getOrganizationPerformance(workspaceId);
    expect(result.overallScore).toBe(0);

    // 4. Cleanup
    await supabaseAdmin
      .from("employee_performance")
      .delete()
      .eq("employee_id", tempEmpId);
    await empSvc.deleteEmployee(workspaceId, tempEmpId);
  });

  it("16e. Regression test: Zero-activity organization yields exactly 0%", async () => {
    const { PerformanceService } = await import("./modules/performance/performance.service.js");
    const perfSvc = new PerformanceService();

    const result = await perfSvc.getOrganizationPerformance(workspaceId);
    expect(result.overallScore).toBe(0);
  });

  it("16f. Regression test: Timezone boundary calculations do not shift dates to UTC yesterday", async () => {
    const { PerformanceService } = await import("./modules/performance/performance.service.js");
    const perfSvc = new PerformanceService();

    const month = (perfSvc as any).getMonthStartEnd("2026-08-01");
    expect(month.start).toBe("2026-08-01");
    expect(month.end).toBe("2026-08-31");

    const week = (perfSvc as any).getWeekStartEnd("2026-08-01");
    expect(week.start).toBe("2026-07-27");
    expect(week.end).toBe("2026-08-02");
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
