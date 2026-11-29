import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft, ArrowRight, Bell, CalendarDays, Check, ChevronDown, ChevronRight, ClipboardList, Coins, Flag, Handshake,
  HandHeart, Home, Inbox, LayoutGrid, ListChecks, Mail, MapPin, Menu, MessageSquare, Mic2, MoreVertical, PanelLeft, Pencil, Plus,
  PoundSterling, Search, SlidersHorizontal, Target, Trash2, Users, X,
} from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PANELS, breakEven, buildTodos, health, pendingCount, spend, type Event, type Health, type PanelId } from "@/lib/event";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LumaImport } from "./LumaImport";
import { EventbriteImport } from "./EventbriteImport";
import { DoorCheckinStrip } from "./DoorCheckinStrip";

const ICONS: Record<PanelId, React.ComponentType<{ className?: string }>> = {
  overview: LayoutGrid, goals: Target, money: Coins, venue: MapPin, sponsors: Handshake, volunteers: HandHeart, programme: Mic2, todo: ListChecks,
};
const gbp = (n: number | null | undefined) => (n == null ? "Open" : `£${n.toLocaleString("en-GB")}`);
const fmtDate = (d: string) => {
  const t = new Date(d + "T12:00:00");
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(+t) ? t.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : d || "Open";
};
const daysTo = (d?: string) => {
  if (!d) return null;
  const n = Math.ceil((+new Date(d + "T12:00:00") - Date.now()) / 864e5);
  return isNaN(n) ? null : n;
};
const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

