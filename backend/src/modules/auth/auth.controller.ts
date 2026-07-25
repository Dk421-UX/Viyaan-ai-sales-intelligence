import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/api-response.js";
import { AuthService } from "./auth.service.js";

export class AuthController {
  constructor(private readonly authService = new AuthService()) {}

  signIn = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.signIn(req.body);
    sendSuccess(res, result);
  };

  signUp = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.signUp(req.body);
    sendSuccess(res, result, 201);
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.refresh(req.body);
    sendSuccess(res, result);
  };
}

