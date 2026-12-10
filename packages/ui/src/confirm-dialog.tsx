"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import { Button } from "./button.js";

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  consequence,
  confirmLabel = "Confirm",
  destructive = false,
  typeToConfirm,
  stepUpLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  consequence: string;
  confirmLabel?: string;
  destructive?: boolean;
  typeToConfirm?: string;
  stepUpLabel?: string;
  onConfirm: (stepUpCode?: string) => void | Promise<void>;
}) {
  const [typed, setTyped] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const typedOk = !typeToConfirm || typed === typeToConfirm;
  const codeOk = !stepUpLabel || code.trim().length >= 6;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60" />
        <Dialog.Content className="fixed left-1/2 top-1/2 w-[min(440px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)] shadow-lg">
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-[var(--text-muted)]">
            {consequence}
          </Dialog.Description>
          {typeToConfirm ? (
            <label className="mt-4 block text-sm">
              Type <span className="font-mono">{typeToConfirm}</span> to confirm
              <input
                className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
              />
            </label>
          ) : null}
          {stepUpLabel ? (
            <label className="mt-4 block text-sm">
              {stepUpLabel}
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
          ) : null}
          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="ghost" type="button">
                Cancel
              </Button>
            </Dialog.Close>
            <Button
              variant={destructive ? "destructive" : "primary"}
              type="button"
              loading={pending}
              disabled={!typedOk || !codeOk}
              onClick={() => {
                setPending(true);
                Promise.resolve(onConfirm(code || undefined)).finally(() => setPending(false));
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
