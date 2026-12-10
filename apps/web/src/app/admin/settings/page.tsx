import { updateAppSetting, updateRiskBound } from "@/server/admin-actions";
import { prisma } from "@metalbasket/db";
import { HARD_LIMITS } from "@metalbasket/shared";

const PRESETS = [
  ["Gold conservative MaxBasketRiskPct", "0.25"],
  ["Gold balanced MaxBasketRiskPct", "0.50"],
  ["Gold aggressive MaxBasketRiskPct", "1.00"],
  ["Gold volatile MaxBasketRiskPct", "0.15"],
  ["Silver conservative MaxBasketRiskPct", "0.20"],
  ["Silver balanced MaxBasketRiskPct", "0.40"],
  ["Silver aggressive MaxBasketRiskPct", "0.75"],
  ["Silver volatile MaxBasketRiskPct", "0.12"],
];

export default async function AdminSettingsPage() {
  const [bounds, settings] = await Promise.all([
    prisma.riskBounds.findMany({ orderBy: [{ param: "asc" }, { metal: "asc" }] }),
    prisma.appSetting.findMany({ orderBy: { key: "asc" } }),
  ]);
  const paymentKeys = [
    "PAID_PRICE_USD",
    "STRIPE_PAYMENT_LINK",
    "USDT_WALLET_ADDRESS",
    "USDT_NETWORK",
    "USDT_WALLET_QR_URL",
  ];
  const editable = settings.filter((row) =>
    [
      "MIN_DEMO_DAYS_BEFORE_LIVE",
      "MAX_ACCOUNTS_PER_USER",
      "LEASE_HOURS",
      "BLOCKED_COUNTRIES",
      "REFERRAL_GATE_ENABLED",
      "MAINTENANCE_MODE",
      ...paymentKeys,
    ].includes(row.key),
  );
  const byKey = new Map(settings.map((row) => [row.key, row]));
  const paymentSettings = paymentKeys.map((key) => byKey.get(key) ?? { key, value: "" as const });
  const otherSettings = editable.filter((row) => !paymentKeys.includes(row.key));
  return (
    <main className="px-4 py-6">
      <h1 className="text-2xl font-semibold">Risk bounds and app settings</h1>
      <p className="mt-2 text-xs text-[var(--text-muted)]">Hard limits are compiled into the EA and cannot be raised here. HOSTED_PLAN_ENABLED stays false.</p>
      <ul className="mt-4 space-y-4 text-sm">
        {bounds.map((bound) => (
          <li key={bound.id} className="rounded-[10px] border border-[var(--border)] p-3">
            <p>{bound.param} {bound.metal ?? "account"} · {bound.scope}</p>
            <p className="text-xs text-[var(--text-muted)]">Hard limit {HARD_LIMITS[bound.param] ?? "none"}</p>
            <form action={updateRiskBound} className="mt-2 flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={bound.id} />
              <input type="hidden" name="param" value={bound.param} />
              <input type="hidden" name="metal" value={bound.metal ?? ""} />
              <label>Min <input name="min" type="number" step="0.01" defaultValue={bound.min.toString()} className="block min-h-11 w-24 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2" /></label>
              <label>Default <input name="defaultValue" type="number" step="0.01" defaultValue={bound.defaultValue.toString()} className="block min-h-11 w-24 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2" /></label>
              <label>Max <input name="max" type="number" step="0.01" defaultValue={bound.max.toString()} className="block min-h-11 w-24 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2" /></label>
              <label className="min-h-11"><input name="locked" type="checkbox" defaultChecked={bound.locked} /> Locked</label>
              <input name="reason" required placeholder="Reason" className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" />
              <button className="min-h-11 rounded-md bg-[var(--primary)] px-3 text-[var(--on-primary)]" type="submit">Save</button>
            </form>
          </li>
        ))}
      </ul>
      <h2 className="mt-8 font-semibold">Presets</h2>
      <p className="mt-1 text-xs text-[var(--text-muted)]">Unvalidated engineering starting points for demo testing, not recommendations.</p>
      <ul className="mt-2 text-sm">
        {PRESETS.map(([label, value]) => (
          <li key={label}>{label}: {value}</li>
        ))}
      </ul>
      <h2 className="mt-8 font-semibold">Checkout payments (Stripe + USDT)</h2>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        Paste your Stripe Payment Link and USDT wallet details. Subscribers pick a method at checkout. Optional
        USDT_WALLET_QR_URL: path under /public or leave blank to auto-generate a QR from the address.
      </p>
      <ul className="mt-3 space-y-3 text-sm">
        {paymentSettings.map((row) => (
          <li key={row.key}>
            <form action={updateAppSetting} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="key" value={row.key} />
              <span className="w-64">{row.key}</span>
              <input
                name="value"
                defaultValue={Array.isArray(row.value) ? row.value.join(",") : String(row.value ?? "")}
                className="min-h-11 min-w-[16rem] flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3"
                placeholder={
                  row.key === "STRIPE_PAYMENT_LINK"
                    ? "https://buy.stripe.com/..."
                    : row.key === "USDT_WALLET_QR_URL"
                      ? "/usdt-qr.png or empty"
                      : undefined
                }
              />
              <button className="min-h-11 rounded-md border border-[var(--border)] px-3" type="submit">
                Save
              </button>
            </form>
          </li>
        ))}
        {paymentSettings.length === 0 ? (
          <li className="text-[var(--text-muted)]">
            Seed the database so payment keys appear, then set STRIPE_PAYMENT_LINK and USDT fields.
          </li>
        ) : null}
      </ul>
      <h2 className="mt-8 font-semibold">App settings</h2>
      <ul className="mt-3 space-y-3 text-sm">
        {otherSettings.map((row) => (
          <li key={row.key}>
            <form action={updateAppSetting} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="key" value={row.key} />
              <span className="w-64">{row.key}</span>
              <input name="value" defaultValue={Array.isArray(row.value) ? row.value.join(",") : String(row.value)} className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3" />
              <button className="min-h-11 rounded-md border border-[var(--border)] px-3" type="submit">Save</button>
            </form>
          </li>
        ))}
        <li>HOSTED_PLAN_ENABLED: false</li>
      </ul>
    </main>
  );
}
