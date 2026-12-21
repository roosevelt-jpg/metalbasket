import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.fn();
const createTransport = vi.fn((options: Record<string, unknown>) => {
  void options;
  return { sendMail };
});

vi.mock("nodemailer", () => ({
  default: {
    createTransport: (options: Record<string, unknown>) => createTransport(options),
  },
}));

const ENV_KEYS = [
  "EMAIL_TRANSPORT",
  "EMAIL_FROM",
  "RESEND_API_KEY",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
] as const;

const saved: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
  sendMail.mockReset();
  createTransport.mockClear();
  sendMail.mockResolvedValue({ messageId: "test" });
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = saved[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("emailTransport", () => {
  it("uses the console when no provider is configured", async () => {
    const { emailTransport } = await import("./mail");
    expect(emailTransport()).toBe("console");
  });

  it("uses smtp when EMAIL_TRANSPORT is smtp, even if Resend is a dummy key", async () => {
    process.env.EMAIL_TRANSPORT = "smtp";
    process.env.RESEND_API_KEY = "re_dummy_not_a_real_key";
    const { emailTransport } = await import("./mail");
    expect(emailTransport()).toBe("smtp");
  });

  it("keeps an explicit console transport", async () => {
    process.env.EMAIL_TRANSPORT = "console";
    process.env.RESEND_API_KEY = "re_live_looking_key";
    const { emailTransport } = await import("./mail");
    expect(emailTransport()).toBe("console");
  });
});

describe("mailFrom", () => {
  it("uses the Gmail address when EMAIL_FROM is still the example placeholder", async () => {
    process.env.EMAIL_TRANSPORT = "smtp";
    process.env.EMAIL_FROM = "MetalBasket <noreply@example.com>";
    process.env.SMTP_USER = "desk@gmail.com";
    const { mailFrom } = await import("./mail");
    expect(mailFrom()).toBe("MetalBasket <desk@gmail.com>");
  });
});

describe("sendSignInEmail", () => {
  it("prints the link only for the console transport", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const { sendSignInEmail } = await import("./mail");
    await sendSignInEmail({
      identifier: "user@example.com",
      url: "https://metalbasket.example/api/auth/callback/email?token=abc",
    });
    expect(info).toHaveBeenCalledWith(
      "[metalbasket] sign-in link for user@example.com: https://metalbasket.example/api/auth/callback/email?token=abc",
    );
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("sends Gmail SMTP without logging the sign-in link", async () => {
    process.env.EMAIL_TRANSPORT = "smtp";
    process.env.SMTP_USER = "desk@gmail.com";
    process.env.SMTP_PASS = "abcd efgh ijkl mnop";
    process.env.EMAIL_FROM = "MetalBasket <noreply@example.com>";
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const { sendSignInEmail } = await import("./mail");
    const url = "https://metalbasket.example/api/auth/callback/email?token=secret-token";
    await sendSignInEmail({ identifier: "user@example.com", url });

    expect(createTransport).toHaveBeenCalledWith({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: "desk@gmail.com", pass: "abcdefghijklmnop" },
    });
    expect(sendMail).toHaveBeenCalledWith({
      from: "MetalBasket <desk@gmail.com>",
      to: "user@example.com",
      subject: "Your MetalBasket sign-in link",
      text: expect.stringContaining(url),
    });
    expect(info).toHaveBeenCalledWith("[metalbasket] sign-in email sent");
    expect(info.mock.calls.flat().join("\n")).not.toContain("secret-token");
  });

  it("fails closed when SMTP credentials are missing", async () => {
    process.env.EMAIL_TRANSPORT = "smtp";
    const { sendSignInEmail } = await import("./mail");
    await expect(
      sendSignInEmail({ identifier: "user@example.com", url: "https://example.com/link" }),
    ).rejects.toThrow("SMTP_USER and SMTP_PASS are required");
    expect(createTransport).not.toHaveBeenCalled();
  });
});
