import { createHash } from "node:crypto";
import { v5 as uuidv5 } from "uuid";
import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import type { ListResult } from "../../repositories/repository-result.js";
import { toRange } from "../../utils/pagination.js";
import type { RoleCode } from "../../types/auth.js";
import { ForbiddenError } from "../../utils/errors.js";
import type { EmployeeCreateInput, EmployeeListQuery, EmployeeSessionInput } from "./employee.validators.js";

export interface EmployeeRecord {
  id: string;
  workspace_id: string;
  user_id: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  status: string;
  employee_code?: string | null;
  designation?: string | null;
  department?: string | null;
  branch?: string | null;
  last_login?: string | null;
  agm_team_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceRecord {
  id: string;
  name: string;
  slug: string;
  status: string;
}

const INTERNAL_USER_NAMESPACE = "c35c3b79-7dd0-4e12-9e26-54d432d28d9b";
const DEFAULT_WORKSPACE = {
  name: "Nova Lifespace Workspace",
  slug: "nova-lifespace",
  status: "active"
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 64) || "employee";
}

function shortHash(value: string): string {
  return createHash("sha1").update(value).digest("hex").slice(0, 10);
}

export class EmployeeRepository extends SupabaseRepository {
  async create(workspaceId: string, input: EmployeeCreateInput): Promise<EmployeeRecord> {
    const { data, error } = await this.db
      .from("employees")
      .insert({
        workspace_id: workspaceId,
        user_id: input.userId ?? null,
        full_name: input.fullName,
        email: input.email,
        phone: input.phone ?? null
      })
      .select("*")
      .single<EmployeeRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async list(workspaceId: string, query: EmployeeListQuery & { agmTeamId?: string }): Promise<ListResult<EmployeeRecord>> {
    const { from, to } = toRange(query);
    let builder = this.db
      .from("employees")
      .select("*", { count: "exact" })
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .range(from, to);
    if (query.search) builder = builder.ilike("full_name", `%${query.search}%`);
    if (query.agmTeamId) builder = builder.eq("agm_team_id", query.agmTeamId);
    const { data, error, count } = await builder;
    this.ensureNoError(error);
    return { items: (data ?? []) as EmployeeRecord[], total: count ?? 0 };
  }

  async getOrCreateDefaultWorkspace(): Promise<WorkspaceRecord> {
    const { data: existing, error: lookupError } = await this.db
      .from("workspaces")
      .select("id, name, slug, status")
      .eq("slug", DEFAULT_WORKSPACE.slug)
      .maybeSingle<WorkspaceRecord>();
    this.ensureNoError(lookupError);
    if (existing) return existing;

    const { data, error } = await this.db
      .from("workspaces")
      .insert(DEFAULT_WORKSPACE)
      .select("id, name, slug, status")
      .single<WorkspaceRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async upsertInternalEmployee(
    workspaceId: string,
    input: EmployeeSessionInput
  ): Promise<{ status: "single" | "multiple"; employee?: EmployeeRecord; matches?: EmployeeRecord[] }> {
    // If forceCreate is true, skip lookup and jump directly to creating a brand new employee record
    if (input.forceCreate) {
      const empCode = `EMP-${String(Math.floor(Math.random() * 1000000)).padStart(6, "0")}`;
      const newUserId = uuidv5(`${input.name}|${empCode}`, INTERNAL_USER_NAMESPACE);
      const email = `${slugify(input.name)}.${empCode.toLowerCase()}@internal.viyaan.local`;

      const { data: newEmp, error: createError } = await this.db
        .from("employees")
        .insert({
          workspace_id: workspaceId,
          user_id: newUserId,
          full_name: input.name,
          email,
          phone: null,
          status: "active",
          employee_code: empCode,
          designation: input.position,
          department: input.department ?? "Sales",
          branch: input.office ?? "Head Office",
          last_login: new Date().toISOString()
        })
        .select("*")
        .single<EmployeeRecord>();
      this.ensureNoError(createError);
      return { status: "single", employee: this.requireData(newEmp) };
    }

    // If a specific employee ID is selected, return that one directly
    if (input.employeeId) {
      const { data: emp, error } = await this.db
        .from("employees")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("id", input.employeeId)
        .is("deleted_at", null)
        .maybeSingle<EmployeeRecord>();
      this.ensureNoError(error);
      if (emp) {
        // Block disabled employees from logging in
        if (emp.status === 'disabled' || emp.status === 'inactive') {
          throw new ForbiddenError('Your account has been disabled. Contact your administrator.');
        }
        let code = emp.employee_code;
        const updatePayload: Record<string, any> = { last_login: new Date().toISOString() };
        if (!code) {
          code = `EMP-${String(Math.floor(Math.random() * 1000000)).padStart(6, "0")}`;
          updatePayload.employee_code = code;
          emp.employee_code = code;
        }
        if (!emp.designation) {
          updatePayload.designation = input.position;
          emp.designation = input.position;
        }
        if (!emp.department) {
          updatePayload.department = input.department ?? "Sales";
          emp.department = input.department ?? "Sales";
        }
        if (!emp.branch) {
          updatePayload.branch = input.office ?? "Head Office";
          emp.branch = input.office ?? "Head Office";
        }
        
        await this.db
          .from("employees")
          .update(updatePayload)
          .eq("id", emp.id);
        return { status: "single", employee: emp };
      }
    }

    // Check for an exact match on Name, Role/Position, Department, and Branch
    const { data: exactMatch, error: exactError } = await this.db
      .from("employees")
      .select("*")
      .eq("workspace_id", workspaceId)
      .ilike("full_name", input.name)
      .ilike("designation", input.position)
      .ilike("department", input.department ?? "Sales")
      .ilike("branch", input.office ?? "Head Office")
      .is("deleted_at", null)
      .maybeSingle<EmployeeRecord>();
    this.ensureNoError(exactError);

    if (exactMatch) {
      // Block disabled employees from logging in
      if (exactMatch.status === 'disabled' || exactMatch.status === 'inactive') {
        throw new ForbiddenError('Your account has been disabled. Contact your administrator.');
      }
      let code = exactMatch.employee_code;
      const updatePayload: Record<string, any> = { last_login: new Date().toISOString() };
      if (!code) {
        code = `EMP-${String(Math.floor(Math.random() * 1000000)).padStart(6, "0")}`;
        updatePayload.employee_code = code;
        exactMatch.employee_code = code;
      }
      
      await this.db
        .from("employees")
        .update(updatePayload)
        .eq("id", exactMatch.id);
      return { status: "single", employee: exactMatch };
    }

    // Otherwise, search for same-name matches
    const { data: matches, error: lookupError } = await this.db
      .from("employees")
      .select("*")
      .eq("workspace_id", workspaceId)
      .ilike("full_name", input.name)
      .is("deleted_at", null);
    this.ensureNoError(lookupError);

    // Filter to only active employees
    const activeMatches = (matches ?? []).filter(m => m.status !== 'disabled' && m.status !== 'inactive');
    if (activeMatches.length > 0) {
      // Self-heal matches lacking employee_code on the fly
      for (const m of activeMatches) {
        if (!m.employee_code) {
          const code = `EMP-${String(Math.floor(Math.random() * 1000000)).padStart(6, "0")}`;
          await this.db
            .from("employees")
            .update({ employee_code: code })
            .eq("id", m.id);
          m.employee_code = code;
        }
      }
      return { status: "multiple", matches: activeMatches as EmployeeRecord[] };
    }
    // activeMatches is empty — Fall through to create new employee — no active matches found

    // No profile exists: create new employee
    const empCode = `EMP-${String(Math.floor(Math.random() * 1000000)).padStart(6, "0")}`;
    const newUserId = uuidv5(`${input.name}|${empCode}`, INTERNAL_USER_NAMESPACE);
    const email = `${slugify(input.name)}.${empCode.toLowerCase()}@internal.viyaan.local`;

    const { data: newEmp, error: createError } = await this.db
      .from("employees")
      .insert({
        workspace_id: workspaceId,
        user_id: newUserId,
        full_name: input.name,
        email,
        phone: null,
        status: "active",
        employee_code: empCode,
        designation: input.position,
        department: input.department ?? "Sales",
        branch: input.office ?? "Head Office",
        last_login: new Date().toISOString()
      })
      .select("*")
      .single<EmployeeRecord>();
    this.ensureNoError(createError);

    return { status: "single", employee: this.requireData(newEmp) };
  }

  async ensureInternalRole(
    workspaceId: string,
    employeeId: string,
    userId: string,
    roleCode: RoleCode,
    permissions: string[]
  ): Promise<void> {
    const { error } = await this.db
      .from("employee_workspace_roles")
      .upsert({
        workspace_id: workspaceId,
        employee_id: employeeId,
        user_id: userId,
        role_code: roleCode,
        permissions,
        updated_at: new Date().toISOString()
      }, {
        onConflict: "workspace_id,employee_id,role_code"
      });
    this.ensureNoError(error);
  }

  async updateStatus(workspaceId: string, id: string, status: string): Promise<EmployeeRecord> {
    const { data, error } = await this.db
      .from("employees")
      .update({ status })
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("*")
      .single<EmployeeRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async updateProfile(workspaceId: string, id: string, fields: Record<string, any>): Promise<EmployeeRecord> {
    const allowed = ['full_name', 'designation', 'department', 'branch', 'phone', 'status', 'agm_team_id'];
    const payload: Record<string, any> = {};
    for (const key of allowed) {
      if (fields[key] !== undefined) payload[key] = fields[key];
    }
    if (Object.keys(payload).length === 0) throw new Error('No valid fields to update');
    const { data, error } = await this.db
      .from("employees")
      .update(payload)
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("*")
      .single<EmployeeRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async softDeleteEmployee(workspaceId: string, id: string): Promise<EmployeeRecord> {
    const { data, error } = await this.db
      .from("employees")
      .update({ deleted_at: new Date().toISOString(), status: 'deleted' })
      .eq("workspace_id", workspaceId)
      .eq("id", id)
      .select("*")
      .single<EmployeeRecord>();
    this.ensureNoError(error);
    return this.requireData(data);
  }
}
