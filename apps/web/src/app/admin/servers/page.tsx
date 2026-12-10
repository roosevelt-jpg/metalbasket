import { prisma } from "@metalbasket/db";

export default async function ServersPage() {
  const setting = await prisma.appSetting.findUnique({ where: { key: "HOSTED_PLAN_ENABLED" } });
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Servers</h1>
      <p className="mt-3 text-sm">Hosted plan is switched off. HOSTED_PLAN_ENABLED is {String(setting?.value ?? false)}. There is no host fleet to provision, and this page does not collect an MT5 password.</p>
    </main>
  );
}