type Tone = "good" | "warn" | "bad" | "info" | "neutral" | "accent";
const TONE: Record<Tone, string> = {
  good: "bg-success-soft text-success",
  warn: "bg-warning-soft text-warning",
  bad: "bg-danger-soft text-destructive",
  info: "bg-info-soft text-chart-2",
  accent: "bg-accent text-accent-foreground",
  neutral: "bg-track text-muted-foreground",
};
const DOT: Record<Tone, string> = { good: "bg-success", warn: "bg-warning", bad: "bg-destructive", info: "bg-chart-2", accent: "bg-primary", neutral: "bg-muted-foreground" };
const Pill = ({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium", TONE[tone], className)}>{children}</span>
);
const hTone = (h: Health): Tone => (h === "good" ? "good" : h === "warn" ? "warn" : "neutral");
const hLabel = (h: Health) => (h === "good" ? "On track" : h === "warn" ? "Needs attention" : "Not started");
const AV = ["bg-accent text-accent-foreground", "bg-success-soft text-success", "bg-info-soft text-chart-2", "bg-violet-1 text-violet-3", "bg-warning-soft text-warning"];
const Avatar = ({ name, i = 0, size = "h-7 w-7" }: { name: string; i?: number; size?: string }) => (
  <span className={cn("grid shrink-0 place-items-center rounded-full text-[10px] font-semibold", size, AV[i % AV.length])}>{initials(name)}</span>
);

function Card({ label, value, delta, action, children, className }: { label?: string; value?: React.ReactNode; delta?: React.ReactNode; action?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl bg-card p-4 shadow-card", className)}>
      {(label || action) && (
        <div className="flex items-start justify-between gap-3 px-1">
          <div>
            {label && <div className="text-sm text-muted-foreground">{label}</div>}
            {value != null && <div className="mt-0.5 flex items-center gap-2 text-2xl font-medium tracking-tight">{value}{delta}</div>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
const Tile = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("rounded-xl bg-background p-3", className)}>{children}</div>
);

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: T[]; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-0.5 text-sm">
      {options.map((o) => (
        <button key={o} onClick={() => onChange(o)} className={cn("rounded-lg px-2.5 py-1", value === o ? "bg-background font-medium shadow-card" : "text-muted-foreground hover:text-foreground")}>{o}</button>
      ))}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, delta, onClick }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode; delta?: React.ReactNode; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={cn("rounded-2xl bg-card p-5 text-left shadow-card", onClick && "transition hover:-translate-y-0.5")}>
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-background shadow-card"><Icon className="h-4 w-4" /></span>
      <div className="mt-6 text-sm text-muted-foreground">{label}</div>
      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-2xl font-medium tracking-tight">{value}{delta}</div>
    </Tag>
  );
}

function Empty({ icon: Icon = Inbox, title, text }: { icon?: React.ComponentType<{ className?: string }>; title: string; text: string }) {
  return (
    <div className="m-4 flex flex-col items-center rounded-xl border border-dashed border-border bg-background px-6 py-10 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-accent text-accent-foreground"><Icon className="h-5 w-5" /></span>
      <div className="mt-3 text-sm font-semibold">{title}</div>
      <p className="mt-1 max-w-xs text-xs text-muted-foreground">{text}</p>
    </div>
  );
}

/* Customer style table: title + count, filter dropdowns, search, checkbox selection, sorting, row actions, pagination */
type Col<T> = { key: string; label: string; render: (r: T) => React.ReactNode; sort?: (r: T) => number | string; align?: "right" };
function DataTable<T>({ title, noun, rows, cols, search, facet, empty, rowKey, actions, pageSize = 6 }: {
  title: string; noun: string; rows: T[]; cols: Col<T>[]; search: (r: T) => string; facet?: { label: string; get: (r: T) => string };
  empty: React.ReactNode; rowKey: (r: T) => string; actions?: (r: T) => React.ReactNode; pageSize?: number;
}) {
  const [q, setQ] = useState("");
  const [f, setF] = useState("");
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 } | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const facets = facet ? [...new Set(rows.map(facet.get))] : [];
  const shown = useMemo(() => {
    let r = rows.filter((x) => (!q || search(x).toLowerCase().includes(q.toLowerCase())) && (!f || facet?.get(x) === f));
    const c = sort && cols.find((c) => c.key === sort.k);
    if (c?.sort) r = [...r].sort((a, b) => (c.sort!(a) > c.sort!(b) ? 1 : -1) * sort!.dir);
    return r;
  }, [rows, q, f, sort, cols, search, facet]);
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const slice = shown.slice(page * pageSize, page * pageSize + pageSize);
  const all = slice.length > 0 && slice.every((r) => sel.includes(rowKey(r)));

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-background shadow-card">
      <div className="flex flex-wrap items-center gap-2 p-4">
        <div className="mr-auto">
          <div className="text-sm text-muted-foreground">{title}</div>
          <div className="text-sm font-medium">{sel.length ? `${sel.length} selected` : `${shown.length} ${noun}`}</div>
        </div>
        {facet && (
          <label className="relative">
            <select value={f} onChange={(e) => { setF(e.target.value); setPage(0); }} className="appearance-none rounded-lg border border-border bg-background py-1.5 pl-3 pr-8 text-sm outline-none focus:border-primary">
              <option value="">All {facet.label}</option>
              {facets.map((x) => <option key={x}>{x}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          </label>
        )}
        <label className="flex items-center gap-2 rounded-lg bg-card px-3 py-1.5 text-sm focus-within:ring-2 focus-within:ring-primary/30">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Search" className="w-32 bg-transparent outline-none" />
        </label>
      </div>
      {!rows.length ? empty : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-border bg-card text-left text-muted-foreground">
                <th className="w-10 py-2.5 pl-4">
                  <input type="checkbox" aria-label="Select all" checked={all} onChange={() => setSel(all ? [] : slice.map(rowKey))} className="h-4 w-4 accent-primary" />
                </th>
                {cols.map((c) => (
                  <th key={c.key} className={cn("px-3 py-2.5 font-normal", c.align === "right" && "text-right")}>
                    {c.sort ? (
                      <button onClick={() => setSort((s) => ({ k: c.key, dir: s?.k === c.key && s.dir === 1 ? -1 : 1 }))} className="inline-flex items-center gap-1 hover:text-foreground">
                        {c.label} <ChevronDown className={cn("h-3.5 w-3.5 transition", sort?.k === c.key && "text-primary", sort?.k === c.key && sort.dir === -1 && "rotate-180")} />
                      </button>
                    ) : c.label}
                  </th>
                ))}
                {actions && <th className="px-4 py-2.5 text-right font-normal">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {slice.map((r) => {
                const k = rowKey(r);
                const on = sel.includes(k);
                return (
                  <tr key={k} className={cn("border-b border-border transition-colors last:border-0 hover:bg-card", on && "bg-accent/40")}>
                    <td className="py-3 pl-4"><input type="checkbox" aria-label={`Select ${k}`} checked={on} onChange={() => setSel((s) => (on ? s.filter((x) => x !== k) : [...s, k]))} className="h-4 w-4 accent-primary" /></td>
                    {cols.map((c) => <td key={c.key} className={cn("px-3 py-3", c.align === "right" && "text-right tabular-nums")}>{c.render(r)}</td>)}
                    {actions && <td className="px-4 py-3"><div className="flex justify-end gap-1.5">{actions(r)}</div></td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!shown.length && <p className="px-5 py-8 text-center text-sm text-muted-foreground">Nothing matches your filters.</p>}
          <div className="flex items-center justify-between border-t border-border p-3">
            <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-sm disabled:opacity-40"><ArrowLeft className="h-3.5 w-3.5" /> Previous</button>
            <div className="flex gap-1">
              {Array.from({ length: pages }, (_, i) => (
                <button key={i} onClick={() => setPage(i)} className={cn("h-7 w-7 rounded-lg text-sm", page === i ? "border border-border font-medium shadow-card" : "text-muted-foreground")}>{i + 1}</button>
              ))}
            </div>
            <button disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-sm disabled:opacity-40">Next <ArrowRight className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      )}
    </section>
  );
}
const IconBtn = ({ label, onClick, children }: { label: string; onClick?: () => void; children: React.ReactNode }) => (
  <button aria-label={label} title={label} onClick={onClick} className="grid h-7 w-7 place-items-center rounded-lg border border-border text-muted-foreground hover:border-primary hover:text-primary">{children}</button>
);

type Props = { event: Event; setEvent: (fn: (e: Event) => Event) => void };

export function OpsDashboard({ event, setEvent }: Props) {
  const [panel, setPanel] = useState<PanelId>("overview");
  const [review, setReview] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [q, setQ] = useState("");
  const pending = pendingCount(event);
  const todoCount = buildTodos(event).filter((t) => !t.done).length;
  const go = (p: PanelId) => { setPanel(p); setDrawer(false); };
  const label = PANELS.find((p) => p.id === panel)?.label ?? "";

  const nav = (compact: boolean) => (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center gap-2 pb-3", compact && "flex-col")}>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">R</span>
        {!compact && <span className="flex-1 truncate font-medium">{event.name || "Ripple"}</span>}
        <button aria-label={compact ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed((c) => !c)} className="hidden rounded-md p-1 text-muted-foreground hover:text-foreground lg:block">
          <PanelLeft className="h-4 w-4" />
        </button>
      </div>
      {!compact && (
        <label className="mb-3 flex items-center gap-2 rounded-xl bg-track px-3 py-2 text-sm text-muted-foreground">
          <Search className="h-4 w-4" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Quick search" className="w-full bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
            onKeyDown={(e) => { if (e.key === "Enter") { const p = PANELS.find((p) => p.label.toLowerCase().includes(q.toLowerCase())); if (p) { go(p.id); setQ(""); } } }} />
        </label>
      )}
      <div className="flex-1 space-y-0.5">
        {PANELS.filter((p) => !q || p.label.toLowerCase().includes(q.toLowerCase())).map((p) => {
          const Icon = ICONS[p.id];
          const on = panel === p.id;
          const badge = p.id === "overview" ? pending : p.id === "todo" ? todoCount : null;
          return (
            <button key={p.id} title={p.label} onClick={() => go(p.id)}
              className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors", compact && "justify-center px-0",
                on ? "bg-primary text-primary-foreground shadow-card" : "text-sidebar-foreground hover:bg-track")}>
              <Icon className="h-4 w-4 shrink-0" />
              {!compact && <span className="flex-1 text-left">{p.label}</span>}
              {!compact && badge != null && badge > 0 && <span className={cn("rounded-md px-1.5 text-xs", on ? "bg-primary-foreground/20" : "bg-track")}>{badge}</span>}
              {!compact && badge == null && <span className={cn("h-1.5 w-1.5 rounded-full", { good: "bg-success", warn: "bg-warning", empty: "bg-border" }[health(event, p.id)])} />}
            </button>
          );
        })}
      </div>
      <Link to="/onboarding" className={cn("mt-4 flex items-center gap-3 rounded-xl bg-background px-3 py-2.5 text-sm shadow-card hover:text-primary", compact && "justify-center px-0")}>
        <MessageSquare className="h-4 w-4 shrink-0" />{!compact && "Talk to your event"}
      </Link>
    </div>
  );

  const statusTone: Record<Event["status"], Tone> = { Draft: "neutral", Ready: "info", Live: "good" };

  return (
    <div className="min-h-dvh bg-background lg:flex">
      <aside className={cn("sticky top-0 hidden h-dvh shrink-0 p-3 transition-[width] lg:block", collapsed ? "w-20" : "w-72")}>
        <div className="h-full rounded-2xl border border-border bg-sidebar p-3 shadow-card">{nav(collapsed)}</div>
      </aside>

      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetContent side="left" className="w-72 bg-sidebar p-4">
          <SheetHeader className="sr-only"><SheetTitle>Panels</SheetTitle><SheetDescription>Choose a panel</SheetDescription></SheetHeader>
          {nav(false)}
        </SheetContent>
      </Sheet>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 bg-background/90 px-4 pb-3 pt-4 backdrop-blur sm:px-8">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <button aria-label="Open menu" onClick={() => setDrawer(true)} className="mr-1 rounded-lg border border-border p-1.5 lg:hidden"><Menu className="h-4 w-4" /></button>
            <span className="grid h-4 w-4 place-items-center rounded-full bg-accent text-[9px] font-semibold text-accent-foreground">R</span> Ripple
            <ChevronRight className="h-3 w-3" />
            <span className="max-w-32 truncate">{event.name}</span>
            <ChevronRight className="h-3 w-3" />
            <Home className="h-3 w-3" /><span className="text-foreground">{label}</span>
          </nav>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="mr-1 truncate text-xl font-medium">{panel === "overview" ? event.name || "Your event" : label}</h1>
            <label className="relative">
              <select aria-label="Status" value={event.status} onChange={(e) => setEvent((ev) => ({ ...ev, status: e.target.value as Event["status"] }))}
                className={cn("appearance-none rounded-md py-0.5 pl-2 pr-6 text-xs font-medium outline-none", TONE[statusTone[event.status]])}>
                {["Draft", "Ready", "Live"].map((s) => <option key={s}>{s}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2" />
            </label>
            <div className="ml-auto flex items-center gap-2">
              <button aria-label="Notifications" onClick={() => setReview(true)} className="relative grid h-9 w-9 place-items-center rounded-xl border border-border bg-background shadow-card">
                <Bell className="h-4 w-4" />
                {pending > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">{pending}</span>}
              </button>
              <button onClick={() => go("todo")} className="hidden items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-sm shadow-card sm:flex">
                <SlidersHorizontal className="h-4 w-4" /> To do
              </button>
              <button onClick={() => setReview(true)} className="flex items-center gap-2 rounded-xl bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground shadow-card hover:opacity-90">
                <Check className="h-4 w-4" /> Approve{pending > 0 && <span className="rounded-md bg-primary-foreground/20 px-1.5 text-xs">{pending}</span>}
              </button>
            </div>
          </div>
        </header>

        <main key={panel} className="animate-rise mx-auto max-w-[1180px] px-4 pb-10 pt-2 sm:px-8">
          <PanelBody panel={panel} event={event} setEvent={setEvent} go={go} openReview={() => setReview(true)} />
        </main>
      </div>

      <Sheet open={review} onOpenChange={setReview}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Review before anything goes out</SheetTitle>
            <SheetDescription>Nothing is sent or spent until you approve it.</SheetDescription>
          </SheetHeader>
          <div className="space-y-3 px-4 pb-6">
            {event.actions.map((a) => (
              <div key={a.id} className="rounded-2xl bg-card p-4 shadow-card">
                <div className="flex items-start gap-3">
                  <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", a.kind === "email" ? TONE.info : TONE.accent)}>
                    {a.kind === "email" ? <Mail className="h-4 w-4" /> : <PoundSterling className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{a.title}</div>
                    <div className="text-xs text-muted-foreground">{a.kind === "email" ? `To ${a.to}` : gbp(a.amount)}</div>
                  </div>
                  <Pill tone={a.status === "draft" ? "warn" : "good"}>{a.status === "draft" ? "Draft" : "Approved"}</Pill>
                </div>
                <p className="mt-3 rounded-xl bg-background p-3 text-sm text-muted-foreground">{a.body}</p>
                <div className="mt-3">
                  {a.status === "draft" ? (
                    <button onClick={() => setEvent((e) => ({ ...e, actions: e.actions.map((x) => (x.id === a.id ? { ...x, status: "approved" } : x)) }))}
                      className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"><Check className="h-3.5 w-3.5" /> Approve</button>
                  ) : (
                    <button onClick={() => setEvent((e) => ({ ...e, actions: e.actions.map((x) => (x.id === a.id ? { ...x, status: "draft" } : x)) }))}
                      className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs">Undo</button>
                  )}
                </div>
              </div>
            ))}
            {pending > 1 && (
              <button onClick={() => setEvent((e) => ({ ...e, actions: e.actions.map((x) => ({ ...x, status: x.status === "draft" ? "approved" : x.status })) }))}
                className="w-full rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground">Approve all {pending}</button>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

const tip = { contentStyle: { borderRadius: 10, border: "1px solid var(--border)", fontSize: 12, boxShadow: "var(--shadow-card)" } };
const axis = { tickLine: false, axisLine: false, fontSize: 12, stroke: "var(--muted-foreground)" } as const;

/** Sample sales curve so the chart is not blank: deterministic, ends near the target. */
function salesSeries(target: number, period: "Weekly" | "Monthly" | "Total") {
  const n = period === "Weekly" ? 7 : period === "Monthly" ? 8 : 12;
  const labels = period === "Weekly" ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : period === "Monthly" ? ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8"] : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const scale = period === "Weekly" ? 0.12 : period === "Monthly" ? 0.45 : 0.62;
  return labels.slice(0, n).map((l, i) => ({ name: l, v: Math.round(target * scale * ((i + 1) / n) * (0.85 + 0.25 * Math.abs(Math.sin(i * 1.7)))) }));
}

function PanelBody({ panel, event: e, setEvent, go, openReview }: Props & { panel: PanelId; go: (p: PanelId) => void; openReview: () => void }) {
  const [period, setPeriod] = useState<"Weekly" | "Monthly" | "Total">("Monthly");
  const [contact, setContact] = useState(0);
  const spent = spend(e);
  const budget = e.money.budget ?? 0;
  const drafts = (p: PanelId) => <Drafts list={e.actions.filter((a) => a.panel === p)} openReview={openReview} />;
  const approve = (id: string) => setEvent((ev) => ({ ...ev, actions: ev.actions.map((x) => (x.id === id ? { ...x, status: "approved" } : x)) }));

  if (panel === "overview") {
    const dd = daysTo(e.nextDeadline?.date);
    const de = daysTo(e.date);
    const pct = budget ? Math.round((spent / budget) * 100) : 0;
    const filled = e.volunteers.roles.reduce((s, r) => s + r.filled, 0);
    const needed = e.volunteers.roles.reduce((s, r) => s + r.needed, 0);
    const be = breakEven(e);
    const sales = salesSeries(e.headcount ?? 100, period);
    const sold = sales[sales.length - 1]?.v ?? 0;
    const contacts = [
      ...e.sponsors.prospects.map((p) => ({ name: p.contact, sub: p.company, tag: `${p.tier} sponsor` })),
      { name: "Venue manager", sub: e.venue.selected ?? e.venue.shortlist[0]?.name ?? "Venue", tag: "Venue" },
      { name: "Host lead", sub: "Volunteers", tag: "Hosts" },
    ];
    const page = contacts.slice(contact * 4, contact * 4 + 4);
    const spendBars = e.money.costs.map((c) => ({ name: c.label, v: c.amount, track: Math.max(budget * 0.5, c.amount) }));
    const panels = PANELS.filter((p) => p.id !== "overview" && p.id !== "todo");
    const ready = panels.filter((p) => health(e, p.id) === "good").length;

    return (
      <div className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card label="Key contacts" value={contacts.length} action={<button onClick={() => go("sponsors")} className="flex items-center gap-1 text-sm">Sponsors <ChevronDown className="h-4 w-4" /></button>}>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {page.map((c, i) => (
                <Tile key={c.name + i}>
                  <div className="flex items-center gap-2.5">
                    <Avatar name={c.name} i={i + contact} size="h-9 w-9" />
                    <div className="min-w-0"><div className="truncate text-sm font-medium">{c.name}</div><div className="truncate text-xs text-muted-foreground">{c.sub}</div></div>
                  </div>
                  <div className="mt-2.5 rounded-md bg-card py-1 text-center text-xs text-muted-foreground">{c.tag}</div>
                </Tile>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button disabled={contact === 0} onClick={() => setContact((c) => c - 1)} className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background py-1.5 text-sm disabled:opacity-40"><ArrowLeft className="h-4 w-4" /> Previous</button>
              <button disabled={(contact + 1) * 4 >= contacts.length} onClick={() => setContact((c) => c + 1)} className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background py-1.5 text-sm disabled:opacity-40">Next <ArrowRight className="h-4 w-4" /></button>
            </div>
          </Card>

          <Card label="Spent so far" value={gbp(spent)} delta={<Pill tone={pct > 100 ? "bad" : "good"}>{pct}% of budget</Pill>}
            action={<button onClick={() => go("money")} className="rounded-lg bg-background px-2.5 py-1 text-sm font-medium shadow-card">Money</button>}>
            <div className="mt-3 h-56">
              <ResponsiveContainer>
                <BarChart data={spendBars} margin={{ left: -12, right: 4 }} barCategoryGap="28%">
                  <XAxis dataKey="name" {...axis} />
                  <YAxis {...axis} tickFormatter={(v) => `£${v}`} />
                  <Tooltip {...tip} cursor={false} formatter={(v: number, k) => [gbp(v), k === "v" ? "Spent" : "Room"]} />
                  <Bar dataKey="track" fill="var(--track)" radius={[10, 10, 10, 10]} xAxisId={0} />
                  <Bar dataKey="v" fill="var(--lime)" radius={[10, 10, 10, 10]} xAxisId={1} />
                  <XAxis xAxisId={1} dataKey="name" hide />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <Card label="Tickets sold" value={sold.toLocaleString("en-GB")} delta={<Pill tone="good">+9.4%</Pill>} action={<Segmented value={period} options={["Weekly", "Monthly", "Total"]} onChange={setPeriod} />}>
            <div className="mt-3 h-60">
              <ResponsiveContainer>
                <AreaChart data={sales} margin={{ left: -16, right: 8 }}>
                  <defs>
                    <linearGradient id="lime" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--lime)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--lime)" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="0" />
                  <XAxis dataKey="name" {...axis} />
                  <YAxis {...axis} />
                  <Tooltip {...tip} formatter={(v: number) => [v, "Tickets"]} />
                  <Area type="monotone" dataKey="v" stroke="var(--lime)" strokeWidth={2.5} fill="url(#lime)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card label="Readiness" value={`${ready}/${panels.length}`} delta={<Pill tone={ready >= 4 ? "good" : "warn"}>panels on track</Pill>}>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                [de != null ? `${de} days` : "Open", "Until the event"],
                [`${filled}/${needed}`, "Volunteers"],
                [be != null ? `${be}` : "Open", "Break even tickets"],
                [`${e.programme.filter((b) => !b.speaker).length}`, "Speaker gaps"],
              ].map(([v, l]) => <Tile key={l} className="py-2.5"><div className="text-sm font-medium">{v}</div><div className="text-xs text-muted-foreground">{l}</div></Tile>)}
            </div>
            <div className="mt-3 px-1 text-sm text-muted-foreground">Panel health</div>
            <div className="mt-2 space-y-1.5">
              {panels.map((p) => {
                const h = health(e, p.id);
                const Icon = ICONS[p.id];
                return (
                  <button key={p.id} onClick={() => go(p.id)} className="group flex w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left text-sm hover:bg-background">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span className="flex-1">{p.label}</span>
                    <div className="flex gap-0.5">
                      {Array.from({ length: 10 }, (_, i) => (
                        <span key={i} className={cn("h-3 w-3 rounded-[3px]", h === "empty" ? "bg-track" : i < (h === "good" ? 10 : 5) ? (i % 3 === 0 ? "bg-violet-3" : i % 3 === 1 ? "bg-violet-2" : "bg-violet-1") : "bg-track")} />
                      ))}
                    </div>
                    <Pill tone={hTone(h)} className="hidden w-28 justify-center sm:inline-flex">{hLabel(h)}</Pill>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi icon={Users} label="Expected headcount" value={e.headcount ?? "Open"} delta={be != null && e.headcount ? <Pill tone={e.headcount >= be ? "good" : "bad"}>{e.headcount >= be ? "+" : ""}{e.headcount - be} vs break even</Pill> : undefined} />
          <Kpi icon={CalendarDays} label="Event date" value={fmtDate(e.date)} delta={de != null ? <Pill tone="info">in {de}d</Pill> : undefined} />
          <Kpi icon={Flag} label={e.nextDeadline?.label ?? "Next deadline"} value={e.nextDeadline ? fmtDate(e.nextDeadline.date) : "None"} delta={dd != null ? <Pill tone={dd < 7 ? "bad" : "warn"}>{dd}d left</Pill> : undefined} />
          <Kpi icon={ClipboardList} label="Open approvals" value={pendingCount(e)} onClick={openReview} delta={<Pill tone={pendingCount(e) ? "warn" : "good"}>{pendingCount(e) ? "Review" : "Clear"}</Pill>} />
        </div>

        <LumaImport />
        <EventbriteImport />
        <DoorCheckinStrip />

        <DataTable title="Approval queue" noun="items" rows={e.actions} rowKey={(a) => a.id} search={(a) => `${a.title} ${a.to ?? ""}`}
          facet={{ label: "types", get: (a) => (a.kind === "email" ? "Email" : "Spend") }}
          empty={<Empty icon={ClipboardList} title="Queue is clear" text="New drafts appear here before anything goes out." />}
          cols={[
            { key: "t", label: "Item", sort: (a) => a.title, render: (a) => <div className="flex items-center gap-2.5"><Avatar name={a.to ?? a.title} i={a.id.length} /><span className="font-medium">{a.title}</span></div> },
            { key: "k", label: "Type", render: (a) => <span className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2 py-1 text-xs"><span className={cn("h-1.5 w-1.5 rounded-full", a.kind === "email" ? DOT.info : DOT.accent)} />{a.kind === "email" ? "Email" : "Spend"}</span> },
            { key: "s", label: "Status", sort: (a) => a.status, render: (a) => <Pill tone={a.status === "draft" ? "warn" : a.status === "approved" ? "good" : "info"}>{a.status === "draft" ? "Awaiting approval" : a.status === "approved" ? "Approved" : "Sent"}</Pill> },
            { key: "p", label: "Panel", render: (a) => <button onClick={() => go(a.panel)} className="text-muted-foreground hover:text-primary">{PANELS.find((p) => p.id === a.panel)?.label}</button> },
            { key: "a", label: "Amount", align: "right", sort: (a) => a.amount ?? 0, render: (a) => (a.amount ? <Pill>{gbp(a.amount)}</Pill> : <span className="text-muted-foreground">None</span>) },
          ]}
          actions={(a) => <>
            {a.status === "draft" && <IconBtn label="Approve" onClick={() => approve(a.id)}><Check className="h-3.5 w-3.5" /></IconBtn>}
            <IconBtn label="Open review" onClick={openReview}><Pencil className="h-3.5 w-3.5" /></IconBtn>
          </>} />
      </div>
    );
  }

  if (panel === "goals") return <Goals e={e} setEvent={setEvent} />;

  if (panel === "money") {
    const be = breakEven(e);
    const costs = e.money.costs.map((c, i) => ({ ...c, i }));
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi icon={Coins} label="Total budget" value={gbp(e.money.budget)} />
          <Kpi icon={PoundSterling} label="Ticket price" value={gbp(e.money.ticketPrice)} />
          <Kpi icon={Target} label="Break even" value={be == null ? "Open" : `${be}`} delta={e.headcount && be != null ? <Pill tone={e.headcount >= be ? "good" : "bad"}>{Math.round((be / e.headcount) * 100)}% of crowd</Pill> : undefined} />
          <Kpi icon={Flag} label="Remaining runway" value={gbp(budget - spent)} delta={<Pill tone={budget - spent < 0 ? "bad" : "good"}>{budget ? Math.round(((budget - spent) / budget) * 100) : 0}% left</Pill>} />
        </div>
        <DataTable title="Cost lines" noun="lines" rows={costs} rowKey={(c) => c.label} search={(c) => c.label}
          empty={<Empty icon={Coins} title="No costs yet" text="Add venue, catering or marketing costs and the runway updates itself." />}
          cols={[
            { key: "l", label: "Line", sort: (c) => c.label, render: (c) => <div className="flex items-center gap-2.5"><Avatar name={c.label} i={c.i} /><span className="font-medium">{c.label}</span></div> },
            { key: "st", label: "Status", render: (c) => <Pill tone={c.amount > budget * 0.4 ? "warn" : "good"}>{c.amount > budget * 0.4 ? "Large share" : "Within plan"}</Pill> },
            { key: "s", label: "Share of budget", render: (c) => (
              <div className="flex items-center gap-2"><div className="h-2 w-28 overflow-hidden rounded-full bg-track"><div className="h-full rounded-full bg-lime" style={{ width: `${budget ? (c.amount / budget) * 100 : 0}%` }} /></div><span className="text-xs text-muted-foreground">{budget ? Math.round((c.amount / budget) * 100) : 0}%</span></div>
            ) },
            { key: "a", label: "Amount", align: "right", sort: (c) => c.amount, render: (c) => <Pill>{gbp(c.amount)}</Pill> },
          ]}
          actions={(c) => <>
            <IconBtn label="Remove" onClick={() => setEvent((ev) => ({ ...ev, money: { ...ev.money, costs: ev.money.costs.filter((x) => x.label !== c.label) } }))}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
            <IconBtn label="More"><MoreVertical className="h-3.5 w-3.5" /></IconBtn>
          </>} />
        {drafts("money")}
      </div>
    );
  }

  if (panel === "venue") {
    const rows = e.venue.shortlist.map((v, i) => ({ ...v, i }));
    return (
      <div className="space-y-4">
        <div className="flex justify-end"><Button variant="outline" size="sm" asChild><Link to="/venues"><Search />Find venues</Link></Button></div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Kpi icon={MapPin} label="Selected venue" value={e.venue.selected ?? "Not chosen"} delta={<Pill tone={e.venue.selected ? "good" : "warn"}>{e.venue.selected ? "Held" : "Pick one"}</Pill>} />
          <Kpi icon={Users} label="Need room for" value={e.headcount ?? "Open"} />
          <Kpi icon={Coins} label="Cheapest option" value={gbp(Math.min(...e.venue.shortlist.map((v) => v.price)))} />
        </div>
        <DataTable title="Shortlist" noun="venues" rows={rows} rowKey={(v) => v.name} search={(v) => `${v.name} ${v.area}`}
          facet={{ label: "areas", get: (v) => v.area }}
          empty={<Empty icon={MapPin} title="No venues shortlisted" text="Tell the chat your area and size and we will draft a shortlist." />}
          cols={[
            { key: "n", label: "Venue", sort: (v) => v.name, render: (v) => <div className="flex items-center gap-2.5"><Avatar name={v.name} i={v.i} /><span className="font-medium">{v.name}</span></div> },
            { key: "a", label: "Neighbourhood", sort: (v) => v.area, render: (v) => <span className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2 py-1 text-xs"><span className={cn("h-1.5 w-1.5 rounded-full", DOT[(["accent", "good", "info"] as const)[v.i % 3] ?? "accent"])} />{v.area}</span> },
            { key: "f", label: "Fit", render: (v) => {
              const ok = !e.headcount || v.capacity >= e.headcount;
              return e.venue.selected === v.name ? <Pill tone="info">Selected</Pill> : <Pill tone={ok ? "good" : "bad"}>{ok ? "Fits crowd" : "Too small"}</Pill>;
            } },
            { key: "c", label: "Capacity", align: "right", sort: (v) => v.capacity, render: (v) => v.capacity },
            { key: "p", label: "Price", align: "right", sort: (v) => v.price, render: (v) => <Pill>{gbp(v.price)}</Pill> },
          ]}
          actions={(v) => <>
            {e.venue.selected !== v.name && <IconBtn label={`Select ${v.name}`} onClick={() => setEvent((ev) => ({ ...ev, venue: { ...ev.venue, selected: v.name } }))}><Check className="h-3.5 w-3.5" /></IconBtn>}
            <IconBtn label="Remove" onClick={() => setEvent((ev) => ({ ...ev, venue: { ...ev.venue, shortlist: ev.venue.shortlist.filter((x) => x.name !== v.name) } }))}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
            <IconBtn label="More"><MoreVertical className="h-3.5 w-3.5" /></IconBtn>
          </>} />
        {drafts("venue")}
      </div>
    );
  }

  if (panel === "sponsors") {
    const stageTone = (s: string): Tone => (s.startsWith("Draft") ? "warn" : s === "Confirmed" ? "good" : s === "Declined" ? "bad" : "info");
    const STAGES = ["Not contacted", "Draft ready", "In talks", "Confirmed", "Declined"];
    const rows = e.sponsors.prospects.map((p, i) => ({ ...p, i }));
    const setStage = (company: string, stage: string) => setEvent((ev) => ({ ...ev, sponsors: { ...ev.sponsors, prospects: ev.sponsors.prospects.map((x) => (x.company === company ? { ...x, stage } : x)) } }));
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {e.sponsors.tiers.map((t) => (
            <Kpi key={t.name} icon={Handshake} label={`${t.name} tier`} value={gbp(t.amount)} delta={<Pill tone="accent">{t.slots} slot{t.slots > 1 ? "s" : ""}</Pill>} />
          ))}
        </div>
        <DataTable title="Prospects" noun="companies" rows={rows} rowKey={(p) => p.company} search={(p) => `${p.company} ${p.contact}`}
          facet={{ label: "tiers", get: (p) => p.tier }}
          empty={<Empty icon={Handshake} title="No prospects yet" text="Add a few companies you know and we will draft outreach for you to approve." />}
          cols={[
            { key: "c", label: "Contact", sort: (p) => p.contact, render: (p) => <div className="flex items-center gap-2.5"><Avatar name={p.contact} i={p.i} /><div><div className="font-medium">{p.contact}</div><div className="text-xs text-muted-foreground">{p.company}</div></div></div> },
            { key: "st", label: "Stage", render: (p) => (
              <label className="relative inline-flex items-center">
                <span className={cn("pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full", DOT[stageTone(p.stage)])} />
                <select aria-label={`Stage for ${p.company}`} value={p.stage} onChange={(x) => setStage(p.company, x.target.value)} className="appearance-none rounded-lg border border-border bg-background py-1 pl-6 pr-7 text-xs outline-none focus:border-primary">
                  {STAGES.map((s) => <option key={s}>{s}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 h-3 w-3 text-muted-foreground" />
              </label>
            ) },
            { key: "s", label: "Status", sort: (p) => p.stage, render: (p) => <Pill tone={stageTone(p.stage)}>{p.stage}</Pill> },
            { key: "t", label: "Tier", sort: (p) => p.tier, render: (p) => <Pill>{p.tier} · {gbp(e.sponsors.tiers.find((t) => t.name === p.tier)?.amount)}</Pill> },
          ]}
          actions={(p) => <>
            <IconBtn label="Open drafts" onClick={openReview}><Mail className="h-3.5 w-3.5" /></IconBtn>
            <IconBtn label="Remove" onClick={() => setEvent((ev) => ({ ...ev, sponsors: { ...ev.sponsors, prospects: ev.sponsors.prospects.filter((x) => x.company !== p.company) } }))}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
          </>} />
        {drafts("sponsors")}
      </div>
    );
  }

  if (panel === "volunteers") {
    const gaps = e.volunteers.roles.filter((r) => r.filled < r.needed);
    return (
      <div className="space-y-4">
        <div className="flex justify-end"><Button variant="outline" size="sm" asChild><Link to="/crew"><HandHeart />Manage crew</Link></Button></div>
        <div className="grid gap-4 sm:grid-cols-3">
          {e.volunteers.roles.map((r) => (
            <Card key={r.role} label={r.role} value={`${r.filled}/${r.needed}`} delta={<Pill tone={r.filled >= r.needed ? "good" : "warn"}>{r.filled >= r.needed ? "Full" : `${r.needed - r.filled} short`}</Pill>}>
              <div className="mx-1 mt-4 h-2 overflow-hidden rounded-full bg-track"><div className={cn("h-full rounded-full", r.filled >= r.needed ? "bg-lime" : "bg-warning")} style={{ width: `${(r.filled / r.needed) * 100}%` }} /></div>
            </Card>
          ))}
        </div>
        <Card label="Roster gaps">
          {gaps.length ? <ul className="mt-3 space-y-2 px-1 text-sm">{gaps.map((r) => <li key={r.role} className="flex items-center gap-2"><Pill tone="warn">{r.needed - r.filled} more</Pill>{r.role}</li>)}</ul>
            : <Empty icon={HandHeart} title="Fully staffed" text="Every role has enough people." />}
        </Card>
        {drafts("volunteers")}
      </div>
    );
  }

  if (panel === "programme")
    return (
      <Card label="Agenda" value={`${e.programme.length} blocks`} delta={<Pill tone={e.programme.some((b) => !b.speaker) ? "warn" : "good"}>{e.programme.filter((b) => !b.speaker).length} gaps</Pill>}>
        <div className="mt-4 space-y-2">
          {e.programme.map((b, i) => (
            <Tile key={b.time} className="flex items-center gap-3">
              <span className="w-12 text-sm font-medium tabular-nums text-muted-foreground">{b.time}</span>
              <span className={cn("h-8 w-1 rounded-full", b.speaker ? "bg-primary" : "bg-warning")} />
              <div className="flex-1"><div className="text-sm font-medium">{b.title}</div><div className="text-xs text-muted-foreground">{b.speaker || "No speaker yet"}</div></div>
              {b.speaker ? <Avatar name={b.speaker} i={i} /> : <Pill tone="warn">Speaker needed</Pill>}
            </Tile>
          ))}
        </div>
      </Card>
    );

  const todos = buildTodos(e);
  const srcTone: Record<string, Tone> = { approval: "warn", gap: "info", manual: "neutral" };
  return (
    <Card label="Open items" value={todos.filter((t) => !t.done).length} delta={<Pill tone="info">from gaps and approvals</Pill>}>
      <div className="mt-4 space-y-1.5">
        {todos.map((t) => (
          <Tile key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
            {t.source === "manual" ? (
              <input type="checkbox" checked={t.done} onChange={() => setEvent((ev) => ({ ...ev, todos: ev.todos.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) }))} className="h-4 w-4 accent-primary" />
            ) : <Pill tone={srcTone[t.source] ?? "neutral"}>{t.source === "approval" ? "Approve" : "Gap"}</Pill>}
            <span className={cn("flex-1", t.done && "text-muted-foreground line-through")}>{t.text}</span>
            <button onClick={() => (t.source === "approval" ? openReview() : go(t.panel))} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary hover:bg-accent">
              {PANELS.find((p) => p.id === t.panel)?.label} <ArrowRight className="h-3 w-3" />
            </button>
          </Tile>
        ))}
      </div>
    </Card>
  );
}

function Drafts({ list, openReview }: { list: Event["actions"]; openReview: () => void }) {
  if (!list.length) return null;
  return (
    <Card label="Queued drafts" action={<button onClick={openReview} className="rounded-lg bg-background px-2.5 py-1 text-sm font-medium shadow-card">Review</button>}>
      <div className="mt-3 space-y-2">
        {list.map((a) => (
          <Tile key={a.id} className="flex items-start gap-3 text-sm">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-chart-2" />
            <div className="flex-1"><div className="font-medium">{a.title}</div><p className="text-muted-foreground">{a.body}</p></div>
            <Pill tone={a.status === "draft" ? "warn" : "good"}>{a.status === "draft" ? "Not sent" : "Approved"}</Pill>
          </Tile>
        ))}
      </div>
    </Card>
  );
}

function Goals({ e, setEvent }: Pick<Props, "setEvent"> & { e: Event }) {
  const [draft, setDraft] = useState("");
  const setGoals = (g: Partial<Event["goals"]>) => setEvent((ev) => ({ ...ev, goals: { ...ev.goals, ...g } }));
  const field = (label: string, k: "outcome" | "audience") => (
    <label className="block">
      <span className="text-xs text-muted-foreground">{label}</span>
      <input value={e.goals[k]} onChange={(x) => setGoals({ [k]: x.target.value })} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
    </label>
  );
  return (
    <div className="space-y-4">
      <Card label="Outcome and audience"><div className="mt-3 grid gap-4 px-1 sm:grid-cols-2">{field("Primary outcome", "outcome")}{field("Audience", "audience")}</div></Card>
      <Card label="Success metrics" value={e.goals.metrics.length}>
        <div className="mt-3 flex flex-wrap gap-2 px-1">
          {e.goals.metrics.map((m, i) => (
            <span key={m} className={cn("flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-medium", TONE[(["good", "info", "accent", "warn"] as const)[i % 4] ?? "good"])}>
              {m}
              <button aria-label={`Remove ${m}`} onClick={() => setGoals({ metrics: e.goals.metrics.filter((x) => x !== m) })}><X className="h-3 w-3" /></button>
            </span>
          ))}
          <form onSubmit={(x) => { x.preventDefault(); if (draft.trim()) { setGoals({ metrics: [...e.goals.metrics, draft.trim()] }); setDraft(""); } }}
            className="flex items-center gap-1 rounded-lg border border-dashed border-border bg-background px-2.5 py-1 focus-within:border-primary">
            <Plus className="h-3 w-3 text-muted-foreground" />
            <input value={draft} onChange={(x) => setDraft(x.target.value)} placeholder="Add metric" className="w-28 bg-transparent text-sm outline-none" />
          </form>
        </div>
      </Card>
    </div>
  );
}

