import type { Request, Response } from "express";
import { CustomerSalesService } from "./customer-sales.service.js";
import { sendSuccess, sendFailure } from "../../utils/api-response.js";
import { UnauthorizedError } from "../../utils/errors.js";
import { z } from "zod";

const submitInteractionSchema = z.object({
  interactionNotes: z.string().trim().min(1, "Interaction notes are required"),
  loanInformation: z.string().trim().optional(),
  financialInformation: z.string().trim().optional(),
  conversationNotes: z.string().trim().optional(),
  followUpNotes: z.string().trim().optional(),
  propertyDetails: z.object({
    projectName: z.string().trim().optional(),
    builder: z.string().trim().optional(),
    propertyType: z.string().trim().optional(),
    location: z.string().trim().optional(),
    area: z.string().trim().optional(),
    unitNumber: z.string().trim().optional(),
    constructionStatus: z.string().trim().optional(),
    propertyCost: z.coerce.number().nonnegative().optional().nullable(),
    bookingAmount: z.coerce.number().nonnegative().optional().nullable(),
    loanAmount: z.coerce.number().nonnegative().optional().nullable(),
    downPayment: z.coerce.number().nonnegative().optional().nullable(),
    registrationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format").optional().nullable().or(z.literal(""))
  }).optional()
});

const logCallSchema = z.object({
  phone: z.string().trim().min(1, "Phone number is required"),
  startTime: z.string().trim().min(1, "Start time is required"),
  endTime: z.string().trim().min(1, "End time is required"),
  durationSeconds: z.coerce.number().nonnegative(),
  purpose: z.string().trim().optional().nullable(),
  outcome: z.string().trim().optional().nullable(),
  followUpRequired: z.boolean().optional().default(false)
});

const logSiteVisitSchema = z.object({
  propertyProjectName: z.string().trim().optional().nullable(),
  visitTime: z.string().trim().min(1, "Visit time is required"),
  visitDurationMinutes: z.coerce.number().nonnegative().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  gpsLatitude: z.coerce.number().optional().nullable(),
  gpsLongitude: z.coerce.number().optional().nullable(),
  geoAccuracyMeters: z.coerce.number().optional().nullable(),
  photoProofUrl: z.string().trim().optional().nullable(),
  customerSignatureUrl: z.string().trim().optional().nullable()
});

const verificationSchema = z.object({
  status: z.enum(["pending", "verified", "rejected", "flagged"])
});

export class CustomerSalesController {
  constructor(private readonly service = new CustomerSalesService()) {}

  private getContext(req: Request) {
    const workspaceId = req.auth?.workspace?.workspaceId;
    const employeeId = req.auth?.workspace?.employeeId;
    const role = req.auth?.workspace?.role;
    if (!workspaceId || !employeeId) throw new UnauthorizedError();
    return { workspaceId, employeeId, role };
  }

  submitInteraction = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId } = this.getContext(req);
    const { customerId } = req.params;

    if (!customerId) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Customer ID is required");
      return;
    }

    const parsed = submitInteractionSchema.safeParse(req.body);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid interaction fields", parsed.error.format());
      return;
    }

    try {
      const result = await this.service.submitInteraction(workspaceId, employeeId, customerId, parsed.data);
      sendSuccess(res, result, 201);
    } catch (err: any) {
      sendFailure(res, 500, "DATABASE_ERROR", err.message || "Failed to record customer interaction");
    }
  };

  getCustomerSalesHistory = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId } = this.getContext(req);
    const { customerId } = req.params;

    if (!customerId) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Customer ID is required");
      return;
    }

    try {
      const history = await this.service.getCustomerSalesHistory(workspaceId, customerId);
      sendSuccess(res, history, 200);
    } catch (err: any) {
      sendFailure(res, 500, "DATABASE_ERROR", err.message || "Failed to retrieve sales history");
    }
  };

  logCall = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId } = this.getContext(req);
    const { customerId } = req.params;

    const parsed = logCallSchema.safeParse(req.body);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid call tracking fields", parsed.error.format());
      return;
    }

    try {
      const result = await this.service.logCall(workspaceId, employeeId, customerId!, parsed.data);
      sendSuccess(res, result, 201);
    } catch (err: any) {
      sendFailure(res, 500, "DATABASE_ERROR", err.message || "Failed to log call tracking activity");
    }
  };

  logSiteVisit = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId } = this.getContext(req);
    const { customerId } = req.params;

    const parsed = logSiteVisitSchema.safeParse(req.body);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid site visit tracking fields", parsed.error.format());
      return;
    }

    try {
      const result = await this.service.logSiteVisit(workspaceId, employeeId, customerId!, parsed.data);
      sendSuccess(res, result, 201);
    } catch (err: any) {
      sendFailure(res, 500, "DATABASE_ERROR", err.message || "Failed to log site visit activity");
    }
  };

  verifyCall = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getContext(req);
    const { callId } = req.params;

    if (role !== "admin" && role !== "owner" && role !== "manager") {
      sendFailure(res, 403, "FORBIDDEN", "Only Administrators and Managers are authorized to verify activities.");
      return;
    }

    const parsed = verificationSchema.safeParse(req.body);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid verification parameters", parsed.error.format());
      return;
    }

    try {
      const result = await this.service.verifyCall(workspaceId, callId!, parsed.data.status, employeeId);
      sendSuccess(res, result, 200);
    } catch (err: any) {
      sendFailure(res, 500, "DATABASE_ERROR", err.message || "Failed to verify call activity");
    }
  };

  verifySiteVisit = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId, role } = this.getContext(req);
    const { visitId } = req.params;

    if (role !== "admin" && role !== "owner" && role !== "manager") {
      sendFailure(res, 403, "FORBIDDEN", "Only Administrators and Managers are authorized to verify activities.");
      return;
    }

    const parsed = verificationSchema.safeParse(req.body);
    if (!parsed.success) {
      sendFailure(res, 400, "VALIDATION_ERROR", "Invalid verification parameters", parsed.error.format());
      return;
    }

    try {
      const result = await this.service.verifySiteVisit(workspaceId, visitId!, parsed.data.status, employeeId);
      sendSuccess(res, result, 200);
    } catch (err: any) {
      sendFailure(res, 500, "DATABASE_ERROR", err.message || "Failed to verify site visit activity");
    }
  };
}
