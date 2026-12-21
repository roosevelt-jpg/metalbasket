import nodemailer from "nodemailer";

export type MailTransport = "console" | "smtp" | "resend";

const SIGN_IN_SUBJECT = "Your MetalBasket sign-in link";

export function emailTransport(env: NodeJS.ProcessEnv = process.env): MailTransport {
  const mode = (env.EMAIL_TRANSPORT ?? "").trim().toLowerCase();
  if (mode === "console" || mode === "smtp" || mode === "resend") return mode;
  const apiKey = env.RESEND_API_KEY ?? "";
  if (apiKey.length > 0 && !apiKey.includes("dummy")) return "resend";
  return "console";
}

export function signInMailIsConsole(env: NodeJS.ProcessEnv = process.env): boolean {
  return emailTransport(env) === "console";
}

export function mailFrom(env: NodeJS.ProcessEnv = process.env): string {
  const configured = (env.EMAIL_FROM ?? "").trim();
  const smtpUser = (env.SMTP_USER ?? "").trim();
  const placeholder = configured.length === 0 || /@example\.com\b/i.test(configured);
  if (emailTransport(env) === "smtp" && placeholder && smtpUser.length > 0) {
    return `MetalBasket <${smtpUser}>`;
  }
  return configured || "MetalBasket <noreply@example.com>";
}

function signInText(url: string): string {
  return `Sign in to MetalBasket:\n${url}\n\nThis link expires soon. If you did not ask for it, ignore this email.`;
}

function smtpPassword(raw: string): string {
  return raw.replace(/\s+/g, "");
}

async function sendSmtp(params: { identifier: string; url: string }): Promise<void> {
  const user = (process.env.SMTP_USER ?? "").trim();
  const pass = smtpPassword(process.env.SMTP_PASS ?? "");
  if (user.length === 0 || pass.length === 0) {
    throw new Error("SMTP_USER and SMTP_PASS are required when EMAIL_TRANSPORT=smtp");
  }
  const port = Number(process.env.SMTP_PORT ?? "587");
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error("SMTP_PORT must be a positive integer");
  }
  const host = (process.env.SMTP_HOST ?? "").trim() || "smtp.gmail.com";
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user, pass },
  });
  await transporter.sendMail({
    from: mailFrom(),
    to: params.identifier,
    subject: SIGN_IN_SUBJECT,
    text: signInText(params.url),
  });
}

async function sendResend(params: { identifier: string; url: string }): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY ?? "";
  if (apiKey.length === 0 || apiKey.includes("dummy")) {
    throw new Error("RESEND_API_KEY is required when EMAIL_TRANSPORT=resend");
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: mailFrom(),
      to: params.identifier,
      subject: SIGN_IN_SUBJECT,
      text: signInText(params.url),
    }),
  });
  if (!response.ok) {
    throw new Error(`Email provider returned ${response.status}`);
  }
}

export async function sendSignInEmail(params: { identifier: string; url: string }): Promise<void> {
  const transport = emailTransport();
  if (transport === "console") {
    console.info(`[metalbasket] sign-in link for ${params.identifier}: ${params.url}`);
    return;
  }
  if (transport === "smtp") {
    await sendSmtp(params);
    console.info("[metalbasket] sign-in email sent");
    return;
  }
  await sendResend(params);
  console.info("[metalbasket] sign-in email sent");
}
