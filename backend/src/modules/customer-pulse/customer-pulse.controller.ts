import type { Request, Response } from "express";
import { UnauthorizedError } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/api-response.js";
import { CustomerPulseService } from "./customer-pulse.service.js";
import type { CreateCustomerPulseSessionInput, SubmitCustomerPulseInput } from "./customer-pulse.validators.js";

export class CustomerPulseController {
  constructor(private readonly service = new CustomerPulseService()) {}

  private getContext(req: Request) {
    const workspaceId = req.auth?.workspace?.workspaceId;
    const employeeId = req.auth?.workspace?.employeeId;
    if (!workspaceId || !employeeId) throw new UnauthorizedError();
    return { workspaceId, employeeId };
  }

  createSession = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId, employeeId } = this.getContext(req);
    const result = await this.service.createSession(workspaceId, employeeId, req.body as CreateCustomerPulseSessionInput);
    req.log.info({ sessionId: result.session.id, customerId: result.session.customer_id }, "Customer Pulse QR session generated");
    sendSuccess(res, result, 201);
  };

  getPublicForm = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getPublicForm(req.params.token!);
    sendSuccess(res, result, 200);
  };

  submit = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.submit(req.params.token!, req.body as SubmitCustomerPulseInput);
    req.log.info({ tokenSuffix: req.params.token!.slice(-6), answersStored: result.answersStored }, "Customer Pulse submitted");
    sendSuccess(res, result, 201);
  };

  getLatestSubmission = async (req: Request, res: Response): Promise<void> => {
    const { workspaceId } = this.getContext(req);
    const result = await this.service.getLatestSubmission(workspaceId, req.params.customerId!);
    sendSuccess(res, result, 200);
  };
}
