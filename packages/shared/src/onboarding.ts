export type AccessChoice = "REFERRAL" | "PAID";

export type ReferralState = "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED" | "REVOKED";

export type AccountSnapshot = {
  accessPath: AccessChoice;
  referralStatus: ReferralState;
  paid: boolean;
};

export type OnboardingStepId =
  | "choose"
  | "open"
  | "compatibility"
  | "submit"
  | "verification"
  | "payment"
  | "install"
  | "pair";

const FREE_LABELS = [
  "Open PU Prime account",
  "Submit MT5 account",
  "Verification",
  "Install EA",
  "Pair terminal",
];

const PAID_LABELS = [
  "Compatibility check",
  "Submit MT5 account",
  "Payment",
  "Install EA",
  "Pair terminal",
];

export type OnboardingStep = {
  id: OnboardingStepId;
  title: string;
  index: number;
  labels: string[];
};

export function onboardingStep(input: {
  account: AccountSnapshot | null;
  choice: AccessChoice | null;
}): OnboardingStep {
  const account = input.account;
  if (!account) {
    if (input.choice === "REFERRAL") {
      return { id: "open", title: "Open PU Prime account", index: 0, labels: FREE_LABELS };
    }
    if (input.choice === "PAID") {
      return { id: "compatibility", title: "Compatibility check", index: 0, labels: PAID_LABELS };
    }
    return { id: "choose", title: "Choose access", index: 0, labels: FREE_LABELS };
  }

  if (account.accessPath === "REFERRAL") {
    if (account.referralStatus === "PENDING") {
      return { id: "verification", title: "Waiting for verification", index: 2, labels: FREE_LABELS };
    }
    if (account.referralStatus === "REJECTED" || account.referralStatus === "REVOKED") {
      return { id: "verification", title: "Update details", index: 2, labels: FREE_LABELS };
    }
    if (account.referralStatus === "VERIFIED") {
      return { id: "install", title: "Install EA", index: 3, labels: FREE_LABELS };
    }
    return { id: "submit", title: "Submit MT5 account", index: 1, labels: FREE_LABELS };
  }

  if (!account.paid && account.referralStatus !== "VERIFIED") {
    return { id: "payment", title: "Payment", index: 2, labels: PAID_LABELS };
  }
  return { id: "install", title: "Install EA", index: 3, labels: PAID_LABELS };
}
