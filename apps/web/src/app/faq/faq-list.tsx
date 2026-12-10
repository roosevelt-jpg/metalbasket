"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FAQ } from "@/content/faq";

export function FaqList() {
  const [query, setQuery] = useState("");
  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return FAQ;
    return FAQ.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => item.question.toLowerCase().includes(needle) || item.answer.toLowerCase().includes(needle),
      ),
    })).filter((group) => group.items.length > 0);
  }, [query]);

  return (
    <>
      <label className="mt-6 block text-sm">
        Search
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-3"
        />
      </label>
      {groups.length === 0 ? (
        <p className="mt-8 text-sm text-[var(--text-muted)]">
          No matching questions. <Link href="/support">Contact support</Link>
        </p>
      ) : (
        groups.map((group) => (
          <section key={group.title} className="mt-8">
            <h2 className="text-lg font-semibold">{group.title}</h2>
            {group.items.map((item) => (
              <details key={item.question} className="border-b border-[var(--border)] py-4">
                <summary className="cursor-pointer font-medium">{item.question}</summary>
                <p className="pt-2 text-sm leading-relaxed text-[var(--text-muted)]">{item.answer}</p>
              </details>
            ))}
          </section>
        ))
      )}
    </>
  );
}
