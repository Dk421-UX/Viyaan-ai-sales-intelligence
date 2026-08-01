import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import type { ListResult } from "../../repositories/repository-result.js";
import { toRange } from "../../utils/pagination.js";
import type { CustomerCreateInput, CustomerListQuery, CustomerUpdateInput } from "./customer.validators.js";

export interface CustomerRecord {
  id: string;
  workspace_id: string;
  display_name: string;
  phone: string | null;
  email: string | null;
  source: string | null;
  assigned_employee_id: string | null;
  buying_stage: string | null;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export class CustomerRepository extends SupabaseRepository {
  async create(workspaceId: string, input: CustomerCreateInput): Promise<CustomerRecord> {
    const { data, error } = await this.db
      .from("customers")
      .insert({
        workspace_id: workspaceId,
        display_name: input.displayName,
        phone: input.phone ?? null,
        email: input.email ?? null,
        source: input.source ?? null,
        assigned_employee_id: input.assignedEmployeeId ?? null,
        metadata: {
          ...(input.metadata ?? {}),
          ...(input.interestedProjects ? { interestedProjects: input.interestedProjects, interest: input.interestedProjects.join(", ") } : {})
        }
      })
      .select("*")
      .single<CustomerRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async findDuplicate(workspaceId: string, field: "phone" | "email", value: string) {
    const { data, error } = await this.db
      .from("customers")
      .select("id, display_name, phone, email")
      .eq("workspace_id", workspaceId)
      .eq(field, value)
      .is("deleted_at", null)
      .maybeSingle();
    this.ensureNoError(error);
    return data;
  }

  async list(workspaceId: string, query: CustomerListQuery & { assignedEmployeeId?: string; agmTeamId?: string }): Promise<ListResult<CustomerRecord>> {
    const { from, to } = toRange(query);
    let builder = this.db
      .from("customers")
      .select("*", { count: "exact" })
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .range(from, to);
    if (query.search) builder = builder.ilike("display_name", `%${query.search}%`);
    if (query.buyingStage) builder = builder.eq("buying_stage", query.buyingStage);
    if (query.assignedEmployeeId) builder = builder.eq("assigned_employee_id", query.assignedEmployeeId);
    
    if (query.agmTeamId) {
      const { data: employees } = await this.db
        .from("employees")
        .select("id")
        .eq("workspace_id", workspaceId)
        .eq("agm_team_id", query.agmTeamId)
        .is("deleted_at", null);
      const employeeIds = (employees || []).map((e) => e.id);
      
      const { data: team } = await this.db
        .from("agm_teams")
        .select("assigned_agm_user_id")
        .eq("workspace_id", workspaceId)
        .eq("id", query.agmTeamId)
        .is("deleted_at", null)
        .maybeSingle();
      if (team?.assigned_agm_user_id) {
        employeeIds.push(team.assigned_agm_user_id);
      }

      if (employeeIds.length > 0) {
        builder = builder.in("assigned_employee_id", employeeIds);
      } else {
        builder = builder.eq("assigned_employee_id", "00000000-0000-0000-0000-000000000000");
      }
    }

    const { data, error, count } = await builder;
    this.ensureNoError(error);
    return { items: (data ?? []) as CustomerRecord[], total: count ?? 0 };
  }

  async update(workspaceId: string, id: string, input: CustomerUpdateInput): Promise<CustomerRecord> {
    const updatePayload: Record<string, any> = {};
    if (input.displayName !== undefined) updatePayload.display_name = input.displayName;
    if (input.phone !== undefined) updatePayload.phone = input.phone;
    if (input.email !== undefined) updatePayload.email = input.email;
    if (input.source !== undefined) updatePayload.source = input.source;
    if (input.buyingStage !== undefined) updatePayload.buying_stage = input.buyingStage;
    if (input.assignedEmployeeId !== undefined) updatePayload.assigned_employee_id = input.assignedEmployeeId;
    if (input.metadata !== undefined || input.interestedProjects !== undefined) {
      const existing = await this.findById(workspaceId, id);
      const nextMetadata = { ...(existing?.metadata ?? {}), ...(input.metadata ?? {}) };
      if (input.interestedProjects !== undefined) {
        nextMetadata.interestedProjects = input.interestedProjects;
        nextMetadata.interest = input.interestedProjects.join(", ");
      }
      updatePayload.metadata = nextMetadata;
    }

    const { data, error } = await this.db
      .from("customers")
      .update(updatePayload)
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("*")
      .single<CustomerRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async findById(workspaceId: string, id: string): Promise<CustomerRecord | null> {
    const { data, error } = await this.db
      .from("customers")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle<CustomerRecord>();
    this.ensureNoError(error);
    return data;
  }

  async softDelete(workspaceId: string, id: string): Promise<CustomerRecord> {
    const { data, error } = await this.db
      .from("customers")
      .update({ deleted_at: new Date().toISOString() })
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("*")
      .single<CustomerRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }
}
