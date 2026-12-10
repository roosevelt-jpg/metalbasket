/** Alt text for setup guide illustrations (session gap fix). */
export const SETUP_ILLUSTRATION_ALT: Record<string, string> = {
  "setup-01-checklist": "Checklist before installing MetalBasket on Windows or a VPS",
  "setup-02-broker-signup": "Opening a PU Prime account through the referral link",
  "setup-03-pc-vs-vps": "Choosing between a local Windows PC and a Windows VPS",
  "setup-04-install-mt5": "Installing MetaTrader 5 from the broker",
  "setup-04b-rdp": "Connecting to a Windows VPS with Remote Desktop",
  "setup-05-login": "Logging into MT5 with the broker login and password",
  "setup-06-symbols": "Adding XAUUSD and XAGUSD in Market Watch",
  "setup-07-options": "Allowing the MetalBasket API URL under Tools, Options, Expert Advisors",
  "setup-08a-data-folder": "Opening the MT5 data folder from File, Open Data Folder",
  "setup-08b-copy": "Copying MetalBasket and MetalLink into MQL5 Experts",
  "setup-08c-navigator": "Finding the experts in the MT5 Navigator",
  "setup-09a-drag": "Dragging MetalBasket onto a gold chart",
  "setup-09b-common": "Allowing Algo Trading on the Common tab",
  "setup-09c-load-preset": "Loading a Balanced or other risk preset",
  "setup-10a-metallink": "Attaching MetalLink on a second chart",
  "setup-10b-pairing-code": "Pasting the pairing code into MetalLink inputs",
  "setup-11-algo-button": "Enabling the Algo Trading toolbar button",
  "setup-12-connected": "Dashboard showing the account as Connected",
  "setup-13-keep-running": "Keeping MT5 open so the EA can keep running",
};

export function illustrationSrc(id: string): string {
  return `/setup/${id}.svg`;
}

export function illustrationAlt(id: string): string {
  return SETUP_ILLUSTRATION_ALT[id] ?? `Setup illustration ${id}`;
}
