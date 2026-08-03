import { describe, expect, it } from "vitest";
import { resolveRoleFromDesignation } from "./modules/employees/employee.service.js";

describe("Designation-Based Role Resolution", () => {
  it("maps Sales Manager to employee", () => {
    expect(resolveRoleFromDesignation("Sales Manager")).toBe("employee");
    expect(resolveRoleFromDesignation("sales manager")).toBe("employee");
    expect(resolveRoleFromDesignation("  Sales Manager  ")).toBe("employee");
  });

  it("maps AGM and Assistant General Manager to manager", () => {
    expect(resolveRoleFromDesignation("AGM")).toBe("manager");
    expect(resolveRoleFromDesignation("agm")).toBe("manager");
    expect(resolveRoleFromDesignation("Assistant General Manager")).toBe("manager");
    expect(resolveRoleFromDesignation("assistant general manager")).toBe("manager");
  });

  it("maps Admin and Director to admin", () => {
    expect(resolveRoleFromDesignation("Admin")).toBe("admin");
    expect(resolveRoleFromDesignation("Director")).toBe("admin");
    expect(resolveRoleFromDesignation("director")).toBe("admin");
  });

  it("maps Super Admin to owner", () => {
    expect(resolveRoleFromDesignation("Super Admin")).toBe("owner");
    expect(resolveRoleFromDesignation("super admin")).toBe("owner");
  });

  it("maps unknown or everything else to employee", () => {
    expect(resolveRoleFromDesignation("Unknown Position")).toBe("employee");
    expect(resolveRoleFromDesignation("Sales Executive")).toBe("employee");
    expect(resolveRoleFromDesignation("")).toBe("employee");
  });
});
