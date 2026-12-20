"use client";

import { useState } from "react";

type Pair = [string, number];
type Entry = {
  at: string; scenario: string; risk: string; flags: string[]; phrases: string[];
  emails: string[]; phones: string[]; links: string[]; company?: string; senderName?: string;
};
type Intel = {
  months: string[]; scenarios: Pair[]; redFlags: Pair[]; domains: Pair[];
  shared: { total: number; emails: Pair[]; phones: Pair[]; domains: Pair[]; companies: Pair[]; names: Pair[]; recent: Entry[] };
};

function Table({ title, rows }: { title: string; rows: Pair[] }) {
  return (
    <section className="rounded-xl border border-ink/10 bg-white/70 p-4">
      <h2 className="text-sm font-medium text-ink">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-xs text-ink/50">Nothing yet.</p>
      ) : (
        <table className="mt-2 w-full text-xs">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-t border-ink/5">
                <td className="break-all py-1 pr-2 text-ink/80">{k}</td>
                <td className="py-1 text-right tabular-nums text-ink">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function toCsv(rows: Entry[]): string {
  const cols = ["at", "scenario", "risk", "senderName", "company", "emails", "phones", "links", "flags", "phrases"] as const;
  const esc = (v: unknown) => `"${(Array.isArray(v) ? v.join(" | ") : String(v ?? "")).replace(/"/g, '""')}"`;
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

export default function IntelView() {
  const [token, setToken] = useState("");
  const [months, setMonths] = useState(3);
  const [data, setData] = useState<Intel | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load(e?: React.FormEvent) {
    e?.preventDefault();
    setErr(null);
    const res = await fetch(`/api/intel?months=${months}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      setData(null);
      setErr(res.status === 401 ? "Wrong token." : `Couldn't load (${res.status}).`);
      return;
    }
    setData(await res.json());
  }

  function download() {
    if (!data) return;
    const url = URL.createObjectURL(new Blob([toCsv(data.shared.recent)], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "scamscan-shared-reports.csv" });
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mt-6 space-y-6">
      <form onSubmit={load} className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-ink/70">
          Stats token
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)}
            className="mt-1 block w-72 rounded-md border border-ink/15 bg-white px-2 py-1.5 text-sm" autoComplete="off" />
        </label>
        <label className="text-xs text-ink/70">
          Months
          <select value={months} onChange={(e) => setMonths(Number(e.target.value))}
            className="mt-1 block rounded-md border border-ink/15 bg-white px-2 py-1.5 text-sm">
            {[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
        <button className="rounded-md bg-accent px-3 py-1.5 text-sm text-white">Load</button>
        {err && <p className="text-sm text-red-700">{err}</p>}
      </form>

      {data && (
        <>
          <p className="text-xs text-ink/60">Months: {data.months.join(", ")}</p>
          <h2 className="text-lg text-ink">Anonymous patterns (risky scans)</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Table title="Scam type : verdict" rows={data.scenarios} />
            <Table title="Red flags" rows={data.redFlags} />
            <Table title="Domains in risky messages" rows={data.domains} />
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-lg text-ink">Shared by users ({data.shared.total})</h2>
            {data.shared.recent.length > 0 && (
              <button onClick={download} className="rounded-md border border-ink/15 px-3 py-1.5 text-sm">Download CSV</button>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <Table title="Email addresses" rows={data.shared.emails} />
            <Table title="Phone numbers" rows={data.shared.phones} />
            <Table title="Websites" rows={data.shared.domains} />
            <Table title="Companies claimed" rows={data.shared.companies} />
            <Table title="Names used" rows={data.shared.names} />
          </div>
          <section className="rounded-xl border border-ink/10 bg-white/70 p-4">
            <h2 className="text-sm font-medium text-ink">Latest shared reports</h2>
            {data.shared.recent.length === 0 && <p className="mt-2 text-xs text-ink/50">Nothing yet.</p>}
            <ul className="mt-2 space-y-3 text-xs">
              {data.shared.recent.map((r, i) => (
                <li key={i} className="border-t border-ink/5 pt-2">
                  <div className="text-ink/60">{r.at.slice(0, 16).replace("T", " ")} · {r.scenario} · {r.risk}</div>
                  <div className="break-all text-ink">
                    {[r.senderName, r.company, ...r.emails, ...r.phones, ...r.links].filter(Boolean).join(" · ")}
                  </div>
                  {r.phrases.length > 0 && <div className="text-ink/70">Phrases: {r.phrases.map((p) => `“${p}”`).join(", ")}</div>}
                  <div className="text-ink/50">Flags: {r.flags.join(", ")}</div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
