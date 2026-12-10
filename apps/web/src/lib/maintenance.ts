import { prisma } from "@metalbasket/db";

const ALLOWED_DURING_MAINTENANCE = [
  "/maintenance",
  "/login",
  "/2fa",
  "/support",
  "/api/healthz",
  "/api/auth",
  "/admin",
];

export function allowedDuringMaintenance(pathname: string): boolean {
  return ALLOWED_DURING_MAINTENANCE.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export async function isMaintenanceMode(): Promise<boolean> {
  if (process.env.MAINTENANCE_MODE === "true") return true;
  const row = await prisma.appSetting.findUnique({ where: { key: "MAINTENANCE_MODE" } });
  return row?.value === true;
}
