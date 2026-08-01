import { SupabaseRepository } from "../../repositories/supabase-repository.js";
import { AppError } from "../../utils/errors.js";
import type { ProfessionalProfileInput } from "./professional-profile.validators.js";

export interface ProfessionalProfileRecord {
  id: string;
  workspace_id: string;
  employee_id: string;
  total_sales_experience_years: number;
  lifetime_bookings: number;
  lifetime_sq_ft_sold: number;
  lifetime_revenue: number | null;
  highest_value_deal_closed: number | null;
  property_expertise: string[];
  skill_ratings: Record<string, number>;
  languages_spoken: string[];
  preferred_property_type: string[];
  preferred_sales_region: string | null;
  preferred_customer_segment: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
  deleted_at: string | null;
}

export interface ProfessionalProfileStatusRecord {
  employee_id: string;
  professional_profile_completed: boolean;
  profile_id?: string | null;
}

function toDatabasePayload(input: ProfessionalProfileInput, employeeId: string, actorEmployeeId: string) {
  return {
    employee_id: employeeId,
    total_sales_experience_years: input.totalSalesExperienceYears,
    lifetime_bookings: input.lifetimeBookings,
    lifetime_sq_ft_sold: input.lifetimeSqFtSold,
    lifetime_revenue: input.lifetimeRevenue ?? null,
    highest_value_deal_closed: input.highestValueDealClosed ?? null,
    property_expertise: input.propertyExpertise,
    skill_ratings: input.skillRatings,
    languages_spoken: input.languagesSpoken,
    preferred_property_type: input.preferredPropertyType ?? [],
    preferred_sales_region: input.preferredSalesRegion || null,
    preferred_customer_segment: input.preferredCustomerSegment ?? null,
    updated_by: actorEmployeeId,
    updated_at: new Date().toISOString()
  };
}

export class ProfessionalProfileRepository extends SupabaseRepository {
  async employeeExists(workspaceId: string, employeeId: string): Promise<boolean> {
    const { data, error } = await this.db
      .from("employees")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("id", employeeId)
      .is("deleted_at", null)
      .maybeSingle();
    this.ensureNoError(error);
    return Boolean(data);
  }

  async findByEmployeeId(workspaceId: string, employeeId: string): Promise<ProfessionalProfileRecord | null> {
    const { data, error } = await this.db
      .from("professional_profiles")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("employee_id", employeeId)
      .is("deleted_at", null)
      .maybeSingle<ProfessionalProfileRecord>();
    this.ensureNoError(error);
    return data ?? null;
  }

  async create(
    workspaceId: string,
    employeeId: string,
    actorEmployeeId: string,
    input: ProfessionalProfileInput
  ): Promise<ProfessionalProfileRecord> {
    const { data, error } = await this.db
      .from("professional_profiles")
      .insert({
        workspace_id: workspaceId,
        created_by: actorEmployeeId,
        ...toDatabasePayload(input, employeeId, actorEmployeeId)
      })
      .select("*")
      .single<ProfessionalProfileRecord>();
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      throw new AppError(409, "PROFESSIONAL_PROFILE_ALREADY_EXISTS", "A professional profile already exists for this employee.");
    }
    this.ensureNoError(error, "PROFESSIONAL_PROFILE_CREATE_FAILED");
    return this.requireData(data);
  }

  async update(
    workspaceId: string,
    employeeId: string,
    actorEmployeeId: string,
    input: ProfessionalProfileInput
  ): Promise<ProfessionalProfileRecord> {
    const { data, error } = await this.db
      .from("professional_profiles")
      .update(toDatabasePayload(input, employeeId, actorEmployeeId))
      .eq("workspace_id", workspaceId)
      .eq("employee_id", employeeId)
      .is("deleted_at", null)
      .select("*")
      .single<ProfessionalProfileRecord>();
    this.ensureNoError(error, "PROFESSIONAL_PROFILE_UPDATE_FAILED");
    return this.requireData(data);
  }

  async markCompleted(workspaceId: string, employeeId: string): Promise<void> {
    const { error } = await this.db
      .from("employees")
      .update({
        professional_profile_completed: true,
        updated_at: new Date().toISOString()
      })
      .eq("workspace_id", workspaceId)
      .eq("id", employeeId);
    this.ensureNoError(error, "PROFESSIONAL_PROFILE_STATUS_UPDATE_FAILED");
  }

  async getStatus(workspaceId: string, employeeId: string): Promise<ProfessionalProfileStatusRecord> {
    const [{ data: employee, error: employeeError }, profile] = await Promise.all([
      this.db
        .from("employees")
        .select("id, professional_profile_completed")
        .eq("workspace_id", workspaceId)
        .eq("id", employeeId)
        .is("deleted_at", null)
        .maybeSingle<{ id: string; professional_profile_completed: boolean }>(),
      this.findByEmployeeId(workspaceId, employeeId)
    ]);
    this.ensureNoError(employeeError);
    return {
      employee_id: employeeId,
      professional_profile_completed: Boolean(employee?.professional_profile_completed || profile),
      profile_id: profile?.id ?? null
    };
  }
}
