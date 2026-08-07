import { describe, expect, it } from "vitest";
import { CustomerPulseService } from "./customer-pulse.service.js";

const activeSession = {
  id: "11111111-1111-4111-8111-111111111111",
  workspace_id: "22222222-2222-4222-8222-222222222222",
  customer_id: "33333333-3333-4333-8333-333333333333",
  employee_id: "44444444-4444-4444-8444-444444444444",
  site_visit_id: "55555555-5555-4555-8555-555555555555",
  secure_token: "secure_customer_pulse_token_123456",
  status: "active",
  created_at: new Date().toISOString(),
  submitted_at: null,
  qr_generated_at: new Date().toISOString(),
  workspaces: { id: "22222222-2222-4222-8222-222222222222", name: "Nova Lifespace", status: "active", deleted_at: null },
  customers: { id: "33333333-3333-4333-8333-333333333333", display_name: "Priya Customer", deleted_at: null },
  employees: { id: "44444444-4444-4444-8444-444444444444", full_name: "Sales Manager", status: "active", deleted_at: null },
  customer_site_visits: {
    id: "55555555-5555-4555-8555-555555555555",
    visit_time: new Date().toISOString(),
    property_project_name: "Nova Edens",
    verification_status: "verified"
  }
} as const;

function createRepository(overrides: Record<string, unknown> = {}) {
  return {
    findWorkspace: async () => activeSession.workspaces,
    findEmployee: async () => activeSession.employees,
    findCustomer: async () => activeSession.customers,
    findSiteVisit: async () => ({
      id: activeSession.site_visit_id,
      customer_id: activeSession.customer_id,
      employee_id: activeSession.employee_id,
      workspace_id: activeSession.workspace_id,
      visit_time: activeSession.customer_site_visits.visit_time,
      property_project_name: activeSession.customer_site_visits.property_project_name,
      verification_status: activeSession.customer_site_visits.verification_status
    }),
    findActiveSessionForVisit: async () => null,
    createSession: async () => activeSession,
    expireSession: async () => undefined,
    findSessionByToken: async () => activeSession,
    submitAnswers: async (_sessionId: string, answers: unknown[]) => answers,
    markSubmitted: async () => ({ ...activeSession, status: "submitted", submitted_at: new Date().toISOString() }),
    upsertSummary: async (input: unknown) => input,
    ...overrides
  };
}

const validAnswers = {
  answers: [
    { questionKey: "visit_rating", questionType: "single_choice", answer: "😊 Excellent" },
    { questionKey: "customer_statement", questionType: "single_choice", answer: "I can imagine living here." },
    { questionKey: "decision_factors", questionType: "multi_choice", answer: ["Price", "Location"] },
    { questionKey: "decision_timeline", questionType: "single_choice", answer: "Immediately" },
    { questionKey: "contact_method", questionType: "single_choice", answer: "WhatsApp" },
    { questionKey: "explanation_feedback", questionType: "text", answer: "Nothing, all good." },
    { questionKey: "additional_feedback", questionType: "text", answer: "Very impressed." }
  ]
} as const;

describe("CustomerPulseService", () => {
  it("returns public form metadata without exposing database IDs", async () => {
    const service = new CustomerPulseService(createRepository() as any);

    const metadata = await service.getPublicForm("secure_customer_pulse_token_123456");

    expect(metadata.customerName).toBe("Priya Customer");
    expect(metadata.questions).toHaveLength(7);
    expect(JSON.stringify(metadata)).not.toContain(activeSession.id);
  });

  it("stores answers and marks the session submitted", async () => {
    const service = new CustomerPulseService(createRepository() as any);

    const result = await service.submit("secure_customer_pulse_token_123456", validAnswers);

    expect(result.answersStored).toBe(7);
    expect(result.session.status).toBe("submitted");
  });

  it("blocks duplicate submissions", async () => {
    const repository = createRepository({
      findSessionByToken: async () => ({ ...activeSession, status: "submitted", submitted_at: new Date().toISOString() })
    });
    const service = new CustomerPulseService(repository as any);

    await expect(service.submit("secure_customer_pulse_token_123456", validAnswers)).rejects.toMatchObject({
      statusCode: 409,
      code: "CUSTOMER_PULSE_ALREADY_SUBMITTED"
    });
  });

  it("blocks inactive employees", async () => {
    const repository = createRepository({
      findSessionByToken: async () => ({
        ...activeSession,
        employees: { ...activeSession.employees, status: "disabled" }
      })
    });
    const service = new CustomerPulseService(repository as any);

    await expect(service.getPublicForm("secure_customer_pulse_token_123456")).rejects.toMatchObject({
      statusCode: 403,
      code: "FORBIDDEN"
    });
  });

  it("expires stale active sessions before creating a fresh QR session", async () => {
    const expiredSession = {
      ...activeSession,
      qr_generated_at: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString()
    };
    const calls: string[] = [];
    const repository = createRepository({
      findActiveSessionForVisit: async () => expiredSession,
      expireSession: async () => {
        calls.push("expire");
      },
      createSession: async () => {
        calls.push("create");
        return activeSession;
      }
    });
    const service = new CustomerPulseService(repository as any);

    const result = await service.createSession(activeSession.workspace_id, activeSession.employee_id, {
      customerId: activeSession.customer_id,
      siteVisitId: activeSession.site_visit_id
    });

    expect(result.token).toBe(activeSession.secure_token);
    expect(calls).toEqual(["expire", "create"]);
  });
});
