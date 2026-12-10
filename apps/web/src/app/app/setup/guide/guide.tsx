"use client";

import Link from "next/link";
import { useState } from "react";
import { illustrationAlt, illustrationSrc } from "@/content/setup/illustrations";
import type { SetupStep, SetupWhere } from "@/content/setup/steps";
import { setupNote } from "@/content/setup/steps";
import { completeSetupStep, requestSetupEmail } from "@/server/setup-actions";

export function SetupGuide({
  steps,
  doneKeys,
  currentKey,
  where,
}: {
  steps: SetupStep[];
  doneKeys: string[];
  currentKey: string;
  where: SetupWhere;
}) {
  const current = steps.find((step) => step.key === currentKey) ?? steps[0];
  const index = steps.findIndex((step) => step.key === current?.key);
  const [message, setMessage] = useState<string | null>(null);
  if (!current) return null;
  const done = doneKeys.includes(current.key);
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[260px_minmax(0,1fr)_280px]">
      <aside className="hidden lg:block">
        <p className="mb-3 text-sm">{doneKeys.length} of {steps.length} done</p>
        <ol className="space-y-2 text-sm">
          {steps.map((step, stepIndex) => (
            <li key={step.key}>
              <Link href={`/app/setup/guide?step=${step.key}&where=${where}`} className={step.key === current.key ? "font-medium" : "text-[var(--text-muted)]"}>
                {stepIndex + 1}. {step.title}
              </Link>
            </li>
          ))}
        </ol>
      </aside>
      <article>
        <p className="text-sm text-[var(--text-muted)] lg:hidden">Step {index + 1} of {steps.length}</p>
        <p className="mt-2 text-sm">{setupNote(where)}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <Link href={`/app/setup/guide?step=${current.key}&where=pc`}>My Windows PC</Link>
          <Link href={`/app/setup/guide?step=${current.key}&where=vps`}>A Windows VPS</Link>
          <Link href={`/app/setup/guide?step=${current.key}&where=metaquotes`}>MT5 built-in VPS</Link>
        </div>
        <h1 className="mt-4 text-2xl font-semibold">{current.title}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{current.why}</p>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">
          {current.instructions.map((line) => <li key={line}>{line}</li>)}
        </ol>
        {current.copy?.map((item) => (
          <p key={item.label} className="mt-3 text-sm">{item.label}: <code>{item.value}</code></p>
        ))}
        <div className="mt-4 grid gap-3">
          {current.illustrations.map((id) => (
            <figure key={id} className="overflow-hidden rounded-[10px] border border-[var(--border)]">
              {/* Schematic SVG stand-ins until real MT5 screenshots are captured on Windows. */}
              <img src={illustrationSrc(id)} alt={illustrationAlt(id)} className="h-auto w-full" width={960} height={600} />
              <figcaption className="px-3 py-2 text-xs text-[var(--text-muted)]">
                Schematic for {current.title}. Capture a real MT5 screenshot on Windows to replace this asset.
              </figcaption>
            </figure>
          ))}
        </div>
        <form
          className="mt-4"
          action={async () => {
            const result = await completeSetupStep(current.key);
            setMessage(result.error ?? "Saved.");
          }}
        >
          <button className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">
            {done ? "Saved" : "Done, next step"}
          </button>
        </form>
        {index + 1 < steps.length ? (
          <p className="mt-3 text-sm">
            <Link href={`/app/setup/guide?step=${steps[index + 1]?.key}&where=${where}`}>Next</Link>
          </p>
        ) : null}
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
        <details className="mt-6 lg:hidden">
          <summary>Something different on your screen?</summary>
          <Trouble step={current} onEmail={setMessage} />
        </details>
      </article>
      <aside className="hidden lg:block">
        <h2 className="font-medium">Something different on your screen?</h2>
        <Trouble step={current} onEmail={setMessage} />
      </aside>
    </div>
  );
}

function Trouble({ step, onEmail }: { step: SetupStep; onEmail: (value: string) => void }) {
  return (
    <div className="mt-3 text-sm">
      {step.troubleshooting.length === 0 ? <p className="text-[var(--text-muted)]">No extra notes for this step.</p> : null}
      <ul className="list-disc space-y-2 pl-5">
        {step.troubleshooting.map((item) => <li key={item}>{item}</li>)}
      </ul>
      <button
        type="button"
        className="mt-4 min-h-11 underline"
        onClick={async () => {
          await requestSetupEmail(step.key);
          onEmail("The guide link was written to the server log. This environment uses the console mail transport.");
        }}
      >
        Email me this guide
      </button>
      <p className="mt-3"><Link href="/support">Contact support</Link></p>
    </div>
  );
}
