import Link from "next/link";
import { FAQ } from "@/content/faq";
import { MarketTicker } from "@/components/market-ticker";
import { PublicFooter, PublicHeader, StartButton, StickyStart } from "./chrome";

const RISK =
  "Trading leveraged products such as gold and silver CFDs carries a high level of risk and may not be suitable for everyone. You can lose more than you expect, including all of your deposited funds. This software is a tool that runs on your own trading account under your control. It does not provide investment advice, and no result is guaranteed. Simulated and past results do not predict future results. Gaps, slippage, broker outages and software or connectivity failures can cause losses beyond configured limits. Only trade with money you can afford to lose, test on a demo account first, and seek independent advice if you are unsure.";

export function Landing({ priceUsd }: { priceUsd: number }) {
  const preview = FAQ.flatMap((group) => group.items).slice(0, 5);
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <PublicHeader sectionLinks />
      <MarketTicker />

      <section id="hero" className="mx-auto grid max-w-[1120px] items-center gap-12 px-5 pb-20 pt-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:pt-24">
        <div>
          <p className="mb-5 flex items-center gap-3 text-[12px] tracking-[0.08em] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--gold)]" />
              XAUUSD
            </span>
            <span className="text-[var(--border)]">/</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--silver)]" />
              XAGUSD
            </span>
          </p>
          <h1 className="text-[40px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-5xl">
            Automated gold and silver scalping that runs on your own MT5 account
          </h1>
          <p className="mt-6 max-w-md text-[17px] leading-7 text-[var(--text-muted)]">
            An Expert Advisor trades in small baskets with a broker-side stop on every position, and you watch and pause it from one dashboard.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <StartButton className="min-h-12 px-5 text-[15px]">Get started free</StartButton>
            <a
              href="#how"
              className="inline-flex min-h-12 items-center px-2 text-[15px] font-medium text-[var(--text)] no-underline"
            >
              How it works
            </a>
          </div>
          <p className="mt-5 max-w-sm text-xs leading-5 text-[var(--text-muted)]">
            Trading involves risk of loss. Free with a PU Prime account opened through our referral link, or a one-time fee for your own broker.
          </p>
        </div>
        <DashboardPreview />
      </section>

      <section id="how" className="scroll-mt-20 border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1120px] px-5 py-20 sm:px-8">
          <div className="mb-10 flex items-end justify-between gap-6">
            <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">How it works</h2>
            <p className="hidden max-w-xs text-sm leading-6 text-[var(--text-muted)] md:block">
              Four steps from signup to a terminal you can pause.
            </p>
          </div>
          <ol className="grid gap-8 md:grid-cols-2 xl:grid-cols-4 xl:gap-6">
            {STEPS.map((step) => (
              <li key={step.n} className="border-t border-[var(--border)] pt-5">
                <div className="tabular text-[12px] text-[var(--gold)]">{step.n}</div>
                <h3 className="mt-4 text-[16px] font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1120px] px-5 py-20 sm:px-8">
          <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">What the bot does</h2>
          <div className="mt-10 grid gap-px overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--border)] lg:grid-cols-2">
            <MetalPanel
              metal="Gold"
              symbol="XAUUSD"
              accent="var(--gold)"
              facts={[
                "Trades in baskets of small positions on a fresh signal",
                "Closes the whole basket at its target or its stop",
                "Cools down, then waits for the next fresh signal",
                "Stands aside around high-impact news and when markets close",
              ]}
            />
            <MetalPanel
              metal="Silver"
              symbol="XAGUSD"
              accent="var(--silver)"
              facts={[
                "Same basket logic with its own limits and profile",
                "Shares a combined gold and silver risk cap",
                "Never averages down or doubles position size",
                "Stands aside around rollover and weekend close",
              ]}
            />
          </div>
        </div>
      </section>

      <section id="safety" className="scroll-mt-20 border-t border-[var(--border)]">
        <div className="mx-auto max-w-[1120px] px-5 py-20 sm:px-8">
          <h2 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">Safety by design</h2>
          <p className="mt-3 max-w-xl text-[15px] leading-7 text-[var(--text-muted)]">
            Limits are enforced inside the EA on your terminal, even if our servers are down.
          </p>
          <div className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
            {SAFETY.map((item, index) => (
              <article key={item.title} className="border-t border-[var(--border)] pt-4">
                <div className="tabular text-[12px] text-[var(--text-muted)]">{String(index + 1).padStart(2, "0")}</div>
                <h3 className="mt-3 text-[15px] font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-[var(--border)]">
        <div className="mx-auto grid max-w-[1120px] gap-14 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <h2 className="text-[28px] font-semibold tracking-tight">You stay in control</h2>
            <ul className="mt-8 space-y-0">
              {[
                "Your account, held at your broker in your name",
                "Your terminal: the EA runs on your PC or VPS",
                "We never see your MT5 password",
                "Pause gold, silver or both from your phone",
              ].map((item) => (
                <li key={item} className="border-t border-[var(--border)] py-4 text-[15px] leading-6 text-[var(--text-muted)]">
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-[28px] font-semibold tracking-tight">How we are paid</h2>
            <p className="mt-5 max-w-xl text-[15px] leading-7 text-[var(--text-muted)]">
              We receive a rebate from PU Prime based on your trading volume when you open an account through our link. The bot does not trade more often to raise that rebate. If you use your own broker, you pay a one-time access fee instead.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-[10px] border border-[var(--border)] p-5">
                <h3 className="text-[15px] font-semibold">Free with PU Prime</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                  Account opened through our link. Rebate disclosed beside the link.
                </p>
              </div>
              <div className="rounded-[10px] border border-[var(--border)] p-5">
                <h3 className="text-[15px] font-semibold">Your own broker</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                  ${priceUsd} one-time. Card or USDT. Hedging accounts only.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="faq" className="border-t border-[var(--border)]">
        <div className="mx-auto grid max-w-[1120px] gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[220px_minmax(0,1fr)]">
          <div>
            <h2 className="text-[28px] font-semibold tracking-tight">Questions</h2>
            <Link href="/faq" className="mt-4 inline-block text-sm text-[var(--text-muted)] no-underline hover:text-[var(--text)]">
              See all questions
            </Link>
          </div>
          <div>
            {preview.map((item) => (
              <details key={item.question} className="group border-t border-[var(--border)] py-5">
                <summary className="cursor-pointer list-none text-[15px] font-medium marker:content-none">
                  <span className="flex items-start justify-between gap-6">
                    {item.question}
                    <span className="mt-0.5 text-[var(--text-muted)] group-open:hidden">+</span>
                    <span className="mt-0.5 hidden text-[var(--text-muted)] group-open:inline">–</span>
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--text-muted)]">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-[var(--border)]">
        <div className="mx-auto flex max-w-[1120px] flex-col items-start justify-between gap-8 px-5 py-16 sm:px-8 md:flex-row md:items-center">
          <div>
            <h2 className="text-[28px] font-semibold tracking-tight">Start on a demo account today</h2>
            <p className="mt-3 max-w-lg text-[15px] leading-7 text-[var(--text-muted)]">
              Free with a PU Prime account opened through our link, or ${priceUsd} once for your own broker.
            </p>
          </div>
          <StartButton className="min-h-12 px-5 text-[15px]">Get started free</StartButton>
        </div>
      </section>

      <PublicFooter risk={RISK} />
      <StickyStart />
    </div>
  );
}

function DashboardPreview() {
  return (
    <aside aria-label="Sample dashboard preview" className="overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 text-[12px] text-[var(--text-muted)]">
        <span>Overview</span>
        <span>Sample data · Demo account · Hypothetical</span>
      </div>
      <div className="p-4 sm:p-5">
        <div className="mb-5 flex items-center justify-between text-[13px]">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--profit)]" />
            Live · <span className="tabular text-[var(--text-muted)]">51234567</span>
          </div>
          <span className="text-[12px] text-[var(--profit)]">Running</span>
        </div>
        <div className="mb-4 grid grid-cols-3 gap-3 border-y border-[var(--border)] py-4">
          <Stat label="Equity" value="10,184.20" />
          <Stat label="Today (bot)" value="+42.60" profit />
          <Stat label="Margin level" value="2,410%" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-[var(--border)] p-3 text-[13px]">
            <div className="flex justify-between gap-3">
              <span>
                <span className="text-[var(--gold)]">●</span> Gold XAUUSD
              </span>
              <span className="text-[var(--profit)]">Managing</span>
            </div>
            <div className="relative my-3 h-px bg-[var(--border)]">
              <div className="absolute left-1/2 h-px w-[22%] bg-[var(--profit)]" />
            </div>
            <div className="tabular text-xs text-[var(--text-muted)]">Basket +18.40 / target +30.00</div>
          </div>
          <div className="rounded-md border border-[var(--border)] p-3 text-[13px]">
            <div className="flex justify-between gap-3">
              <span>
                <span className="text-[var(--silver)]">●</span> Silver XAGUSD
              </span>
              <span className="text-[var(--warning)]">Cooling down</span>
            </div>
            <div className="my-3 h-px bg-[var(--border)]" />
            <div className="tabular text-xs text-[var(--text-muted)]">Next check in 4 min</div>
          </div>
        </div>
        <p className="mt-4 text-[11px] leading-5 text-[var(--text-muted)]">
          Past or simulated results do not guarantee future results.
        </p>
      </div>
    </aside>
  );
}

function MetalPanel({
  metal,
  symbol,
  accent,
  facts,
}: {
  metal: string;
  symbol: string;
  accent: string;
  facts: string[];
}) {
  return (
    <article className="bg-[var(--bg)] p-6 sm:p-8">
      <h3 className="flex items-baseline gap-3 text-xl font-semibold">
        <span className="h-2 w-2 rounded-full" style={{ background: accent }} />
        {metal}
        <span className="tabular text-sm font-normal text-[var(--text-muted)]">{symbol}</span>
      </h3>
      <ul className="mt-6">
        {facts.map((fact) => (
          <li key={fact} className="border-t border-[var(--border)] py-3 text-[15px] leading-6 text-[var(--text-muted)]">
            {fact}
          </li>
        ))}
      </ul>
    </article>
  );
}

function Stat({ label, value, profit }: { label: string; value: string; profit?: boolean }) {
  return (
    <div>
      <div className="text-[11px] text-[var(--text-muted)]">{label}</div>
      <div className={`tabular mt-1 text-lg ${profit ? "text-[var(--profit)]" : ""}`}>{value}</div>
    </div>
  );
}

const STEPS = [
  { n: "01", title: "Create your account", body: "Sign up with email or Google and accept the disclosures." },
  { n: "02", title: "Open PU Prime with our link", body: "Register through the referral link, then submit your MT5 login for verification. Or choose your own broker and pay the access fee." },
  { n: "03", title: "Install the EA on MT5", body: "Download, copy into MT5, and pair with a one-time code. Start on demo." },
  { n: "04", title: "Monitor from your dashboard", body: "See state, risk use and baskets. Pause from your phone at any time." },
];

const SAFETY = [
  { title: "Broker-side stop on every trade", body: "Each position is sent with a stop loss held by the broker." },
  { title: "Daily loss limit", body: "Hit it and both baskets close and the bot locks for the day." },
  { title: "Drawdown halt", body: "A fall from peak equity past your level stops new entries until you reset." },
  { title: "Combined gold and silver cap", body: "Risk across both metals is capped together, not separately." },
  { title: "No martingale or averaging down", body: "Position size never grows to recover a loss." },
  { title: "Demo first", body: "Live trading unlocks only after 14 days on a demo account." },
];
