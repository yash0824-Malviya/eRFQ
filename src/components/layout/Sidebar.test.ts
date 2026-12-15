import { describe, expect, it } from "vitest";

import { isChildNavActive } from "./sidebarNavState";
import { isItemActive } from "./Sidebar";

describe("ECR sidebar queue active state", () => {
  it("keeps the Engineering Manager queue active for normalized pending aliases", () => {
    expect(isChildNavActive(
      "/ecr",
      "?filter=pending-approval",
      "/ecr?filter=engineering",
      "Engineering Review",
    )).toBe(true);
  });

  it("keeps My ECRs and role-specific procurement queues active for their aliases", () => {
    expect(isChildNavActive("/ecr", "?filter=mine", "/ecr", "My ECRs"))
      .toBe(true);
    expect(isChildNavActive(
      "/ecr",
      "?filter=procurement",
      "/ecr?filter=procurement-review",
      "Procurement Review",
    )).toBe(true);
    expect(isChildNavActive(
      "/ecr",
      "?filter=procurement-review",
      "/ecr?filter=procurement-review",
      "Procurement Review",
    )).toBe(true);
    expect(isChildNavActive(
      "/ecr",
      "?filter=create-rfq",
      "/ecr?filter=rfq-pending",
      "RFQ Pending",
    )).toBe(true);
    expect(isChildNavActive(
      "/ecr",
      "?filter=rfq-pending",
      "/ecr?filter=rfq-pending",
      "RFQ Pending",
    )).toBe(true);
  });

  it("does not activate unrelated ECR children", () => {
    expect(isChildNavActive(
      "/ecr",
      "?filter=validation",
      "/ecr?filter=quality",
      "Quality Review",
    )).toBe(false);
    expect(isChildNavActive(
      "/ecr",
      "?filter=approved",
      "/ecr",
      "All ECRs",
    )).toBe(false);
  });
});

describe("Sidebar isItemActive route separation", () => {
  it("highlights Supplier Onboarding when on /suppliers/onboarding and keeps Suppliers inactive", () => {
    expect(isItemActive("/suppliers/onboarding", "/suppliers/onboarding")).toBe(true);
    expect(isItemActive("/suppliers/onboarding", "/suppliers")).toBe(false);
    expect(isItemActive("/suppliers/onboarding/new", "/suppliers/onboarding")).toBe(true);
    expect(isItemActive("/suppliers/onboarding/new", "/suppliers")).toBe(false);
    expect(isItemActive("/suppliers/onboarding/ONB-001", "/suppliers/onboarding")).toBe(true);
    expect(isItemActive("/suppliers/onboarding/ONB-001", "/suppliers")).toBe(false);
  });

  it("highlights Suppliers when on /suppliers and keeps Supplier Onboarding inactive", () => {
    expect(isItemActive("/suppliers", "/suppliers")).toBe(true);
    expect(isItemActive("/suppliers", "/suppliers/onboarding")).toBe(false);
    expect(isItemActive("/suppliers/SUPP-001", "/suppliers")).toBe(true);
    expect(isItemActive("/suppliers/SUPP-001", "/suppliers/onboarding")).toBe(false);
    expect(isItemActive("/suppliers/new", "/suppliers")).toBe(true);
    expect(isItemActive("/suppliers/new", "/suppliers/onboarding")).toBe(false);
  });

  it("highlights Business Cases child on repository list and detail pages", () => {
    // Repository list page
    expect(isChildNavActive("/intake/business-cases", "", "/intake/business-cases", "Business Cases")).toBe(true);
    // Detail page
    expect(isChildNavActive("/intake/business-cases/BC-2026-0001", "", "/intake/business-cases", "Business Cases")).toBe(true);
    // Edit page
    expect(isChildNavActive("/intake/business-cases/BC-2026-0001/edit", "", "/intake/business-cases", "Business Cases")).toBe(true);
    // New business case page
    expect(isChildNavActive("/intake/business-cases/new", "", "/intake/business-cases", "Business Cases")).toBe(true);

    // Business Cases is also active when redirecting from legacy Business Needs
    expect(isChildNavActive("/intake/business-needs", "", "/intake/business-cases", "Business Cases")).toBe(true);
    expect(isChildNavActive("/intake/business-needs/BN-001", "", "/intake/business-cases", "Business Cases")).toBe(true);
  });

  it("highlights Contracts and Contract Requests active states on list and sub-pages", () => {
    // Parent item active check
    expect(isItemActive("/contracts", "/contracts")).toBe(true);
    expect(isItemActive("/contracts/CNT-001", "/contracts")).toBe(true);
    expect(isItemActive("/contracts/new", "/contracts")).toBe(true);
    expect(isItemActive("/contracts/settings", "/contracts")).toBe(true);

    // Child item active check (supports "All Contracts" or "Contracts" label)
    expect(isChildNavActive("/contracts", "", "/contracts", "All Contracts")).toBe(true);
    expect(isChildNavActive("/contracts/CNT-001", "", "/contracts", "All Contracts")).toBe(true);
    expect(isChildNavActive("/contracts/new", "", "/contracts", "All Contracts")).toBe(true);
    expect(isChildNavActive("/contracts/settings", "", "/contracts", "All Contracts")).toBe(true);
    expect(isChildNavActive("/contracts", "", "/contracts", "Contracts")).toBe(true);

    // Contract Requests
    expect(isChildNavActive("/contract-requests", "", "/contract-requests", "Contract Requests")).toBe(true);
    expect(isChildNavActive("/contract-requests/REQ-001", "", "/contract-requests", "Contract Requests")).toBe(true);
    expect(isChildNavActive("/contract-requests/new", "", "/contract-requests", "Contract Requests")).toBe(true);

    // Cross-isolation check
    expect(isChildNavActive("/contract-requests", "", "/contracts", "All Contracts")).toBe(false);
    expect(isChildNavActive("/contracts", "", "/contract-requests", "Contract Requests")).toBe(false);
  });

  it("highlights Dashboard when on /crm or /dashboard and keeps sub-routes inactive", () => {
    expect(isItemActive("/crm", "/dashboard")).toBe(true);
    expect(isItemActive("/dashboard", "/dashboard")).toBe(true);
    expect(isItemActive("/crm", "/crm")).toBe(true);
    expect(isItemActive("/dashboard", "/crm")).toBe(true);
    expect(isItemActive("/crm/leads", "/dashboard")).toBe(false);
    expect(isItemActive("/crm/leads", "/crm/leads")).toBe(true);
  });
});
