import { readFile } from "node:fs/promises";
import path from "node:path";
import { PublicFooter, PublicHeader } from "@/components/landing/chrome";

export async function LegalDocument({ name }: { name: "terms" | "privacy" | "risk" }) {
  const version = "2026-12-10";
  const file = path.join(process.cwd(), "content", "legal", name, `${version}.md`);
  const markdown = await readFile(file, "utf8");
  const blocks = markdown.trim().split(/\n\n+/);
  const headings = blocks
    .filter((block) => block.startsWith("## "))
    .map((block) => block.replace(/^## /, ""));
  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <PublicHeader />
      <main className="mx-auto grid max-w-[1120px] gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_220px]">
        <article className="max-w-3xl">
          <p className="text-xs text-[var(--text-muted)]">Version {version}. This is the version stored on consent records.</p>
          {blocks.map((block) => {
            if (block.startsWith("# ")) return <h1 key={block} className="mt-4 text-4xl font-semibold tracking-tight">{block.slice(2)}</h1>;
            if (block.startsWith("## ")) {
              const title = block.slice(3);
              const id = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
              return <h2 id={id} key={block} className="mt-10 scroll-mt-24 text-xl font-semibold">{title}</h2>;
            }
            return <p key={block} className="mt-3 text-[15px] leading-7 text-[var(--text-muted)]">{block}</p>;
          })}
        </article>
        <nav className="hidden lg:block" aria-label="On this page">
          <div className="sticky top-24 text-sm">
            <p className="mb-3 text-[12px] text-[var(--text-muted)]">On this page</p>
            {headings.map((title) => (
              <a key={title} className="mb-2 block text-[var(--text-muted)] no-underline hover:text-[var(--text)]" href={`#${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                {title}
              </a>
            ))}
          </div>
        </nav>
        <details className="lg:hidden">
          <summary className="cursor-pointer text-sm">On this page</summary>
          {headings.map((title) => (
            <a key={title} className="mt-2 block text-sm" href={`#${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
              {title}
            </a>
          ))}
        </details>
      </main>
      <PublicFooter />
    </div>
  );
}
