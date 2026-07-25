import { supabaseAnon, supabaseAdmin } from "../../config/supabase.js";
import { UnauthorizedError, AppError } from "../../utils/errors.js";
import type { RefreshSessionInput, SignInInput } from "./auth.validators.js";

export class AuthService {
  async signIn(input: SignInInput) {
    const { data, error } = await supabaseAnon.auth.signInWithPassword(input);
    if (error || !data.session) throw new UnauthorizedError("Invalid email or password");
    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
      user: {
        id: data.user.id,
        email: data.user.email
      }
    };
  }

  async signUp(input: any) {
    const { data, error } = await supabaseAnon.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          full_name: input.fullName
        }
      }
    });
    if (error || !data.user) {
      throw new AppError(400, "SIGNUP_FAILED", error?.message || "Registration failed");
    }

    const userId = data.user.id;

    // Initialize Workspace database entries using admin client
    const { data: workspace, error: wsError } = await supabaseAdmin
      .from("workspaces")
      .insert({
        name: "Nova Lifespace Workspace",
        slug: `nova-lifespace-${userId.slice(0, 8)}`,
        status: "active"
      })
      .select("*")
      .single();

    if (wsError || !workspace) {
      throw new AppError(500, "WORKSPACE_INIT_FAILED", wsError?.message || "Failed to initialize workspace");
    }

    const { data: employee, error: empError } = await supabaseAdmin
      .from("employees")
      .insert({
        workspace_id: workspace.id,
        user_id: userId,
        full_name: input.fullName || "Corporate Representative",
        email: input.email,
        status: "active"
      })
      .select("*")
      .single();

    if (empError || !employee) {
      throw new AppError(500, "EMPLOYEE_INIT_FAILED", empError?.message || "Failed to initialize employee profile");
    }

    const { error: roleError } = await supabaseAdmin
      .from("employee_workspace_roles")
      .insert({
        workspace_id: workspace.id,
        employee_id: employee.id,
        user_id: userId,
        role_code: "owner",
        permissions: ["*"]
      });

    if (roleError) {
      throw new AppError(500, "ROLE_INIT_FAILED", roleError.message || "Failed to initialize workspace role");
    }

    return {
      user: {
        id: data.user.id,
        email: data.user.email
      }
    };
  }

  async refresh(input: RefreshSessionInput) {
    const { data, error } = await supabaseAnon.auth.refreshSession({ refresh_token: input.refreshToken });
    if (error || !data.session || !data.user) throw new UnauthorizedError("Invalid refresh token");
    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
      user: {
        id: data.user.id,
        email: data.user.email
      }
    };
  }
}

