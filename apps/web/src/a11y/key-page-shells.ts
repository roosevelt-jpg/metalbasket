import type { AxePage } from "./run-axe.js";

/**
 * Static HTML shells mirroring key MetalBasket pages for axe CI.
 * Keep in sync when those pages change form labels / landmarks.
 * color-contrast is disabled in jsdom (see run-axe.ts).
 */
export const KEY_PAGE_SHELLS: AxePage[] = [
  {
    id: "landing",
    html: `
<header>
  <a href="/">MetalBasket</a>
  <nav aria-label="Primary">
    <a href="#how">How it works</a>
    <a href="#safety">Safety</a>
    <a href="/faq">FAQ</a>
  </nav>
  <a href="/login">Sign in</a>
  <a href="/signup">Get started free</a>
  <button type="button" aria-label="Open menu">Menu</button>
</header>
<main>
  <section id="hero" aria-labelledby="hero-title">
    <p>XAUUSD · XAGUSD</p>
    <h1 id="hero-title">Automated gold and silver scalping that runs on your own MT5 account</h1>
    <p>An Expert Advisor trades in small baskets with a broker-side stop on every position.</p>
    <a href="/signup">Get started free</a>
    <a href="#how">How it works</a>
    <aside aria-label="Sample dashboard preview">
      <p>Sample data · Demo account · Hypothetical. Past or simulated results do not guarantee future results.</p>
      <img src="/setup/pair.svg" alt="Schematic of pairing MetalBasket with an MT5 terminal" width="120" height="80" />
    </aside>
  </section>
  <section id="how" aria-labelledby="how-title">
    <h2 id="how-title">How it works</h2>
    <ol>
      <li>Create your account</li>
      <li>Open PU Prime with our link</li>
      <li>Install the EA on MT5</li>
      <li>Monitor from your dashboard</li>
    </ol>
  </section>
  <section id="safety" aria-labelledby="safety-title">
    <h2 id="safety-title">Safety by design</h2>
    <ul>
      <li>Broker-side stop on every trade</li>
      <li>Daily loss limit</li>
    </ul>
  </section>
</main>
<footer>
  <a href="/terms">Terms</a>
  <a href="/privacy">Privacy</a>
  <a href="/risk">Risk disclosure</a>
  <a href="/support">Contact</a>
</footer>
`,
  },
  {
    id: "login",
    html: `
<main>
  <form aria-labelledby="login-title">
    <a href="/">MetalBasket</a>
    <h1 id="login-title">Sign in</h1>
    <p>We email you a link. There is no password.</p>
    <p>Google sign-in is off until a real client id is set.</p>
    <label>Email
      <input type="email" name="email" required autocomplete="email" />
    </label>
    <button type="submit">Send sign-in link</button>
    <p>New here? <a href="/signup">Create an account</a></p>
  </form>
</main>
`,
  },
  {
    id: "signup",
    html: `
<main>
  <form aria-labelledby="signup-title">
    <a href="/">MetalBasket</a>
    <h1 id="signup-title">Create your free account</h1>
    <label>Email
      <input type="email" name="email" required autocomplete="email" />
    </label>
    <label>Country
      <input type="search" name="countryQuery" aria-controls="country-list" />
    </label>
    <label>Select country
      <select id="country-list" name="country" required>
        <option value="">Choose…</option>
        <option value="AE">United Arab Emirates</option>
      </select>
    </label>
    <fieldset>
      <legend>Disclosures you must accept</legend>
      <label><input type="checkbox" name="terms" /> I accept the <a href="/terms">Terms</a></label>
      <label><input type="checkbox" name="privacy" /> I accept the <a href="/privacy">Privacy</a> notice</label>
      <label><input type="checkbox" name="risk" /> I accept the <a href="/risk">Risk disclosure</a></label>
      <label><input type="checkbox" name="referral" /> I accept the referral disclosure</label>
    </fieldset>
    <button type="submit">Create account</button>
  </form>
</main>
`,
  },
  {
    id: "faq",
    html: `
<main>
  <a href="/">MetalBasket</a>
  <h1>FAQ</h1>
  <label>Search
    <input type="search" name="q" />
  </label>
  <section aria-labelledby="faq-risk">
    <h2 id="faq-risk">Risk</h2>
    <h3>Can I lose money?</h3>
    <p>Yes. Trading leveraged gold and silver CFDs can lose money.</p>
  </section>
</main>
`,
  },
  {
    id: "maintenance",
    html: `
<main>
  <p>Maintenance</p>
  <h1>Website temporarily unavailable</h1>
  <p>MetalBasket web is in maintenance mode. Expert Advisors on your own MT5 terminal keep trading.</p>
  <a href="/support">Contact support</a>
</main>
`,
  },
  {
    id: "risk-settings",
    html: `
<main>
  <h1>Risk settings</h1>
  <p>Values are clamped to admin risk bounds and EA hard limits.</p>
  <form>
    <fieldset>
      <legend>Gold</legend>
      <label>Max basket risk %
        <input name="goldMaxBasketRiskPct" type="number" step="0.01" min="0.1" max="1" value="0.25" />
      </label>
      <label>Max positions
        <input name="goldMaxPositions" type="number" step="1" min="1" max="5" value="2" />
      </label>
      <label>Min signal score
        <input name="goldMinSignalScore" type="number" step="1" min="0" max="100" value="65" />
      </label>
    </fieldset>
    <fieldset>
      <legend>Silver</legend>
      <label>Max basket risk %
        <input name="silverMaxBasketRiskPct" type="number" step="0.01" value="0.2" />
      </label>
      <label>Max positions
        <input name="silverMaxPositions" type="number" step="1" value="2" />
      </label>
      <label>Min signal score
        <input name="silverMinSignalScore" type="number" step="1" value="70" />
      </label>
    </fieldset>
    <label>Account daily loss %
      <input name="dailyLossPct" type="number" step="0.01" value="1.5" />
    </label>
    <button type="submit">Save</button>
  </form>
</main>
`,
  },
  {
    id: "support",
    html: `
<main>
  <h1>Support</h1>
  <form action="/app/support" method="get">
    <label>Search FAQ
      <input name="q" type="search" />
    </label>
    <button type="submit">Search</button>
  </form>
  <h2>New ticket</h2>
  <p>Do not paste a password, an investor password, or a broker portal password.</p>
  <form>
    <label>Category
      <select name="category">
        <option>Setup</option>
        <option>Other</option>
      </select>
    </label>
    <label>Account
      <select name="tradingAccountId">
        <option value="">None</option>
      </select>
    </label>
    <label>Subject
      <input name="subject" required />
    </label>
    <label>What happened?
      <textarea name="body" required></textarea>
    </label>
    <label><input name="attachDiagnostics" type="checkbox" checked /> Attach diagnostics</label>
    <button type="submit">Open ticket</button>
  </form>
  <h2>Your tickets</h2>
  <p>No tickets yet. <a href="/faq">Read the FAQ</a></p>
</main>
`,
  },
  {
    id: "legal-risk",
    html: `
<main>
  <a href="/">MetalBasket</a>
  <h1>Risk disclosure</h1>
  <article>
    <p>Trading leveraged products such as gold and silver CFDs carries a high level of risk.</p>
  </article>
</main>
`,
  },
];
