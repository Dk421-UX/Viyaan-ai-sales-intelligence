import { Router } from "express";
import { asyncHandler } from "../../middleware/async-handler.js";
import { validate } from "../../middleware/validate.js";
import { AuthController } from "./auth.controller.js";
import { refreshSessionSchema, signInSchema } from "./auth.validators.js";

export const authRouter = Router();
const controller = new AuthController();

authRouter.post("/sign-in", validate({ body: signInSchema }), asyncHandler(controller.signIn));
authRouter.post("/sign-up", asyncHandler(controller.signUp));
authRouter.post("/refresh", validate({ body: refreshSessionSchema }), asyncHandler(controller.refresh));
