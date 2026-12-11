"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Lock, RotateCw, ShieldX } from "lucide-react";
import { useSim } from "@/lib/store";
import type { Block, Page, Tone } from "@/lib/engine/types";

const TONE_CLASS: Record<Tone, string> = {
  info: "bg-sky-50 border-sky-200 text-sky-800",
  success: "bg-emerald-50 border-emerald-200 text-emerald-800",
  warning: "bg-amber-50 border-amber-200 text-amber-800",
  danger: "bg-red-50 border-red-200 text-red-800",
  muted: "bg-slate-50 border-slate-200 text-slate-500",
};

const THEME_ACCENT: Record<string, string> = {
  shop: "bg-sky-600",
  bank: "bg-emerald-700",
  corp: "bg-indigo-600",
  blog: "bg-rose-600",
  admin: "bg-slate-800",
  api: "bg-zinc-700",
  cloud: "bg-cyan-700",
  evil: "bg-red-700",
};

export default function VictimSite() {
  const lab = useSim((s) => s.lab);
  const state = useSim((s) => s.state);
  if (!state || !lab) return null;

  const { status, httpCode, browser } = state;
  const down = status === "down";
  const degraded = status === "degraded";
  const defaced = status === "defaced";
  const page = browser.page;

  return (
    <div className="panel h-full flex flex-col overflow-hidden">
      {/* Barre d'adresse */}
      <div className="titlebar">
        <span
          className={`dot ${down ? "bg-red-500" : degraded ? "bg-amber-400" : defaced ? "bg-purple-500" : "bg-green-500"}`}
        />
        <div className="flex-1 mx-1 px-3 py-1 rounded-md bg-[var(--bg)] border border-[var(--border)] mono text-[11px] text-[var(--muted)] flex items-center gap-1.5 truncate">
          <Lock size={11} className={down ? "text-red-400" : "text-[var(--accent-2)]"} />
          <span className="truncate">{browser.url || "about:blank"}</span>
        </div>
        <span
          className={`mono text-[11px] px-1.5 py-0.5 rounded ${
            httpCode >= 500 ? "text-red-400 bg-red-500/10" : httpCode >= 400 ? "text-amber-300 bg-amber-400/10" : "text-[var(--accent-2)]"
          }`}
        >
          {httpCode}
        </span>
      </div>

      {/* Fenêtre de rendu */}
      <div className="flex-1 relative overflow-hidden bg-white">
        <AnimatePresence mode="wait">
          {down ? (
            <DownScreen key="down" />
          ) : (
            <motion.div
              key="page"
              className="absolute inset-0 overflow-y-auto"
              initial={{ opacity: 0 }}
              animate={{
                opacity: degraded ? [1, 0.5, 1] : 1,
                filter: degraded ? "grayscale(0.4)" : "none",
              }}
              transition={{ duration: degraded ? 1.1 : 0.25, repeat: degraded ? Infinity : 0 }}
            >
              <PageBody page={page} />
              {degraded && (
                <div className="sticky bottom-0 bg-amber-500 text-white text-xs font-medium px-4 py-2 flex items-center gap-2">
                  <AlertTriangle size={14} /> Le site répond très lentement… (latence {state.latencyMs.toLocaleString("fr-FR")} ms)
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function DownScreen() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900 text-slate-100 text-center px-8"
    >
      <motion.div animate={{ scale: [1, 1.04, 1] }} transition={{ duration: 1.4, repeat: Infinity }}>
        <ShieldX size={56} className="text-red-500" />
      </motion.div>
      <div className="text-6xl font-black text-red-500 mt-4">503</div>
      <div className="mt-1 text-lg font-semibold">Service Unavailable</div>
      <p className="mt-3 text-sm text-slate-400 max-w-sm">
        Le serveur est saturé et ne peut plus répondre. Le site est inaccessible pour les visiteurs légitimes.
      </p>
      <div className="mt-5 flex items-center gap-1.5 text-xs text-slate-500">
        <RotateCw size={12} className="animate-spin" /> nouvelle tentative…
      </div>
    </motion.div>
  );
}

function PageBody({ page }: { page: Page }) {
  const accent = THEME_ACCENT[page.theme ?? "corp"] ?? "bg-indigo-600";
  return (
    <div className="text-slate-800">
      {/* Barre de marque */}
      <div className={`${accent} text-white px-5 py-3 flex items-center justify-between`}>
        <span className="font-bold tracking-wide">{page.brand ?? page.title}</span>
        {page.nav && (
          <nav className="flex gap-4 text-sm opacity-90">
            {page.nav.map((n) => (
              <span key={n.href}>{n.label}</span>
            ))}
          </nav>
        )}
        {page.user && <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">{page.user}</span>}
      </div>
      <div className="p-5 space-y-4">
        {page.blocks.map((b, i) => (
          <BlockView key={i} block={b} accent={accent} />
        ))}
      </div>
    </div>
  );
}

function BlockView({ block: b, accent }: { block: Block; accent: string }) {
  switch (b.type) {
    case "hero":
      return (
        <div>
          <h1 className="text-2xl font-black text-slate-900">{b.title}</h1>
          {b.subtitle && <p className="text-slate-500 mt-1">{b.subtitle}</p>}
        </div>
      );
    case "heading":
      return <h2 className="text-lg font-bold text-slate-800 border-b border-slate-200 pb-1">{b.text}</h2>;
    case "text":
      return <p className={`text-sm ${b.tone ? TONE_CLASS[b.tone].split(" ").pop() : "text-slate-600"}`}>{b.text}</p>;
    case "alert":
      return (
        <div className={`text-sm border rounded-lg px-3 py-2 ${TONE_CLASS[b.tone]}`}>
          <strong>{b.title}</strong>
          {b.text ? ` ${b.text}` : ""}
        </div>
      );
    case "cards":
      return (
        <div className="grid grid-cols-3 gap-3">
          {b.items.map((c, i) => (
            <div key={i} className="border border-slate-200 rounded-lg p-3 relative">
              {c.badge && <span className="absolute top-2 right-2 text-[10px] bg-red-500 text-white px-1.5 rounded">{c.badge}</span>}
              <div className="h-16 rounded bg-slate-100 mb-2" />
              <div className="font-semibold text-sm text-slate-800">{c.title}</div>
              <div className="text-sm text-slate-500">{c.text}</div>
            </div>
          ))}
        </div>
      );
    case "form":
      return (
        <form className="border border-slate-200 rounded-lg p-4 space-y-3" onSubmit={(e) => e.preventDefault()}>
          {b.fields.map((f) =>
            f.type === "hidden" ? null : (
              <div key={f.name}>
                <label className="block text-xs font-medium text-slate-600 mb-1">{f.label}</label>
                {f.type === "textarea" ? (
                  <textarea className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm" defaultValue={f.value} rows={3} />
                ) : f.type === "select" ? (
                  <select className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm">
                    {(f.options ?? []).map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={f.type === "password" ? "password" : f.type === "file" ? "file" : "text"}
                    placeholder={f.placeholder}
                    defaultValue={f.value}
                    className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm"
                  />
                )}
              </div>
            ),
          )}
          <button type="submit" className={`${accent} text-white text-sm font-medium px-4 py-1.5 rounded`}>
            {b.submit}
          </button>
          {b.note && <p className="text-xs text-slate-400">{b.note}</p>}
        </form>
      );
    case "table":
      return (
        <div className={`overflow-x-auto rounded-lg border ${b.leak ? "border-red-300" : "border-slate-200"}`}>
          {b.caption && <div className={`px-3 py-1.5 text-xs ${b.leak ? "bg-red-50 text-red-700" : "bg-slate-50 text-slate-500"}`}>{b.caption}</div>}
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-600">
                {b.columns.map((c) => (
                  <th key={c} className="text-left px-3 py-1.5 font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i} className={`border-t border-slate-100 ${b.leak ? "font-mono text-xs text-red-700" : "text-slate-700"}`}>
                  {r.map((c, j) => (
                    <td key={j} className="px-3 py-1.5">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "code":
      return (
        <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 text-xs overflow-x-auto mono">
          {b.title && <div className="text-slate-400 mb-1">{b.title}</div>}
          {b.text}
        </pre>
      );
    case "links":
      return (
        <ul className="list-disc list-inside text-sm text-sky-700">
          {b.items.map((l) => (
            <li key={l.href}>{l.label}</li>
          ))}
        </ul>
      );
    case "comments":
      return (
        <div className="space-y-2">
          {b.items.map((c, i) => (
            <div key={i} className={`text-sm rounded-lg px-3 py-2 ${c.injected ? "bg-red-50 border border-red-200" : "bg-slate-50"}`}>
              <b className="text-slate-800">{c.author}</b> <span className="text-slate-600">{c.text}</span>
            </div>
          ))}
        </div>
      );
    case "profile":
      return (
        <div className={`rounded-lg border p-4 ${b.leak ? "border-red-300 bg-red-50" : "border-slate-200"}`}>
          <h3 className="font-bold text-slate-800">{b.name}</h3>
          <dl className="mt-2 text-sm">
            {b.fields.map((f) => (
              <div key={f.label} className="flex gap-2">
                <dt className="text-slate-500 w-32">{f.label}</dt>
                <dd className={b.leak ? "mono text-red-700" : "text-slate-700"}>{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case "stats":
      return (
        <div className="flex flex-wrap gap-3">
          {b.items.map((s, i) => (
            <div key={i} className="rounded-lg border border-slate-200 px-4 py-2">
              <div className="text-xs text-slate-500">{s.label}</div>
              <div className="text-lg font-bold text-slate-800">{s.value}</div>
            </div>
          ))}
        </div>
      );
    case "popup":
      return (
        <div className="rounded-lg border-2 border-red-400 bg-white shadow-lg p-4">
          <div className="font-bold text-red-600">{b.title}</div>
          <p className="text-sm text-slate-700 mt-1 mono">{b.text}</p>
        </div>
      );
    case "shell":
      return (
        <pre className="bg-black text-green-400 rounded-lg p-3 text-xs overflow-x-auto mono">
          {b.lines.map((l, i) => (
            <div key={i}>
              <span className="text-green-600">{b.prompt}</span> {l}
            </div>
          ))}
        </pre>
      );
    default:
      return null;
  }
}
