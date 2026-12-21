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
      <label className="mt-8 block text-sm text-[var(--text-muted)]">
        Search
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search questions"
          className="mt-2 w-full rounded-md border border-[var(--border)] bg-transparent px-3 py-3 text-[var(--text)]"
        />
      </label>
      {groups.length === 0 ? (
        <p className="mt-10 text-sm text-[var(--text-muted)]">
          No matching questions. <Link href="/support">Contact support</Link>
        </p>
      ) : (
        groups.map((group) => (
          <section key={group.title} className="mt-12">
            <h2 className="text-sm font-medium text-[var(--text-muted)]">{group.title}</h2>
            {group.items.map((item) => (
              <details key={item.question} className="group border-t border-[var(--border)] py-4">
                <summary className="cursor-pointer list-none text-[15px] font-medium">
                  <span className="flex items-start justify-between gap-6">
                    {item.question}
                    <span className="text-[var(--text-muted)] group-open:hidden">+</span>
                    <span className="hidden text-[var(--text-muted)] group-open:inline">–</span>
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-7 text-[var(--text-muted)]">{item.answer}</p>
              </details>
            ))}
          </section>
        ))
      )}
    </>
  );
}
