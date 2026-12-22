import { describe, expect, it, vi, beforeAll } from "vitest";
import request from "supertest";
import XLSX from "xlsx";

// Mock Supabase client exports
vi.mock("./config/supabase.js", () => {
  const mockAuth = {
    getUser: vi.fn().mockResolvedValue({
      data: {
        user: {
          id: "d9b23b32-cd21-4fa3-a8df-6bf9613589b2",
          email: "agent@novalifespace.in"
        }
      },
      error: null
    })
  };

  const mockFrom = vi.fn().mockReturnValue({
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    textSearch: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({
      data: {
        id: "d9b23b32-cd21-4fa3-a8df-6bf9613589b2",
        workspace_id: "00000000-0000-0000-0000-000000000000",
        employee_id: "e9b23b32-cd21-4fa3-a8df-6bf9613589b3",
        role_code: "manager",
        permissions: ["projects:read", "projects:write", "customers:read", "customers:write", "conversations:read", "conversations:write", "knowledge:read"]
      },
      error: null
    }),
    then: vi.fn().mockImplementation((resolve) => {
      resolve({
        data: [{
          workspace_id: "00000000-0000-0000-0000-000000000000",
          employee_id: "e9b23b32-cd21-4fa3-a8df-6bf9613589b3",
          role_code: "manager",
          permissions: ["projects:read", "projects:write", "customers:read", "customers:write", "conversations:read", "conversations:write", "knowledge:read"]
        }],
        error: null
      });
    })
  });

  const mockRpc = vi.fn().mockResolvedValue({ data: [], error: null });

  return {
    supabaseAnon: {
      auth: mockAuth
    },
    supabaseAdmin: {
      from: mockFrom,
      rpc: mockRpc
    }
  };
});

describe("Viyaan AI Integration Endpoints", () => {
  let app: any;

  beforeAll(async () => {
    const { createApp } = await import("./app.js");
    app = createApp();
  });

  it("denies access without Authorization header", async () => {
    const response = await request(app)
      .get("/api/v1/projects")
      .set("x-workspace-id", "00000000-0000-0000-0000-000000000000");

    expect(response.status).toBe(401);
  });

  it("denies access without x-workspace-id header", async () => {
    const response = await request(app)
      .get("/api/v1/projects")
      .set("Authorization", "Bearer valid-token");

    expect(response.status).toBe(403);
  });

  it("allows access with valid headers", async () => {
    const response = await request(app)
      .get("/api/v1/projects")
      .set("Authorization", "Bearer valid-token")
      .set("x-workspace-id", "00000000-0000-0000-0000-000000000000");

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);
  });

  it("allows searching knowledge base", async () => {
    const response = await request(app)
      .get("/api/v1/knowledge/search?q=Vaastu")
      .set("Authorization", "Bearer valid-token")
      .set("x-workspace-id", "00000000-0000-0000-0000-000000000000");

    expect(response.status).toBe(200);
  });

  it("serves the registered meeting and template routes", async () => {
    const meetingResponse = await request(app)
      .get("/api/v1/meetings")
      .set("Authorization", "Bearer valid-token")
      .set("x-workspace-id", "00000000-0000-0000-0000-000000000000");
    expect(meetingResponse.status).toBe(200);
    expect(meetingResponse.body.data).toHaveProperty("meetings");

    const templateResponse = await request(app)
      .get("/api/v1/reports/templates/list")
      .set("Authorization", "Bearer valid-token")
      .set("x-workspace-id", "00000000-0000-0000-0000-000000000000");
    expect(templateResponse.status).toBe(200);
  });

  it("previews a real multi-sheet XLSX through the canonical Excel route", async () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
      ["Lead ID", "Caller Name", "Source", "Lead Date", "SV Date", "Booking Amount", "Unknown Field"],
      ["L-001", "Asha", "Website", "31/01/2026", "02/02/2026", "₹1,23,456", "preserve me"],
      ["L-001", "Asha", "Website", "31/01/2026", "02/02/2026", "₹1,23,456", "preserve me"],
      ["L-002", "Bala", "Referral", "not-a-date", "", "-500", "needs review"]
    ]), "Leads");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
      ["Lead ID", "Caller Name", "Source"],
      ["L-003", "Cathy", "Walk-in"]
    ]), "Follow-ups");

    const response = await request(app)
      .post("/api/v1/sales-intelligence/preview")
      .set("Authorization", "Bearer valid-token")
      .set("x-workspace-id", "00000000-0000-0000-0000-000000000000")
      .attach("files", XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }), {
        filename: "team-leads.xlsx",
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ ok: true });
    expect(response.body.data).toMatchObject({
      filename: "team-leads.xlsx",
      fileCount: 1,
      totalRows: 4,
      duplicateRows: 1,
      suggestedDatasetType: "lead_report"
    });
    expect(response.body.data.sheetName).toContain("team-leads.xlsx / Leads");
    expect(response.body.data.sheetName).toContain("team-leads.xlsx / Follow-ups");
    expect(response.body.data.columns).toEqual(expect.arrayContaining([
      expect.objectContaining({ header: "Lead ID", suggestion: "lead_id" }),
      expect.objectContaining({ header: "Unknown Field", suggestion: null })
    ]));
    expect(response.body.data.mapping["Unknown Field"]).toBeUndefined();
    expect(response.body.data.quality).toMatchObject({ invalidRows: 1 });
    expect(response.body.data.quality.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: "enquiry_date", severity: "invalid" }),
      expect.objectContaining({ field: "booking_value", severity: "invalid" })
    ]));
  });

  it.each([
    ["CSV", "team-leads.csv", "text/csv", Buffer.from("Lead ID,Source\nL-010,Website\n")],
    ["XLS", "team-leads.xls", "application/vnd.ms-excel", (() => {
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["Lead ID", "Source"], ["L-011", "Referral"]]), "Leads");
      return XLSX.write(workbook, { type: "buffer", bookType: "xls" });
    })()]
  ])("previews a real %s upload through the same route", async (_format, filename, contentType, buffer) => {
    const response = await request(app)
      .post("/api/v1/sales-intelligence/preview")
      .set("Authorization", "Bearer valid-token")
      .set("x-workspace-id", "00000000-0000-0000-0000-000000000000")
      .attach("files", buffer, { filename, contentType });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ filename, fileCount: 1, totalRows: 1, suggestedDatasetType: "lead_report" });
    expect(response.body.data.columns).toEqual(expect.arrayContaining([
      expect.objectContaining({ header: "Lead ID", suggestion: "lead_id" })
    ]));
  });

  it("generates an intelligence ZIP through the registered export route", async () => {
    const response = await request(app)
      .get("/api/v1/reports/export/agm-executive")
      .set("Authorization", "Bearer valid-token")
      .set("x-workspace-id", "00000000-0000-0000-0000-000000000000");
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("application/zip");
    expect(response.headers["content-disposition"]).toContain("nova-agm-executive-intelligence.zip");
  });
});
