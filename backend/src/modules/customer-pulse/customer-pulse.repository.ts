import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import type { SubmitCustomerPulseInput } from "./customer-pulse.validators.js";

export interface CustomerPulseSessionRecord {
  id: string;
  workspace_id: string;
  customer_id: string;
  employee_id: string;
  site_visit_id: string;
  secure_token: string;
  status: "active" | "submitted" | "expired" | "cancelled";
  created_at: string;
  submitted_at: string | null;
  qr_generated_at: string;
}

export interface CustomerPulseContextRecord extends CustomerPulseSessionRecord {
  workspaces: { id: string; name: string; status: string; deleted_at: string | null } | null;
  customers: { id: string; display_name: string; deleted_at: string | null } | null;
  employees: { id: string; full_name: string; status: string; deleted_at: string | null } | null;
  customer_site_visits: {
    id: string;
    visit_time: string;
    property_project_name: string | null;
    verification_status: string;
  } | null;
}

export class CustomerPulseRepository extends SupabaseRepository {
  async findWorkspace(workspaceId: string) {
    const { data, error } = await this.db
      .from("workspaces")
      .select("id, name, status, deleted_at")
      .eq("id", workspaceId)
      .is("deleted_at", null)
      .maybeSingle();
    this.ensureNoError(error);
    return data;
  }

  async findEmployee(workspaceId: string, employeeId: string) {
    const { data, error } = await this.db
      .from("employees")
      .select("id, full_name, status, deleted_at")
      .eq("workspace_id", workspaceId)
      .eq("id", employeeId)
      .is("deleted_at", null)
      .maybeSingle();
    this.ensureNoError(error);
    return data;
  }

  async findCustomer(workspaceId: string, customerId: string) {
    const { data, error } = await this.db
      .from("customers")
      .select("id, display_name, deleted_at")
      .eq("workspace_id", workspaceId)
      .eq("id", customerId)
      .is("deleted_at", null)
      .maybeSingle();
    this.ensureNoError(error);
    return data;
  }

  async findSiteVisit(workspaceId: string, customerId: string, siteVisitId: string) {
    const { data, error } = await this.db
      .from("customer_site_visits")
      .select("id, customer_id, employee_id, workspace_id, visit_time, property_project_name, verification_status")
      .eq("workspace_id", workspaceId)
      .eq("customer_id", customerId)
      .eq("id", siteVisitId)
      .maybeSingle();
    this.ensureNoError(error);
    return data;
  }

  async findActiveSessionForVisit(workspaceId: string, siteVisitId: string): Promise<CustomerPulseSessionRecord | null> {
    const { data, error } = await this.db
      .from("customer_pulse_sessions")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("site_visit_id", siteVisitId)
      .eq("status", "active")
      .maybeSingle<CustomerPulseSessionRecord>();
    this.ensureNoError(error);
    return data;
  }

  async createSession(input: {
    workspaceId: string;
    customerId: string;
    employeeId: string;
    siteVisitId: string;
    secureToken: string;
  }): Promise<CustomerPulseSessionRecord> {
    const { data, error } = await this.db
      .from("customer_pulse_sessions")
      .insert({
        workspace_id: input.workspaceId,
        customer_id: input.customerId,
        employee_id: input.employeeId,
        site_visit_id: input.siteVisitId,
        secure_token: input.secureToken,
        status: "active",
        qr_generated_at: new Date().toISOString()
      })
      .select("*")
      .single<CustomerPulseSessionRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async expireSession(sessionId: string): Promise<void> {
    const { error } = await this.db
      .from("customer_pulse_sessions")
      .update({ status: "expired" })
      .eq("id", sessionId)
      .eq("status", "active");
    this.ensureNoError(error);
  }

  async findSessionByToken(token: string): Promise<CustomerPulseContextRecord | null> {
    const { data, error } = await this.db
      .from("customer_pulse_sessions")
      .select(`
        *,
        workspaces(id, name, status, deleted_at),
        customers(id, display_name, deleted_at),
        employees(id, full_name, status, deleted_at),
        customer_site_visits(id, visit_time, property_project_name, verification_status)
      `)
      .eq("secure_token", token)
      .maybeSingle<CustomerPulseContextRecord>();
    this.ensureNoError(error);
    return data;
  }

  async submitAnswers(sessionId: string, answers: SubmitCustomerPulseInput["answers"]) {
    const rows = answers.map((answer) => ({
      session_id: sessionId,
      question_key: answer.questionKey,
      question_type: answer.questionType,
      answer: answer.answer
    }));

    const { data, error } = await this.db
      .from("customer_pulse_answers")
      .insert(rows)
      .select("*");
    this.ensureNoError(error);
    return data || [];
  }

  async markSubmitted(sessionId: string): Promise<CustomerPulseSessionRecord> {
    const { data, error } = await this.db
      .from("customer_pulse_sessions")
      .update({
        status: "submitted",
        submitted_at: new Date().toISOString()
      })
      .eq("id", sessionId)
      .eq("status", "active")
      .select("*")
      .single<CustomerPulseSessionRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async getLatestSubmission(workspaceId: string, customerId: string) {
    const { data, error } = await this.db
      .from("customer_pulse_sessions")
      .select(`
        *,
        customer_pulse_answers(*),
        customer_pulse_summary(*),
        customer_site_visits(id, visit_time, property_project_name, verification_status)
      `)
      .eq("workspace_id", workspaceId)
      .eq("customer_id", customerId)
      .eq("status", "submitted")
      .order("submitted_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    this.ensureNoError(error);
    return data;
  }

  async upsertSummary(input: {
    sessionId: string;
    workspaceId: string;
    customerId: string;
    siteVisitId: string;
    summaryData: Record<string, any>;
  }) {
    const { data, error } = await this.db
      .from("customer_pulse_summary")
      .upsert({
        session_id: input.sessionId,
        workspace_id: input.workspaceId,
        customer_id: input.customerId,
        site_visit_id: input.siteVisitId,
        summary_data: input.summaryData
      }, { onConflict: "session_id" })
      .select("*")
      .single();
    this.ensureNoError(error);
    return data;
  }
}
