import { describe, expect, it } from "vitest";
import { onboardingStep } from "./onboarding.js";

describe("onboardingStep", () => {
  it("starts on choose access", () => {
    expect(onboardingStep({ account: null, choice: null }).id).toBe("choose");
  });

  it("shows waiting for verification for a pending referral account", () => {
    const step = onboardingStep({
      account: { accessPath: "REFERRAL", referralStatus: "PENDING", paid: false },
      choice: null,
    });
    expect(step.title).toBe("Waiting for verification");
    expect(step.index).toBe(2);
  });

  it("keeps an unpaid own-broker account on payment", () => {
    expect(
      onboardingStep({
        account: { accessPath: "PAID", referralStatus: "NOT_SUBMITTED", paid: false },
        choice: "PAID",
      }).id,
    ).toBe("payment");
  });

  it("moves a verified account to install", () => {
    expect(
      onboardingStep({
        account: { accessPath: "REFERRAL", referralStatus: "VERIFIED", paid: false },
        choice: null,
      }).id,
    ).toBe("install");
  });
});
