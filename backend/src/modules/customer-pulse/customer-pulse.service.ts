import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { AppError, BadRequestError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { customerPulseQuestions } from "./customer-pulse.questions.js";
import { CustomerPulseRepository, type CustomerPulseContextRecord } from "./customer-pulse.repository.js";
import type { CreateCustomerPulseSessionInput, SubmitCustomerPulseInput } from "./customer-pulse.validators.js";
import { CUSTOMER_PULSE_TOKEN_TTL_DAYS } from "./customer-pulse.validators.js";

const TOKEN_BYTES = 32;
const TOKEN_TTL_MS = CUSTOMER_PULSE_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

export class CustomerPulseService {
  constructor(private readonly repository = new CustomerPulseRepository()) {}

  async createSession(workspaceId: string, employeeId: string, input: CreateCustomerPulseSessionInput) {
    const [workspace, employee, customer, siteVisit] = await Promise.all([
      this.repository.findWorkspace(workspaceId),
      this.repository.findEmployee(workspaceId, employeeId),
      this.repository.findCustomer(workspaceId, input.customerId),
      this.repository.findSiteVisit(workspaceId, input.customerId, input.siteVisitId)
    ]);

    if (!workspace || workspace.status !== "active") {
      throw new ForbiddenError("Invalid or inactive workspace.");
    }
    if (!employee || employee.status !== "active") {
      throw new ForbiddenError("Only active employees can generate Customer Pulse sessions.");
    }
    if (!customer) {
      throw new NotFoundError("Customer");
    }
    if (!siteVisit) {
      throw new NotFoundError("Site visit");
    }

    let existingSession = await this.repository.findActiveSessionForVisit(workspaceId, input.siteVisitId);
    if (existingSession && this.isExpired(existingSession.qr_generated_at)) {
      await this.repository.expireSession(existingSession.id);
      existingSession = null;
    }

    const session = existingSession ?? await this.repository.createSession({
      workspaceId,
      employeeId,
      customerId: input.customerId,
      siteVisitId: input.siteVisitId,
      secureToken: this.generateToken()
    });

    return {
      qrUrl: this.buildPublicUrl(session.secure_token),
      token: session.secure_token,
      session
    };
  }

  async getPublicForm(token: string) {
    const session = await this.validatePublicSession(token, { allowSubmitted: true });

    return {
      status: session.status,
      submitted: session.status === "submitted",
      workspaceName: session.workspaces?.name ?? "Viyaan AI",
      customerName: session.customers?.display_name ?? "Customer",
      siteVisit: {
        visitTime: session.customer_site_visits?.visit_time ?? null,
        propertyProjectName: session.customer_site_visits?.property_project_name ?? null
      },
      questions: customerPulseQuestions
    };
  }

  async submit(token: string, input: SubmitCustomerPulseInput) {
    const session = await this.validatePublicSession(token);
    this.validateAnswers(input);

    const answers = await this.repository.submitAnswers(session.id, input.answers);
    const submittedSession = await this.repository.markSubmitted(session.id);

    // AI foundation summary generation & database log
    const summaryData = this.generateCustomerIntelligence(input.answers);
    await this.repository.upsertSummary({
      sessionId: session.id,
      workspaceId: session.workspace_id,
      customerId: session.customer_id,
      siteVisitId: session.site_visit_id,
      summaryData
    });

    return {
      session: {
        status: submittedSession.status,
        submittedAt: submittedSession.submitted_at
      },
      answersStored: answers.length
    };
  }

  private generateCustomerIntelligence(answers: SubmitCustomerPulseInput["answers"]): Record<string, any> {
    const answerMap = new Map(answers.map((a) => [a.questionKey, a.answer]));

    const visitRatingRaw = String(answerMap.get("visit_rating") ?? "😊 Excellent");
    // Map rating choice to a numeric score
    let satisfaction = 5;
    if (visitRatingRaw.includes("Excellent")) satisfaction = 5;
    else if (visitRatingRaw.includes("Very Good")) satisfaction = 4;
    else if (visitRatingRaw.includes("Good")) satisfaction = 3;
    else if (visitRatingRaw.includes("Average")) satisfaction = 2;
    else if (visitRatingRaw.includes("Needs Improvement")) satisfaction = 1;

    const statement = String(answerMap.get("customer_statement") ?? "I'm still exploring.");
    const decisionFactors = (answerMap.get("decision_factors") as string[]) ?? [];
    const timeline = String(answerMap.get("decision_timeline") ?? "Later");
    const contactMethod = String(answerMap.get("contact_method") ?? "I'll contact you");
    const explanationFeedback = String(answerMap.get("explanation_feedback") ?? "");
    const additionalFeedback = String(answerMap.get("additional_feedback") ?? "");

    // Map interest level
    let interestLevel = "Medium";
    if (statement === "I can imagine living here.") interestLevel = "Very High";
    else if (statement === "I need to discuss with my family.") interestLevel = "High";
    else if (statement === "I want to compare more options." || statement === "I need more information.") interestLevel = "Medium";
    else if (statement === "I'm still exploring.") interestLevel = "Low";

    // Map buying stage
    let buyingStage = "Exploring";
    if (statement === "I can imagine living here.") buyingStage = "Decided";
    else if (statement === "I want to compare more options.") buyingStage = "Comparing";
    else if (statement === "I need to discuss with my family.") buyingStage = "Evaluating";
    else if (statement === "I need more information.") buyingStage = "Researching";
    else if (statement === "I'm still exploring.") buyingStage = "Exploring";

    // Priority
    let priority: "High" | "Medium" | "Low" = "Medium";
    if (contactMethod === "I'll contact you" || statement === "I'm still exploring.") {
      priority = "Low";
    } else if (
      (timeline === "Immediately" || timeline === "Within One Month") &&
      (statement === "I can imagine living here." || statement === "I need to discuss with my family.")
    ) {
      priority = "High";
    }

    // Recommended Action
    let recommendedAction = "Follow up via WhatsApp within 48 hours with project details.";
    if (priority === "High") {
      recommendedAction = "Call within 24 hours to propose matching hot units and offer site revisit support.";
    } else if (priority === "Low") {
      recommendedAction = "Add to nurturing campaign / no immediate sales manager action needed.";
    }

    // Confidence indicator
    let confidence = 0.95;
    if (satisfaction <= 2 && statement === "I can imagine living here.") {
      confidence = 0.75; // contradiction: poor visit but can imagine living here
    } else if (timeline === "Immediately" && statement === "I'm still exploring.") {
      confidence = 0.80; // contradiction: buy immediately but still exploring
    }

    // Key Observations
    const keyObservations: string[] = [];
    keyObservations.push(`Customer rated the visit experience as "${visitRatingRaw}".`);
    keyObservations.push(`Current mindset: "${statement}"`);
    keyObservations.push(`Preferred contact method: ${contactMethod}.`);
    
    if (decisionFactors.length > 0) {
      keyObservations.push(`Key decision factors: ${decisionFactors.join(", ")}.`);
    }
    if (explanationFeedback.trim()) {
      keyObservations.push(`Explanation feedback: "${explanationFeedback.trim()}"`);
    }
    if (additionalFeedback.trim()) {
      keyObservations.push(`Additional feedback: "${additionalFeedback.trim()}"`);
    }

    return {
      overall_satisfaction: satisfaction,
      visit_rating: visitRatingRaw,
      interest_level: interestLevel,
      buying_stage: buyingStage,
      purchase_timeline: timeline,
      primary_concern: decisionFactors.length > 0 ? decisionFactors[0] : "None",
      decision_factors: decisionFactors,
      contact_preference: contactMethod,
      follow_up_priority: priority,
      recommended_action: recommendedAction,
      confidence: confidence,
      key_observations: keyObservations
    };
  }

  async getLatestSubmission(workspaceId: string, customerId: string) {
    const customer = await this.repository.findCustomer(workspaceId, customerId);
    if (!customer) {
      throw new NotFoundError("Customer");
    }
    return this.repository.getLatestSubmission(workspaceId, customerId);
  }

  private async validatePublicSession(token: string, options: { allowSubmitted?: boolean } = {}): Promise<CustomerPulseContextRecord> {
    const session = await this.repository.findSessionByToken(token);
    if (!session) {
      throw new NotFoundError("Customer Pulse session");
    }
    if (!session.workspaces || session.workspaces.status !== "active" || session.workspaces.deleted_at) {
      throw new ForbiddenError("Invalid or inactive workspace.");
    }
    if (!session.customers || session.customers.deleted_at) {
      throw new NotFoundError("Customer");
    }
    if (!session.employees || session.employees.status !== "active" || session.employees.deleted_at) {
      throw new ForbiddenError("The assigned employee is inactive.");
    }
    if (!session.customer_site_visits) {
      throw new NotFoundError("Site visit");
    }

    if (this.isExpired(session.qr_generated_at)) {
      throw new AppError(410, "CUSTOMER_PULSE_EXPIRED", "This Customer Pulse link has expired.");
    }
    if (session.status === "submitted" && !options.allowSubmitted) {
      throw new AppError(409, "CUSTOMER_PULSE_ALREADY_SUBMITTED", "This Customer Pulse form has already been submitted.");
    }
    if (session.status !== "active" && !(options.allowSubmitted && session.status === "submitted")) {
      throw new AppError(410, "CUSTOMER_PULSE_INACTIVE", "This Customer Pulse link is no longer active.");
    }

    return session;
  }

  private validateAnswers(input: SubmitCustomerPulseInput): void {
    const questionMap = new Map(customerPulseQuestions.map((question) => [question.key, question]));
    const seen = new Set<string>();

    for (const answer of input.answers) {
      if (seen.has(answer.questionKey)) {
        throw new BadRequestError(`Duplicate answer for question: ${answer.questionKey}`);
      }
      seen.add(answer.questionKey);

      const question = questionMap.get(answer.questionKey);
      if (!question) {
        throw new BadRequestError(`Unknown Customer Pulse question: ${answer.questionKey}`);
      }
      if (question.type !== answer.questionType) {
        throw new BadRequestError(`Invalid answer type for question: ${answer.questionKey}`);
      }
      if (question.type === "rating") {
        const value = Number(answer.answer);
        if (!Number.isInteger(value) || value < (question.min ?? 1) || value > (question.max ?? 5)) {
          throw new BadRequestError(`Rating is out of range for question: ${answer.questionKey}`);
        }
      }
      if (question.type === "single_choice" && (!question.options || !question.options.includes(String(answer.answer)))) {
        throw new BadRequestError(`Invalid option for question: ${answer.questionKey}`);
      }
      if (question.type === "multi_choice") {
        if (!Array.isArray(answer.answer)) {
          throw new BadRequestError(`Answer for multi_choice question ${answer.questionKey} must be an array.`);
        }
        for (const item of answer.answer) {
          if (typeof item !== "string" || !question.options || !question.options.includes(item)) {
            throw new BadRequestError(`Invalid option for question: ${answer.questionKey}`);
          }
        }
      }
      if (question.type === "boolean" && typeof answer.answer !== "boolean") {
        throw new BadRequestError(`Answer for boolean question ${answer.questionKey} must be a boolean.`);
      }
    }

    for (const question of customerPulseQuestions) {
      if (question.required && !seen.has(question.key)) {
        throw new BadRequestError(`Missing required answer: ${question.key}`);
      }
    }
  }

  private generateToken(): string {
    return crypto.randomBytes(TOKEN_BYTES).toString("base64url");
  }

  private isExpired(qrGeneratedAt: string): boolean {
    const generatedAtTime = new Date(qrGeneratedAt).getTime();
    return !Number.isFinite(generatedAtTime) || Date.now() - generatedAtTime > TOKEN_TTL_MS;
  }

  private buildPublicUrl(token: string): string {
    const origin = env.FRONTEND_ORIGIN.split(",").map((item) => item.trim()).find(Boolean) ?? "http://localhost:3000";
    return `${origin.replace(/\/$/, "")}/customer-pulse/${token}`;
  }
}
