import Link from "next/link";
import { FAQ } from "@/content/faq";
import { MobileNav, StartButton, StickyStart } from "./chrome";

const RISK =
  "Trading leveraged products such as gold and silver CFDs carries a high level of risk and may not be suitable for everyone. You can lose more than you expect, including all of your deposited funds. This software is a tool that runs on your own trading account under your control. It does not provide investment advice, and no result is guaranteed. Simulated and past results do not predict future results. Gaps, slippage, broker outages and software or connectivity failures can cause losses beyond configured limits. Only trade with money you can afford to lose, test on a demo account first, and seek independent advice if you are unsure.";

export function Landing({ priceUsd }: { priceUsd: number }) {
  const preview = FAQ.flatMap((group) => group.items).slice(0, 5);
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[rgba(11,13,16,0.92)]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-6 px-6 py-3.5">
          <Link href="/" className="flex items-center gap-2.5 text-[17px] font-semibold text-[var(--text)] no-underline">
            <Logo />
            MetalBasket
          </Link>
          <nav className="hidden flex-1 gap-6 text-sm text-[var(--text-muted)] lg:flex">
            <a href="#how" className="no-underline hover:text-[var(--text)]">How it works</a>
            <a href="#safety" className="no-underline hover:text-[var(--text)]">Safety</a>
            <Link href="/faq" className="no-underline hover:text-[var(--text)]">FAQ</Link>
          </nav>
          <div className="ml-auto hidden items-center gap-3 lg:flex">
            <Link href="/login" className="px-2 text-sm text-[var(--text)] no-underline">Sign in</Link>
            <StartButton>Get started free</StartButton>
          </div>
          <div className="ml-auto lg:hidden">
            <MobileNav />
          </div>
        </div>
      </header>

      <section id="hero" className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-14 px-6 pb-16 pt-20">
        <div className="min-w-0 flex-1 basis-[440px]">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--text-muted)]">
            <span className="h-2 w-2 rounded-full bg-[var(--gold)]" />
            XAUUSD
            <span className="ml-2 h-2 w-2 rounded-full bg-[var(--silver)]" />
            XAGUSD
          </div>
          <h1 className="mb-5 text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl">
            Automated gold and silver scalping that runs on your own MT5 account
          </h1>
          <p className="mb-8 text-lg leading-relaxed text-[var(--text-muted)]">
            An Expert Advisor trades in small baskets with a broker-side stop on every position, and you watch and pause it from one dashboard.
          </p>
          <div className="flex flex-wrap gap-3">
            <StartButton className="min-h-12 px-6 text-base">Get started free</StartButton>
            <a href="#how" className="inline-flex min-h-12 items-center rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-6 text-base font-medium text-[var(--text)] no-underline">
              How it works
            </a>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-[var(--text-muted)]">
            Trading involves risk of loss. Free with a PU Prime account opened through our referral link, or a one-time fee for your own broker.
          </p>
        </div>
        <div className="min-w-0 flex-1 basis-[520px]">
          <div className="relative rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="absolute -top-3 right-4 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs">
              Sample data · Demo account · Hypothetical. Past or simulated results do not guarantee future results.
            </div>
            <div className="mb-4 flex items-center justify-between text-[13px]">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[var(--profit)]" />
                Live · <span className="tabular text-[var(--text-muted)]">51234567</span>
              </div>
              <span className="rounded-full bg-[rgba(43,182,115,0.14)] px-2.5 py-0.5 text-xs text-[var(--profit)]">Running</span>
            </div>
            <div className="mb-4 grid grid-cols-3 gap-3">
              <Stat label="Equity" value="10,184.20" />
              <Stat label="Today (bot)" value="+42.60" profit />
              <Stat label="Margin level" value="2,410%" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[var(--border)] p-3 text-[13px]">
                <div className="flex justify-between">
                  <span><span className="text-[var(--gold)]">●</span> Gold XAUUSD</span>
                  <span className="text-[var(--profit)]">Managing</span>
                </div>
                <div className="relative my-3 h-1.5 rounded-sm bg-[var(--border)]">
                  <div className="absolute left-1/2 h-1.5 w-[22%] rounded-sm bg-[var(--profit)]" />
                </div>
                <div className="tabular text-xs text-[var(--text-muted)]">Basket +18.40 / target +30.00</div>
              </div>
              <div className="rounded-lg border border-[var(--border)] p-3 text-[13px]">
                <div className="flex justify-between">
                  <span><span className="text-[var(--silver)]">●</span> Silver XAGUSD</span>
                  <span className="text-[var(--warning)]">Cooling down</span>
                </div>
                <div className="my-3 h-1.5 rounded-sm bg-[var(--border)]" />
                <div className="tabular text-xs text-[var(--text-muted)]">Next check in 4 min</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-[1200px] px-6 py-16">
        <h2 className="mb-8 text-3xl font-semibold">How it works</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {STEPS.map((step) => (
            <article key={step.n} className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6">
              <div className="tabular text-sm text-[var(--gold)]">{step.n}</div>
              <h3 className="mb-2 mt-3 text-[17px] font-semibold">{step.title}</h3>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-6 py-16">
        <h2 className="mb-8 text-3xl font-semibold">What the bot does</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-[10px] border border-[var(--border)] border-t-[3px] border-t-[var(--gold)] bg-[var(--surface)] p-7">
            <h3 className="mb-4 text-xl font-semibold">Gold <span className="tabular text-sm font-normal text-[var(--text-muted)]">XAUUSD</span></h3>
            <ul className="list-disc space-y-1 pl-5 text-[15px] leading-loose text-[var(--text-muted)]">
              <li>Trades in baskets of small positions on a fresh signal</li>
              <li>Closes the whole basket at its target or its stop</li>
              <li>Cools down, then waits for the next fresh signal</li>
              <li>Stands aside around high-impact news and when markets close</li>
            </ul>
          </article>
          <article className="rounded-[10px] border border-[var(--border)] border-t-[3px] border-t-[var(--silver)] bg-[var(--surface)] p-7">
            <h3 className="mb-4 text-xl font-semibold">Silver <span className="tabular text-sm font-normal text-[var(--text-muted)]">XAGUSD</span></h3>
            <ul className="list-disc space-y-1 pl-5 text-[15px] leading-loose text-[var(--text-muted)]">
              <li>Same basket logic with its own limits and profile</li>
              <li>Shares a combined gold and silver risk cap</li>
              <li>Never averages down or doubles position size</li>
              <li>Stands aside around rollover and weekend close</li>
            </ul>
          </article>
        </div>
      </section>

      <section id="safety" className="mx-auto max-w-[1200px] px-6 py-16">
        <h2 className="text-3xl font-semibold">Safety by design</h2>
        <p className="mb-8 mt-2 text-base text-[var(--text-muted)]">Limits are enforced inside the EA on your terminal, even if our servers are down.</p>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SAFETY.map((item) => (
            <article key={item.title} className="rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6">
              <h3 className="mb-1.5 text-base font-semibold">{item.title}</h3>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto flex max-w-[1200px] flex-wrap gap-4 px-6 py-16">
        <article className="min-w-[280px] flex-1 basis-[520px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-8">
          <h2 className="mb-5 text-2xl font-semibold">You stay in control</h2>
          <ul className="list-disc space-y-2 pl-5 text-[15px] leading-8 text-[var(--text-muted)]">
            <li>Your account, held at your broker in your name</li>
            <li>Your terminal: the EA runs on your PC or VPS</li>
            <li>We never see your MT5 password</li>
            <li>Pause gold, silver or both from your phone</li>
          </ul>
        </article>
        <article className="min-w-[280px] flex-1 basis-[420px] rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] p-8">
          <h2 className="mb-4 text-2xl font-semibold">How we are paid</h2>
          <p className="text-[15px] leading-relaxed text-[var(--text-muted)]">
            We receive a rebate from PU Prime based on your trading volume when you open an account through our link. The bot does not trade more often to raise that rebate. If you use your own broker, you pay a one-time access fee instead.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="font-semibold">Free with PU Prime</h3>
              <p className="mt-2 text-sm text-[var(--text-muted)]">Account opened through our link. Rebate disclosed beside the link.</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="font-semibold">Your own broker</h3>
              <p className="mt-2 text-sm text-[var(--text-muted)]">${priceUsd} one-time. Card or USDT. Hedging accounts only.</p>
            </div>
          </div>
        </article>
      </section>

      <section id="faq" className="mx-auto max-w-[860px] px-6 py-16">
        <h2 className="mb-4 text-3xl font-semibold">Questions</h2>
        {preview.map((item) => (
          <details key={item.question} className="border-b border-[var(--border)] py-4">
            <summary className="cursor-pointer text-[15px] font-medium">{item.question}</summary>
            <p className="pt-2 text-sm leading-relaxed text-[var(--text-muted)]">{item.answer}</p>
          </details>
        ))}
        <Link href="/faq" className="mt-5 inline-block text-sm">See all questions</Link>
      </section>

      <section className="mx-auto max-w-[1200px] px-6 pb-20 pt-8">
        <div className="rounded-[10px] bg-[var(--surface)] px-8 py-12 text-center">
          <h2 className="text-3xl font-semibold">Start on a demo account today</h2>
          <p className="mb-7 mt-3 text-base text-[var(--text-muted)]">Free with a PU Prime account opened through our link, or ${priceUsd} once for your own broker.</p>
          <StartButton className="min-h-12 px-7 text-base">Get started free</StartButton>
        </div>
      </section>

      <footer className="border-t border-[var(--border)]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-6 py-10">
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">Risk warning: {RISK} Not available in countries the operator blocks after legal review. This sample configuration blocks none.</p>
          <div className="flex flex-wrap gap-6 text-[13px] text-[var(--text-muted)]">
            <Link href="/terms" className="text-[var(--text-muted)] no-underline">Terms</Link>
            <Link href="/privacy" className="text-[var(--text-muted)] no-underline">Privacy</Link>
            <Link href="/risk" className="text-[var(--text-muted)] no-underline">Risk disclosure</Link>
            <Link href="/support" className="text-[var(--text-muted)] no-underline">Contact</Link>
            <span className="sm:ml-auto">[COMPANY NAME] · [REGISTERED ADDRESS]</span>
          </div>
        </div>
      </footer>
      <StickyStart />
    </div>
  );
}

function Logo() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
      <circle cx="10" cy="13" r="8" fill="none" stroke="#D4A537" strokeWidth="2.5" />
      <circle cx="17" cy="13" r="8" fill="none" stroke="#A9B4C2" strokeWidth="2.5" />
    </svg>
  );
}

function Stat({ label, value, profit }: { label: string; value: string; profit?: boolean }) {
  return (
    <div className="rounded-lg bg-[var(--surface-2)] p-3">
      <div className="text-xs text-[var(--text-muted)]">{label}</div>
      <div className={`tabular mt-1 text-xl ${profit ? "text-[var(--profit)]" : ""}`}>{value}</div>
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
