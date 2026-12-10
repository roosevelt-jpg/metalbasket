export type FaqGroup = { title: string; items: { question: string; answer: string }[] };

export const FAQ: FaqGroup[] = [
  {
    title: "Getting started",
    items: [
      {
        question: "Is it really free?",
        answer:
          "A PU Prime account opened through our referral link can unlock the software with no fee from us. We are paid a volume rebate by the broker. If you keep your own broker, access is a one-time fee, 50 US dollars by default, by card or USDT. Neither path is a promise of profit.",
      },
      {
        question: "Do I need a Windows PC?",
        answer: "The EA needs desktop MT5 on Windows or a VPS. The MT5 phone app cannot run EAs. You can watch the account from your phone.",
      },
      {
        question: "How do I sign in?",
        answer: "Use the email link we send. Google sign-in works only after a real client id is configured. Admins also enter a six-digit authenticator code.",
      },
    ],
  },
  {
    title: "PU Prime and referral",
    items: [
      {
        question: "What if I already have a PU Prime account?",
        answer: "Accounts not opened through our link cannot be verified on the free path. Contact support and we will tell you the options, including the paid path for your own broker.",
      },
      {
        question: "How are you paid?",
        answer:
          "We receive a rebate from PU Prime based on your trading volume when you open an account through our link. The EA is not tuned to trade more often to raise that rebate.",
      },
    ],
  },
  {
    title: "The EA",
    items: [
      {
        question: "What does the bot do?",
        answer:
          "It trades gold and silver in baskets on your own MT5 account, closes a basket at its target or stop, cools down, and waits for a fresh signal. It stands aside around high-impact news and when the market is closed.",
      },
      {
        question: "Can you access my money?",
        answer:
          "No. On the self-install plan we never receive your MT5 password and cannot deposit, withdraw or place trades from our servers. Pause only stops new entries. The hosted plan is switched off.",
      },
    ],
  },
  {
    title: "Risk and safety",
    items: [
      {
        question: "Can I lose money?",
        answer: "Yes. Trading gold and silver with leverage can lose money quickly. The limits reduce risk; they do not remove it.",
      },
      {
        question: "When can I trade live?",
        answer: "After the configured demo period, default 14 days of telemetry, plus a fresh risk acceptance and a confirmation phrase. You still enable live trading inside MT5.",
      },
    ],
  },
  {
    title: "Data and privacy",
    items: [
      {
        question: "What telemetry do you store?",
        answer: "Account balance, equity, open bot positions, basket events and EA state, so your dashboard can show them. Snapshots are kept for 30 days.",
      },
    ],
  },
  {
    title: "Support",
    items: [
      {
        question: "How do I get help?",
        answer: "Sign in and open a ticket from Support. Include the step you are stuck on. Do not paste an MT5 password into a ticket.",
      },
    ],
  },
];
