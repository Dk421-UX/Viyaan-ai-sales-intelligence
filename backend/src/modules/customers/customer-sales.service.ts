import { CustomerSalesRepository } from "./customer-sales.repository.js";
import { AiService } from "../ai/ai.service.js";
import { CustomerRepository } from "./customer.repository.js";

export class CustomerSalesService {
  constructor(
    private readonly repository = new CustomerSalesRepository(),
    private readonly aiService = new AiService(),
    private readonly customerRepository = new CustomerRepository()
  ) {}

  async submitInteraction(workspaceId: string, employeeId: string, customerId: string, input: any) {
    // 1. Record interaction notes
    const interaction = await this.repository.createInteraction(workspaceId, employeeId, customerId, {
      interactionNotes: input.interactionNotes,
      loanInformation: input.loanInformation,
      financialInformation: input.financialInformation,
      conversationNotes: input.conversationNotes,
      followUpNotes: input.followUpNotes
    });

    // 2. Record property details if provided
    let propertyDetails = null;
    if (input.propertyDetails && (input.propertyDetails.projectName || input.propertyDetails.unitNumber)) {
      propertyDetails = await this.repository.createPropertyDetails(workspaceId, customerId, input.propertyDetails);
    }

    // 3. Formulate context and run AI Analysis
    const customer = await this.customerRepository.findById(workspaceId, customerId);
    
    const customerInfo = `Name: ${customer?.display_name || "Unknown"}, Phone: ${customer?.phone || "N/A"}, Email: ${customer?.email || "N/A"}, Source: ${customer?.source || "N/A"}`;
    const propertyInfo = propertyDetails 
      ? `Project: ${propertyDetails.project_name || "N/A"}, Builder: ${propertyDetails.builder || "N/A"}, Type: ${propertyDetails.property_type || "N/A"}, Location: ${propertyDetails.location || "N/A"}, Area: ${propertyDetails.area || "N/A"}, Unit: ${propertyDetails.unit_number || "N/A"}, Status: ${propertyDetails.construction_status || "N/A"}, Cost: ${propertyDetails.property_cost || "N/A"}, Booking: ${propertyDetails.booking_amount || "N/A"}, Loan: ${propertyDetails.loan_amount || "N/A"}, Downpayment: ${propertyDetails.down_payment || "N/A"}, Reg Date: ${propertyDetails.registration_date || "N/A"}`
      : "No property details recorded.";

    const notesContext = {
      customerInfo,
      propertyInfo,
      interactionNotes: input.interactionNotes,
      loanInfo: input.loanInformation,
      financialInfo: input.financialInformation,
      conversationNotes: input.conversationNotes,
      followUpNotes: input.followUpNotes
    };

    const aiAnalysisResult = await this.aiService.analyzeCustomerNotes(workspaceId, notesContext);

    // 4. Save AI Analysis
    const aiAnalysis = await this.repository.createAiAnalysis(workspaceId, customerId, interaction.id, aiAnalysisResult);

    // 5. Update Customer Buying Stage if returned and changed
    if (aiAnalysisResult.leadStage) {
      await this.customerRepository.update(workspaceId, customerId, {
        buyingStage: aiAnalysisResult.leadStage
      });
    }

    return {
      interaction,
      propertyDetails,
      aiAnalysis
    };
  }

  async getCustomerSalesHistory(workspaceId: string, customerId: string) {
    const [interactions, properties, analyses, calls, siteVisits] = await Promise.all([
      this.repository.getInteractions(workspaceId, customerId),
      this.repository.getPropertyDetails(workspaceId, customerId),
      this.repository.getAiAnalyses(workspaceId, customerId),
      this.repository.getCalls(workspaceId, customerId),
      this.repository.getSiteVisits(workspaceId, customerId)
    ]);

    // Attach AI analysis to corresponding interaction
    const enrichedInteractions = interactions.map((inter: any) => {
      const analysis = analyses.find((a: any) => a.interaction_id === inter.id) || null;
      return {
        ...inter,
        aiAnalysis: analysis
      };
    });

    return {
      interactions: enrichedInteractions,
      propertyDetails: properties[0] || null, // return the primary/latest property details
      allProperties: properties,
      aiAnalyses: analyses,
      calls,
      siteVisits
    };
  }

  async logCall(workspaceId: string, employeeId: string, customerId: string, input: any) {
    return this.repository.createCall(workspaceId, employeeId, customerId, input);
  }

  async logSiteVisit(workspaceId: string, employeeId: string, customerId: string, input: any) {
    return this.repository.createSiteVisit(workspaceId, employeeId, customerId, input);
  }

  async verifyCall(workspaceId: string, callId: string, status: string, verifierId: string) {
    return this.repository.updateCallVerification(workspaceId, callId, status, verifierId);
  }

  async verifySiteVisit(workspaceId: string, visitId: string, status: string, verifierId: string) {
    return this.repository.updateSiteVisitVerification(workspaceId, visitId, status, verifierId);
  }
}
