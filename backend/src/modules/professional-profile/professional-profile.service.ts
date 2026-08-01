import { logger } from "../../config/logger.js";
import { AppError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { roleRank } from "../../middleware/authorization.js";
import type { RoleCode } from "../../types/auth.js";
import { ProfessionalProfileRepository } from "./professional-profile.repository.js";
import type { ProfessionalProfileInput } from "./professional-profile.validators.js";
import { supabaseAdmin } from "../../config/supabase.js";

function canManageAllProfiles(role: RoleCode): boolean {
  return roleRank[role] >= roleRank.admin;
}

function toApiProfile(record: any) {
  if (!record) return null;
  return {
    id: record.id,
    employeeId: record.employee_id,
    totalSalesExperienceYears: record.total_sales_experience_years,
    lifetimeBookings: record.lifetime_bookings,
    lifetimeSqFtSold: record.lifetime_sq_ft_sold,
    lifetimeRevenue: record.lifetime_revenue,
    highestValueDealClosed: record.highest_value_deal_closed,
    propertyExpertise: record.property_expertise,
    skillRatings: record.skill_ratings,
    languagesSpoken: record.languages_spoken,
    preferredPropertyType: record.preferred_property_type,
    preferredSalesRegion: record.preferred_sales_region,
    preferredCustomerSegment: record.preferred_customer_segment,
    createdAt: record.created_at,
    updatedAt: record.updated_at
  };
}

export class ProfessionalProfileService {
  constructor(private readonly repository = new ProfessionalProfileRepository()) {}

  private async resolveUpdaterName(workspaceId: string, updatedByUuid: string | null): Promise<string> {
    if (!updatedByUuid) return "N/A";
    
    // Check employees first
    const { data: employee, error: empError } = await supabaseAdmin
      .from("employees")
      .select("full_name")
      .eq("workspace_id", workspaceId)
      .eq("id", updatedByUuid)
      .maybeSingle();
      
    if (!empError && employee?.full_name) {
      return employee.full_name;
    }
    
    // Check administrators next
    const { data: admin, error: admError } = await supabaseAdmin
      .from("administrators")
      .select("username")
      .eq("id", updatedByUuid)
      .maybeSingle();
      
    if (!admError && admin?.username) {
      return `Administrator (${admin.username})`;
    }
    
    return "System / Admin";
  }

  async resolveEmployeeId(
    workspaceId: string,
    requestEmployeeId: string,
    role: RoleCode,
    requestedEmployeeId?: string
  ): Promise<string> {
    if (!requestedEmployeeId) return requestEmployeeId;
    if (requestedEmployeeId === requestEmployeeId) return requestEmployeeId;

    if (role === "admin" || role === "owner") {
      return requestedEmployeeId;
    }

    if (role === "manager") {
      const { data: team, error: teamErr } = await supabaseAdmin
        .from("agm_teams")
        .select("id")
        .eq("workspace_id", workspaceId)
        .eq("assigned_agm_user_id", requestEmployeeId)
        .is("deleted_at", null)
        .maybeSingle();

      if (teamErr || !team) {
        throw new ForbiddenError("Access denied: You do not manage any AGM team.");
      }

      const { data: emp, error: empErr } = await supabaseAdmin
        .from("employees")
        .select("agm_team_id")
        .eq("workspace_id", workspaceId)
        .eq("id", requestedEmployeeId)
        .is("deleted_at", null)
        .maybeSingle();

      if (empErr || !emp || emp.agm_team_id !== team.id) {
        throw new ForbiddenError("Access denied: Employee does not belong to your team.");
      }

      return requestedEmployeeId;
    }

    throw new ForbiddenError("Only administrators and team managers can access other employees' professional profiles.");
  }

  async getProfile(workspaceId: string, requestEmployeeId: string, role: RoleCode, requestedEmployeeId?: string) {
    const employeeId = await this.resolveEmployeeId(workspaceId, requestEmployeeId, role, requestedEmployeeId);
    const exists = await this.repository.employeeExists(workspaceId, employeeId);
    if (!exists) throw new NotFoundError("Employee");
    
    const record = await this.repository.findByEmployeeId(workspaceId, employeeId);
    if (!record) return null;
    
    const updatedByName = await this.resolveUpdaterName(workspaceId, record.updated_by);
    return {
      ...toApiProfile(record),
      updatedBy: record.updated_by,
      updatedByName
    };
  }

  async getStatus(workspaceId: string, requestEmployeeId: string, role: RoleCode, requestedEmployeeId?: string) {
    const employeeId = await this.resolveEmployeeId(workspaceId, requestEmployeeId, role, requestedEmployeeId);
    const exists = await this.repository.employeeExists(workspaceId, employeeId);
    if (!exists) throw new NotFoundError("Employee");
    
    const status = await this.repository.getStatus(workspaceId, employeeId);
    
    // Check if team assignment exists
    const { data: emp } = await supabaseAdmin
      .from("employees")
      .select("agm_team_id")
      .eq("workspace_id", workspaceId)
      .eq("id", employeeId)
      .maybeSingle();

    return {
      employeeId: status.employee_id,
      professionalProfileCompleted: status.professional_profile_completed,
      profileId: status.profile_id ?? null,
      agmTeamId: emp?.agm_team_id ?? null
    };
  }

  async createProfile(workspaceId: string, requestEmployeeId: string, role: RoleCode, input: ProfessionalProfileInput) {
    const employeeId = await this.resolveEmployeeId(workspaceId, requestEmployeeId, role, input.employeeId);
    if (employeeId !== requestEmployeeId && role !== "admin" && role !== "owner") {
      throw new ForbiddenError("You cannot modify another employee's professional profile.");
    }

    const exists = await this.repository.employeeExists(workspaceId, employeeId);
    if (!exists) throw new NotFoundError("Employee");

    const existing = await this.repository.findByEmployeeId(workspaceId, employeeId);
    if (existing) {
      throw new AppError(409, "PROFESSIONAL_PROFILE_ALREADY_EXISTS", "A professional profile already exists for this employee.");
    }

    const profile = await this.repository.create(workspaceId, employeeId, requestEmployeeId, input);
    await this.repository.markCompleted(workspaceId, employeeId);
    logger.info({ workspaceId, employeeId, actorEmployeeId: requestEmployeeId }, "Professional profile created");
    
    const updatedByName = await this.resolveUpdaterName(workspaceId, profile.updated_by);
    return {
      ...toApiProfile(profile),
      updatedBy: profile.updated_by,
      updatedByName
    };
  }

  async updateProfile(
    workspaceId: string,
    requestEmployeeId: string,
    role: RoleCode,
    input: ProfessionalProfileInput,
    requestedEmployeeId?: string
  ) {
    const employeeId = await this.resolveEmployeeId(workspaceId, requestEmployeeId, role, requestedEmployeeId ?? input.employeeId);
    if (employeeId !== requestEmployeeId && role !== "admin" && role !== "owner") {
      throw new ForbiddenError("You cannot modify another employee's professional profile.");
    }

    const existing = await this.repository.findByEmployeeId(workspaceId, employeeId);
    if (!existing) throw new NotFoundError("Professional profile");

    const profile = await this.repository.update(workspaceId, employeeId, requestEmployeeId, input);
    await this.repository.markCompleted(workspaceId, employeeId);
    logger.info({ workspaceId, employeeId, actorEmployeeId: requestEmployeeId }, "Professional profile updated");
    
    const updatedByName = await this.resolveUpdaterName(workspaceId, profile.updated_by);
    return {
      ...toApiProfile(profile),
      updatedBy: profile.updated_by,
      updatedByName
    };
  }
}
