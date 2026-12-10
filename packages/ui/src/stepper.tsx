export function Stepper({
  steps,
  current,
  vertical = false,
}: {
  steps: { id: string; label: string }[];
  current: number;
  vertical?: boolean;
}) {
  return (
    <ol className={vertical ? "flex flex-col gap-3" : "flex gap-3 overflow-x-auto"}>
      {steps.map((step, index) => {
        const state = index < current ? "Done" : index === current ? "Current" : "Locked";
        return (
          <li key={step.id} className="min-w-0 text-sm" aria-current={index === current ? "step" : undefined}>
            <div className="text-xs text-[var(--text-muted)]">
              {index + 1}. {state}
            </div>
            <div className={index === current ? "font-medium" : "text-[var(--text-muted)]"}>{step.label}</div>
          </li>
        );
      })}
    </ol>
  );
}
