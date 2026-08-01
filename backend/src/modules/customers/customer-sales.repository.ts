import { SupabaseRepository } from "../../repositories/supabase-repository.js";

export class CustomerSalesRepository extends SupabaseRepository {
  async createInteraction(workspaceId: string, employeeId: string, customerId: string, input: any) {
    const { data, error } = await this.db
      .from("customer_interactions")
      .insert({
        workspace_id: workspaceId,
        customer_id: customerId,
        employee_id: employeeId,
        interaction_notes: input.interactionNotes,
        loan_information: input.loanInformation || null,
        financial_information: input.financialInformation || null,
        conversation_notes: input.conversationNotes || null,
        follow_up_notes: input.followUpNotes || null
      })
      .select("*")
      .single();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async getInteractions(workspaceId: string, customerId: string) {
    const { data, error } = await this.db
      .from("customer_interactions")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("customer_id", customerId)
      .is("deleted_at", null)
      .order("interaction_date", { ascending: false });
    this.ensureNoError(error);
    return data || [];
  }

  async createPropertyDetails(workspaceId: string, customerId: string, input: any) {
    const { data, error } = await this.db
      .from("customer_property_details")
      .insert({
        workspace_id: workspaceId,
        customer_id: customerId,
        project_name: input.projectName || null,
        builder: input.builder || null,
        property_type: input.propertyType || null,
        location: input.location || null,
        area: input.area || null,
        unit_number: input.unitNumber || null,
        construction_status: input.constructionStatus || null,
        property_cost: input.propertyCost ? Number(input.propertyCost) : null,
        booking_amount: input.bookingAmount ? Number(input.bookingAmount) : null,
        loan_amount: input.loanAmount ? Number(input.loanAmount) : null,
        down_payment: input.downPayment ? Number(input.downPayment) : null,
        registration_date: input.registrationDate || null
      })
      .select("*")
      .single();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async getPropertyDetails(workspaceId: string, customerId: string) {
    const { data, error } = await this.db
      .from("customer_property_details")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("customer_id", customerId)
      .is("deleted_at", null);
    this.ensureNoError(error);
    return data || [];
  }

  async createAiAnalysis(workspaceId: string, customerId: string, interactionId: string, analysis: any) {
    const { data, error } = await this.db
      .from("customer_ai_analysis")
      .insert({
        workspace_id: workspaceId,
        customer_id: customerId,
        interaction_id: interactionId,
        customer_sentiment: analysis.customerSentiment || analysis.sentiment || null,
        buying_intent: analysis.buyingIntent || analysis.intent || null,
        urgency: analysis.urgency || null,
        objections: analysis.objections || [],
        pain_points: analysis.painPoints || [],
        risk_factors: analysis.riskFactors || [],
        financial_readiness: analysis.financialReadiness || null,
        competitor_mentions: analysis.competitorMentions || [],
        loan_eligibility_indicators: analysis.loanEligibilityIndicators || null,
        property_preference: analysis.propertyPreference || null,
        family_requirements: analysis.familyRequirements || null,
        next_best_action: analysis.nextBestAction || null,
        recommended_follow_up: analysis.recommendedFollowUp || null,
        lead_stage: analysis.leadStage || null,
        lead_score: analysis.leadScore ? Number(analysis.leadScore) : null,
        conversion_probability: analysis.conversionProbability ? Number(analysis.conversionProbability) : null,
        priority: analysis.priority || null
      })
      .select("*")
      .single();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async getAiAnalyses(workspaceId: string, customerId: string) {
    const { data, error } = await this.db
      .from("customer_ai_analysis")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("customer_id", customerId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    this.ensureNoError(error);
    return data || [];
  }

  async createCall(workspaceId: string, employeeId: string, customerId: string, input: any) {
    const { data, error } = await this.db
      .from("customer_calls")
      .insert({
        workspace_id: workspaceId,
        customer_id: customerId,
        employee_id: employeeId,
        phone: input.phone,
        start_time: input.startTime,
        end_time: input.endTime,
        duration_seconds: Number(input.durationSeconds),
        purpose: input.purpose || null,
        outcome: input.outcome || null,
        follow_up_required: !!input.followUpRequired,
        verification_status: input.verificationStatus || "pending"
      })
      .select("*")
      .single();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async getCalls(workspaceId: string, customerId: string) {
    const { data, error } = await this.db
      .from("customer_calls")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("customer_id", customerId)
      .order("start_time", { ascending: false });
    this.ensureNoError(error);
    return data || [];
  }

  async createSiteVisit(workspaceId: string, employeeId: string, customerId: string, input: any) {
    const { data, error } = await this.db
      .from("customer_site_visits")
      .insert({
        workspace_id: workspaceId,
        customer_id: customerId,
        employee_id: employeeId,
        property_project_name: input.propertyProjectName || null,
        visit_time: input.visitTime,
        visit_duration_minutes: input.visitDurationMinutes ? Number(input.visitDurationMinutes) : null,
        notes: input.notes || null,
        gps_latitude: input.gpsLatitude ? Number(input.gpsLatitude) : null,
        gps_longitude: input.gpsLongitude ? Number(input.gpsLongitude) : null,
        geo_accuracy_meters: input.geoAccuracyMeters ? Number(input.geoAccuracyMeters) : null,
        photo_proof_url: input.photoProofUrl || null,
        customer_signature_url: input.customerSignatureUrl || null,
        verification_status: input.verificationStatus || "pending"
      })
      .select("*")
      .single();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async getSiteVisits(workspaceId: string, customerId: string) {
    const { data, error } = await this.db
      .from("customer_site_visits")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("customer_id", customerId)
      .order("visit_time", { ascending: false });
    this.ensureNoError(error);
    return data || [];
  }

  async updateCallVerification(workspaceId: string, callId: string, status: string, verifierId: string) {
    const { data, error } = await this.db
      .from("customer_calls")
      .update({
        verification_status: status,
        verified_by: verifierId,
        verified_at: new Date().toISOString()
      })
      .eq("workspace_id", workspaceId)
      .eq("id", callId)
      .select("*")
      .single();
    this.ensureNoError(error);
    return this.requireData(data);
  }

  async updateSiteVisitVerification(workspaceId: string, visitId: string, status: string, verifierId: string) {
    const { data, error } = await this.db
      .from("customer_site_visits")
      .update({
        verification_status: status,
        verified_by: verifierId,
        verified_at: new Date().toISOString()
      })
      .eq("workspace_id", workspaceId)
      .eq("id", visitId)
      .select("*")
      .single();
    this.ensureNoError(error);
    return this.requireData(data);
  }
}

