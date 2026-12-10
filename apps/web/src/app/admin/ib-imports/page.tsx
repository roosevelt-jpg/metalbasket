import { uploadIbCsv } from "@/server/admin-actions";
import { prisma } from "@metalbasket/db";

export default async function IbImportsPage() {
  const imports = await prisma.ibClientImport.findMany({ orderBy: { createdAt: "desc" }, take: 20 });
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">IB client imports</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">
        Upload a PU Prime client list. The file is parsed on the server and matched to pending MT5 logins. It is not published.
      </p>
      <form action={uploadIbCsv} className="mt-6 space-y-3 text-sm">
        <label className="block">CSV<input type="file" name="file" accept=".csv,text/csv" required className="mt-1 block" /></label>
        <label className="block">Login column<input name="loginColumn" defaultValue="login" className="mt-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2" /></label>
        <label className="block">Server column<input name="serverColumn" defaultValue="server" className="mt-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2" /></label>
        <button className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-[var(--on-primary)]" type="submit">Import</button>
      </form>
      <ul className="mt-8 space-y-2 text-sm">
        {imports.map((row) => (
          <li key={row.id}>{row.fileName}: {row.matchedCount} matched of {row.rowCount}</li>
        ))}
      </ul>
    </main>
  );
}
