export type SetupWhere = "pc" | "vps" | "metaquotes";

export type SetupStep = {
  key: string;
  title: string;
  why: string;
  instructions: string[];
  illustrations: string[];
  troubleshooting: string[];
  auto: boolean;
  copy?: { label: string; value: string }[];
};

const API = "http://127.0.0.1:4000";

export const SETUP_STEPS: SetupStep[] = [
  {
    key: "before-you-start",
    title: "Before you start",
    why: "The EA runs in desktop MetaTrader 5, which has to stay open.",
    instructions: [
      "Use a Windows PC or a Windows VPS that stays on.",
      "Have the MT5 login and the password from the broker email ready. Do not send that password to MetalBasket.",
      "Plan about 15 minutes.",
    ],
    illustrations: ["setup-01-checklist"],
    troubleshooting: [],
    auto: false,
  },
  {
    key: "open-account",
    title: "Open your trading account",
    why: "The free path needs a PU Prime account opened through our link. The paid path needs a hedging account that passed the compatibility check.",
    instructions: [
      "Free path: open PU Prime through the referral link again, then come back.",
      "Own broker: confirm the compatibility result was Compatible or Warning.",
      "Start on a demo account.",
    ],
    illustrations: ["setup-02-broker-signup"],
    troubleshooting: ['If MT5 says "Netting account not supported", the account cannot run this EA. Open a hedging account.'],
    auto: true,
  },
  {
    key: "where-it-runs",
    title: "Choose where it runs",
    why: "The phone app can watch the account. It cannot run an Expert Advisor.",
    instructions: [
      "My Windows PC: turn off sleep.",
      "A Windows VPS: connect with Remote Desktop, and close the window with the X so the session stays logged in.",
      "MT5 built-in VPS is a different host. Follow that host's steps for uploading an EA.",
    ],
    illustrations: ["setup-03-pc-vs-vps"],
    troubleshooting: ["On a Mac, use a Windows VPS. The EA is not a Mac app."],
    auto: false,
  },
  {
    key: "install-mt5",
    title: "Install MT5",
    why: "The terminal is where the EA runs.",
    instructions: [
      "Download MT5 for Windows from the broker's site.",
      "Run the installer and click Next.",
      "VPS users connect by Remote Desktop first.",
    ],
    illustrations: ["setup-04-install-mt5", "setup-04b-rdp"],
    troubleshooting: [],
    auto: false,
  },
  {
    key: "login",
    title: "Log in to your account",
    why: "The first heartbeat can only arrive after MT5 is logged in.",
    instructions: [
      "File, then Login to Trade Account.",
      "Enter the login, the password, and the server.",
      "Start with the demo account.",
    ],
    illustrations: ["setup-05-login"],
    troubleshooting: ["Not connected after 5 minutes: check the firewall, the login, and that MT5 is logged in."],
    auto: true,
  },
  {
    key: "symbols",
    title: "Show gold and silver",
    why: "The EA needs the broker's exact symbol names.",
    instructions: [
      "Market Watch, right-click, Symbols.",
      "Search XAU and XAG, then Show.",
      "Note the exact names, including any suffix.",
    ],
    illustrations: ["setup-06-symbols"],
    troubleshooting: ['"Symbol not found": set the symbol input to the name you saw in Market Watch.'],
    auto: true,
  },
  {
    key: "options",
    title: "Allow the EA to connect",
    why: "MT5 blocks WebRequest until you allow this URL.",
    instructions: [
      "Tools, Options, Expert Advisors.",
      "Tick Allow algorithmic trading.",
      "Tick Allow WebRequest for listed URL and add the API URL.",
    ],
    illustrations: ["setup-07-options"],
    copy: [{ label: "API URL", value: API }],
    troubleshooting: ['WebRequest error 4014 or "URL not allowed": add the API URL in the list above and restart MT5.'],
    auto: true,
  },
  {
    key: "files",
    title: "Install the EA files",
    why: "MT5 only sees files inside its data folder.",
    instructions: [
      "Download the EA zip from Setup.",
      "File, Open Data Folder, MQL5.",
      "Copy the Experts and Include folders in, then right-click Navigator and Refresh.",
    ],
    illustrations: ["setup-08a-data-folder", "setup-08b-copy", "setup-08c-navigator"],
    troubleshooting: ["The EA disappears after a restart when the files were copied to the wrong folder. Use Open Data Folder."],
    auto: true,
  },
  {
    key: "attach-basket",
    title: "Attach MetalBasket to the gold chart",
    why: "MetalBasket on the gold chart trades both gold and silver.",
    instructions: [
      "Open an XAUUSD chart on M5.",
      "Drag MetalBasket onto it. On Common, allow Algo Trading.",
      "On Inputs, load both_conservative.set. That preset is the one to use on demo.",
    ],
    illustrations: ["setup-09a-drag", "setup-09b-common", "setup-09c-load-preset"],
    copy: [{ label: "Preset", value: "both_conservative.set" }],
    troubleshooting: ["A sad face on the chart means the EA is not active. Check Algo Trading and the Common tab."],
    auto: true,
  },
  {
    key: "pair",
    title: "Attach MetalLink and pair",
    why: "MetalLink sits on the silver chart so the terminal can send status. It does not trade.",
    instructions: [
      "Open an XAGUSD chart.",
      "Drag MetalLink onto it.",
      "Paste the pairing code into DeviceToken. The code lasts 15 minutes.",
    ],
    illustrations: ["setup-10a-metallink", "setup-10b-pairing-code"],
    troubleshooting: ["A pairing code expires after 15 minutes. Generate a new one. Any second chart works if silver is missing."],
    auto: true,
  },
  {
    key: "algo",
    title: "Turn on Algo Trading",
    why: "The toolbar button has to be green or the EA will not trade.",
    instructions: [
      "Click Algo Trading in the toolbar until it is green.",
      "Check the icon at the top right of each chart is active.",
    ],
    illustrations: ["setup-11-algo-button"],
    troubleshooting: ["AutoTrading disabled by the server is a broker setting. Contact the broker."],
    auto: true,
  },
  {
    key: "connected",
    title: "Check you're connected",
    why: "The dashboard can only show an account the terminal has paired.",
    instructions: ["Wait until this page says Connected.", "The chart dashboard should show Link OK."],
    illustrations: ["setup-12-connected"],
    troubleshooting: ["Not connected after 5 minutes: firewall, wrong account, or MT5 is not logged in."],
    auto: true,
  },
  {
    key: "keep-running",
    title: "Keep it running",
    why: "If the terminal closes, the bot stops. Open positions keep the stops the broker already holds.",
    instructions: [
      "Do not close MT5.",
      "On a PC, turn off sleep.",
      "On a VPS, close Remote Desktop with the X. Do not log off.",
    ],
    illustrations: ["setup-13-keep-running"],
    troubleshooting: [],
    auto: true,
  },
];

export function setupNote(where: SetupWhere): string {
  if (where === "vps") return "You are following the Windows VPS path. Close Remote Desktop with the X.";
  if (where === "metaquotes") return "You are following MT5's built-in VPS path. Upload the EA with that host's tools.";
  return "You are following the Windows PC path. The MT5 phone app can watch, and it cannot run the EA.";
}
