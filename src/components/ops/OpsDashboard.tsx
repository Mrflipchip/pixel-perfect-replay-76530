import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight, ArrowUpDown, Bell, CalendarDays, Check, ChevronsLeft, ChevronsRight, ClipboardList, Coins, Flag, Handshake,
  HandHeart, Inbox, LayoutGrid, ListChecks, Mail, MapPin, Menu, MessageSquare, Mic2, PoundSterling, Plus, Search, Target, Users, X,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PANELS, breakEven, buildTodos, health, pendingCount, spend, type Event, type Health, type PanelId } from "@/lib/event";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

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

type Tone = "good" | "warn" | "bad" | "info" | "neutral" | "accent";
const TONE: Record<Tone, string> = {
  good: "bg-success-soft text-success",
  warn: "bg-warning-soft text-warning",
  bad: "bg-danger-soft text-destructive",
  info: "bg-info-soft text-chart-2",
  accent: "bg-accent text-accent-foreground",
  neutral: "bg-muted text-muted-foreground",
};
const Chip = ({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", TONE[tone], className)}>{children}</span>
);
const hTone = (h: Health): Tone => (h === "good" ? "good" : h === "warn" ? "warn" : "neutral");
const hLabel = (h: Health) => (h === "good" ? "On track" : h === "warn" ? "Needs attention" : "Not started");

function Card({ title, sub, action, children, className, pad = true }: { title?: string; sub?: string; action?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card shadow-card", className)}>
      {title && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <div>
            <h3 className="text-sm font-semibold">{title}</h3>
            {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={cn(pad && "p-5", title && pad && "pt-4")}>{children}</div>
    </section>
  );
}

function Kpi({ icon: Icon, label, value, delta, tone = "accent", onClick }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode; delta?: React.ReactNode; tone?: Tone; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={cn("rounded-xl border border-border bg-card p-4 text-left shadow-card", onClick && "transition hover:-translate-y-0.5 hover:border-primary/40")}>
      <div className="flex items-center justify-between">
        <span className={cn("grid h-9 w-9 place-items-center rounded-lg", TONE[tone])}><Icon className="h-4.5 w-4.5" /></span>
        {delta}
      </div>
      <div className="mt-3 text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-2xl font-semibold tracking-tight">{value}</div>
    </Tag>
  );
}

function Empty({ icon: Icon = Inbox, title, text, action }: { icon?: React.ComponentType<{ className?: string }>; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-muted/50 px-6 py-10 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-accent text-accent-foreground"><Icon className="h-5 w-5" /></span>
      <div className="mt-3 text-sm font-semibold">{title}</div>
      <p className="mt-1 max-w-xs text-xs text-muted-foreground">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

type Col<T> = { key: string; label: string; render: (r: T) => React.ReactNode; sort?: (r: T) => number | string; align?: "right" };
function DataTable<T>({ rows, cols, filter, empty, rowClass }: { rows: T[]; cols: Col<T>[]; filter?: (r: T, q: string) => boolean; empty: React.ReactNode; rowClass?: (r: T) => string }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 } | null>(null);
  const shown = useMemo(() => {
    let r = filter && q ? rows.filter((x) => filter(x, q.toLowerCase())) : rows;
    const c = sort && cols.find((c) => c.key === sort.k);
    if (c?.sort) r = [...r].sort((a, b) => (c.sort!(a) > c.sort!(b) ? 1 : -1) * sort!.dir);
    return r;
  }, [rows, q, sort, cols, filter]);
  if (!rows.length) return <>{empty}</>;
  return (
    <div>
      {filter && (
        <div className="px-5 pb-3">
          <label className="flex max-w-xs items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus-within:border-primary">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" className="w-full bg-transparent outline-none" />
          </label>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-border bg-muted/60 text-left text-xs text-muted-foreground">
              {cols.map((c) => (
                <th key={c.key} className={cn("px-5 py-2.5 font-medium", c.align === "right" && "text-right")}>
                  {c.sort ? (
                    <button onClick={() => setSort((s) => ({ k: c.key, dir: s?.k === c.key && s.dir === 1 ? -1 : 1 }))} className="inline-flex items-center gap-1 hover:text-foreground">
                      {c.label} <ArrowUpDown className={cn("h-3 w-3", sort?.k === c.key && "text-primary")} />
                    </button>
                  ) : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i} className={cn("border-b border-border transition-colors last:border-0 hover:bg-accent/50", rowClass?.(r))}>
                {cols.map((c) => <td key={c.key} className={cn("px-5 py-3", c.align === "right" && "text-right tabular-nums")}>{c.render(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="px-5 py-6 text-center text-sm text-muted-foreground">Nothing matches “{q}”.</p>}
      </div>
    </div>
  );
}

type Props = { event: Event; setEvent: (fn: (e: Event) => Event) => void };

export function OpsDashboard({ event, setEvent }: Props) {
  const [panel, setPanel] = useState<PanelId>("overview");
  const [review, setReview] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const pending = pendingCount(event);
  const todoCount = buildTodos(event).filter((t) => !t.done).length;
  const go = (p: PanelId) => { setPanel(p); setDrawer(false); };

  const nav = (compact: boolean) => (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center gap-2.5 px-3 pb-4 pt-1", compact && "justify-center px-0")}>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">R</span>
        {!compact && <span className="font-semibold">Ripple</span>}
      </div>
      <div className="flex-1 space-y-0.5">
        {PANELS.map((p) => {
          const Icon = ICONS[p.id];
          const on = panel === p.id;
          return (
            <button key={p.id} title={p.label} onClick={() => go(p.id)}
              className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors", compact && "justify-center px-0",
                on ? "bg-primary text-primary-foreground shadow-card" : "text-sidebar-foreground hover:bg-accent hover:text-accent-foreground")}>
              <Icon className="h-4 w-4 shrink-0" />
              {!compact && <span className="flex-1 text-left">{p.label}</span>}
              {!compact && p.id === "todo" && <span className={cn("rounded-full px-1.5 text-xs", on ? "bg-primary-foreground/20" : "bg-accent text-accent-foreground")}>{todoCount}</span>}
              {!compact && p.id !== "overview" && p.id !== "todo" && (
                <span className={cn("h-1.5 w-1.5 rounded-full", { good: "bg-success", warn: "bg-warning", empty: "bg-border" }[health(event, p.id)])} />
              )}
            </button>
          );
        })}
      </div>
      <Link to="/" className={cn("mt-4 flex items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground", compact && "justify-center px-0")}>
        <MessageSquare className="h-4 w-4 shrink-0" />{!compact && "Talk to your event"}
      </Link>
    </div>
  );

  const statusTone: Record<Event["status"], Tone> = { Draft: "neutral", Ready: "info", Live: "good" };

  return (
    <div className="min-h-dvh bg-background lg:flex">
      <aside className={cn("sticky top-0 hidden h-dvh shrink-0 p-3 transition-[width] lg:block", collapsed ? "w-20" : "w-64")}>
        <div className="relative h-full rounded-2xl border border-border bg-sidebar p-3 shadow-card">
          {nav(collapsed)}
          <button aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed((c) => !c)}
            className="absolute -right-3 top-6 grid h-6 w-6 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-card hover:text-foreground">
            {collapsed ? <ChevronsRight className="h-3.5 w-3.5" /> : <ChevronsLeft className="h-3.5 w-3.5" />}
          </button>
        </div>
      </aside>

      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetContent side="left" className="w-72 p-4">
          <SheetHeader className="sr-only"><SheetTitle>Panels</SheetTitle><SheetDescription>Choose a panel</SheetDescription></SheetHeader>
          {nav(false)}
        </SheetContent>
      </Sheet>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 border-b border-border bg-background/85 backdrop-blur">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
            <button aria-label="Open menu" onClick={() => setDrawer(true)} className="rounded-lg border border-border bg-card p-2 lg:hidden"><Menu className="h-4 w-4" /></button>
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground">Event</div>
              <h1 className="truncate text-base font-semibold sm:text-lg">{event.name || "Your event"}</h1>
            </div>
            <div className="relative">
              <select aria-label="Status" value={event.status} onChange={(e) => setEvent((ev) => ({ ...ev, status: e.target.value as Event["status"] }))}
                className={cn("appearance-none rounded-full py-1 pl-3 pr-6 text-xs font-medium outline-none", TONE[statusTone[event.status]])}>
                {["Draft", "Ready", "Live"].map((s) => <option key={s}>{s}</option>)}
              </select>
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px]">▾</span>
            </div>
            <label className="ml-auto hidden max-w-xs flex-1 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground md:flex">
              <Search className="h-4 w-4" /><input placeholder="Search panels" className="w-full bg-transparent outline-none"
                onKeyDown={(e) => { if (e.key === "Enter") { const p = PANELS.find((p) => p.label.toLowerCase().includes(e.currentTarget.value.toLowerCase())); if (p) go(p.id); } }} />
            </label>
            <button aria-label="Notifications" onClick={() => setReview(true)} className="relative ml-auto rounded-lg border border-border bg-card p-2 text-muted-foreground hover:text-foreground md:ml-0">
              <Bell className="h-4 w-4" />{pending > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive" />}
            </button>
            <button onClick={() => setReview(true)} className="flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground shadow-card hover:opacity-90">
              <Check className="h-4 w-4" /> <span className="hidden sm:inline">Approve</span>
              {pending > 0 && <span className="rounded-full bg-primary-foreground px-1.5 text-xs text-primary">{pending}</span>}
            </button>
          </div>
        </header>

        <main key={panel} className="animate-rise mx-auto max-w-6xl p-4 sm:p-6">
          <div className="mb-5 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">{PANELS.find((p) => p.id === panel)?.label}</h2>
              <p className="text-sm text-muted-foreground">{fmtDate(event.date)} · {event.city || "City open"}</p>
            </div>
          </div>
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
              <div key={a.id} className={cn("rounded-xl border bg-card p-4 shadow-card", a.status === "approved" ? "border-success/40" : "border-border")}>
                <div className="flex items-start gap-3">
                  <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", a.kind === "email" ? TONE.info : TONE.accent)}>
                    {a.kind === "email" ? <Mail className="h-4 w-4" /> : <PoundSterling className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{a.title}</div>
                    <div className="text-xs text-muted-foreground">{a.kind === "email" ? `To ${a.to}` : gbp(a.amount)}</div>
                  </div>
                  <Chip tone={a.status === "draft" ? "warn" : "good"}>{a.status === "draft" ? "Draft" : "Approved"}</Chip>
                </div>
                <p className="mt-3 rounded-lg bg-muted p-3 text-sm text-muted-foreground">{a.body}</p>
                <div className="mt-3">
                  {a.status === "draft" ? (
                    <button onClick={() => setEvent((e) => ({ ...e, actions: e.actions.map((x) => (x.id === a.id ? { ...x, status: "approved" } : x)) }))}
                      className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"><Check className="h-3.5 w-3.5" /> Approve</button>
                  ) : (
                    <button onClick={() => setEvent((e) => ({ ...e, actions: e.actions.map((x) => (x.id === a.id ? { ...x, status: "draft" } : x)) }))}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs">Undo</button>
                  )}
                </div>
              </div>
            ))}
            {pending > 1 && (
              <button onClick={() => setEvent((e) => ({ ...e, actions: e.actions.map((x) => ({ ...x, status: x.status === "draft" ? "approved" : x.status })) }))}
                className="w-full rounded-lg border border-primary py-2 text-sm font-medium text-primary hover:bg-accent">Approve all {pending}</button>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

const CHART = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const tip = { contentStyle: { borderRadius: 10, border: "1px solid var(--border)", fontSize: 12, boxShadow: "var(--shadow-card)" } };

function PanelBody({ panel, event: e, setEvent, go, openReview }: Props & { panel: PanelId; go: (p: PanelId) => void; openReview: () => void }) {
  const spent = spend(e);
  const budget = e.money.budget ?? 0;
  const drafts = (p: PanelId) => <Drafts list={e.actions.filter((a) => a.panel === p)} openReview={openReview} />;

  if (panel === "overview") {
    const dd = daysTo(e.nextDeadline?.date);
    const de = daysTo(e.date);
    const pct = budget ? Math.round((spent / budget) * 100) : 0;
    const filled = e.volunteers.roles.reduce((s, r) => s + r.filled, 0);
    const needed = e.volunteers.roles.reduce((s, r) => s + r.needed, 0);
    const be = breakEven(e);
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icon={CalendarDays} label="Event date" value={fmtDate(e.date)} tone="accent" delta={de != null && <Chip tone="accent">{de > 0 ? `in ${de} days` : "today"}</Chip>} />
          <Kpi icon={Users} label="Expected headcount" value={e.headcount ?? "Open"} tone="info" delta={be != null && e.headcount ? <Chip tone={e.headcount >= be ? "good" : "bad"}>{e.headcount >= be ? "+" : ""}{e.headcount - be} vs break even</Chip> : undefined} />
          <Kpi icon={Flag} label={e.nextDeadline?.label ?? "Next deadline"} value={e.nextDeadline ? fmtDate(e.nextDeadline.date) : "None"} tone="warn" delta={dd != null && <Chip tone={dd < 7 ? "bad" : "warn"}>{dd} days left</Chip>} />
          <Kpi icon={ClipboardList} label="Open approvals" value={pendingCount(e)} tone="good" onClick={openReview} delta={<Chip tone="good">Review <ArrowRight className="h-3 w-3" /></Chip>} />
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          <Card title="Budget vs spend" sub={`${gbp(spent)} committed of ${gbp(e.money.budget)}`} className="lg:col-span-2"
            action={<Chip tone={pct > 100 ? "bad" : pct > 85 ? "warn" : "good"}>{pct}% used</Chip>}>
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={[...e.money.costs.map((c) => ({ name: c.label, value: c.amount })), { name: "Remaining", value: Math.max(0, budget - spent) }]} margin={{ left: -16 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" tickFormatter={(v) => `£${v}`} />
                  <Tooltip {...tip} cursor={{ fill: "var(--accent)" }} formatter={(v: number) => gbp(v)} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {[...e.money.costs, 0].map((_, i) => <Cell key={i} fill={i === e.money.costs.length ? "var(--border)" : CHART[i % 5]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title="Volunteer cover" sub={`${filled} of ${needed} places filled`}>
            <div className="relative h-40">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={[{ v: filled }, { v: Math.max(0, needed - filled) }]} dataKey="v" innerRadius={52} outerRadius={70} startAngle={90} endAngle={-270} stroke="none">
                    <Cell fill="var(--chart-1)" /><Cell fill="var(--accent)" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 grid place-items-center text-2xl font-semibold">{needed ? Math.round((filled / needed) * 100) : 0}%</div>
            </div>
            <button onClick={() => go("volunteers")} className="mt-2 flex w-full items-center justify-center gap-1 text-xs font-medium text-primary">See roster <ArrowRight className="h-3 w-3" /></button>
          </Card>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold">Panel health</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PANELS.filter((p) => p.id !== "overview" && p.id !== "todo").map((p) => {
              const h = health(e, p.id);
              const Icon = ICONS[p.id];
              return (
                <button key={p.id} onClick={() => go(p.id)} className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:border-primary/40">
                  <span className={cn("grid h-10 w-10 place-items-center rounded-lg", TONE[hTone(h)])}><Icon className="h-5 w-5" /></span>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{p.label}</div>
                    <Chip tone={hTone(h)} className="mt-1">{hLabel(h)}</Chip>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (panel === "goals") return <Goals e={e} setEvent={setEvent} />;

  if (panel === "money") {
    const be = breakEven(e);
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icon={Coins} label="Total budget" value={gbp(e.money.budget)} tone="accent" />
          <Kpi icon={PoundSterling} label="Ticket price" value={gbp(e.money.ticketPrice)} tone="info" />
          <Kpi icon={Target} label="Break even" value={be == null ? "Open" : `${be} tickets`} tone="warn" delta={e.headcount && be != null ? <Chip tone={e.headcount >= be ? "good" : "bad"}>{Math.round((be / e.headcount) * 100)}% of crowd</Chip> : undefined} />
          <Kpi icon={Flag} label="Remaining runway" value={gbp(budget - spent)} tone={budget - spent < 0 ? "bad" : "good"} delta={<Chip tone={budget - spent < 0 ? "bad" : "good"}>{budget ? Math.round(((budget - spent) / budget) * 100) : 0}% left</Chip>} />
        </div>
        <Card title="Cost lines" sub="Click a header to sort" pad={false}>
          <div className="pt-3" />
          <DataTable rows={e.money.costs} filter={(r, q) => r.label.toLowerCase().includes(q)}
            empty={<div className="p-5"><Empty icon={Coins} title="No costs yet" text="Add venue, catering or marketing costs and the runway updates itself." /></div>}
            cols={[
              { key: "l", label: "Line", render: (r) => <span className="font-medium">{r.label}</span>, sort: (r) => r.label },
              { key: "s", label: "Share", render: (r) => (
                <div className="flex items-center gap-2"><div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${budget ? (r.amount / budget) * 100 : 0}%` }} /></div><span className="text-xs text-muted-foreground">{budget ? Math.round((r.amount / budget) * 100) : 0}%</span></div>
              ) },
              { key: "a", label: "Amount", render: (r) => gbp(r.amount), sort: (r) => r.amount, align: "right" },
            ]} />
        </Card>
        {drafts("money")}
      </div>
    );
  }

  if (panel === "venue")
    return (
      <div className="space-y-5">
        <Card>
          <div className="flex items-center gap-3">
            <span className={cn("grid h-10 w-10 place-items-center rounded-lg", e.venue.selected ? TONE.good : TONE.warn)}><MapPin className="h-5 w-5" /></span>
            <div><div className="text-xs text-muted-foreground">Selected venue</div><div className="text-lg font-semibold">{e.venue.selected ?? "Not chosen yet"}</div></div>
          </div>
        </Card>
        <Card title="Shortlist" sub="Sort by capacity or price" pad={false}>
          <div className="pt-3" />
          <DataTable rows={e.venue.shortlist} filter={(r, q) => `${r.name} ${r.area}`.toLowerCase().includes(q)}
            rowClass={(r) => (e.venue.selected === r.name ? "bg-accent/60" : "")}
            empty={<div className="p-5"><Empty icon={MapPin} title="No venues shortlisted" text="Tell the chat your area and size and we will draft a shortlist." /></div>}
            cols={[
              { key: "n", label: "Name", render: (r) => <span className="font-medium">{r.name}</span>, sort: (r) => r.name },
              { key: "a", label: "Neighbourhood", render: (r) => <Chip tone="info">{r.area}</Chip>, sort: (r) => r.area },
              { key: "c", label: "Capacity", render: (r) => <span className={cn(e.headcount && r.capacity < e.headcount && "text-destructive")}>{r.capacity}</span>, sort: (r) => r.capacity, align: "right" },
              { key: "p", label: "Price", render: (r) => gbp(r.price), sort: (r) => r.price, align: "right" },
              { key: "x", label: "", align: "right", render: (r) => e.venue.selected === r.name ? <Chip tone="good"><Check className="h-3 w-3" /> Selected</Chip> : (
                <button onClick={() => setEvent((ev) => ({ ...ev, venue: { ...ev.venue, selected: r.name } }))} className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:border-primary hover:text-primary">Select</button>
              ) },
            ]} />
        </Card>
        {drafts("venue")}
      </div>
    );

  if (panel === "sponsors") {
    const stageTone = (s: string): Tone => (s.startsWith("Draft") ? "warn" : s === "Confirmed" ? "good" : "neutral");
    return (
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {e.sponsors.tiers.map((t, i) => (
            <div key={t.name} className="rounded-xl border border-border bg-card p-4 shadow-card">
              <div className="flex items-center justify-between"><span className="text-sm font-medium">{t.name}</span><Chip tone={(["accent", "info", "good"] as const)[i % 3] ?? "accent"}>{t.slots} slot{t.slots > 1 ? "s" : ""}</Chip></div>
              <div className="mt-2 text-2xl font-semibold">{gbp(t.amount)}</div>
              <div className="text-xs text-muted-foreground">Potential {gbp(t.amount * t.slots)}</div>
            </div>
          ))}
        </div>
        <Card title="Prospects" sub={`${e.sponsors.prospects.length} companies`} pad={false}>
          <div className="pt-3" />
          <DataTable rows={e.sponsors.prospects} filter={(r, q) => `${r.company} ${r.contact} ${r.tier}`.toLowerCase().includes(q)}
            empty={<div className="p-5"><Empty icon={Handshake} title="No prospects yet" text="Add a few companies you know and we will draft outreach for you to approve." /></div>}
            cols={[
              { key: "c", label: "Company", render: (r) => <div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-md bg-accent text-xs font-semibold text-accent-foreground">{r.company[0]}</span><span className="font-medium">{r.company}</span></div>, sort: (r) => r.company },
              { key: "t", label: "Tier", render: (r) => r.tier, sort: (r) => r.tier },
              { key: "p", label: "Contact", render: (r) => <span className="text-muted-foreground">{r.contact}</span> },
              { key: "s", label: "Stage", render: (r) => <Chip tone={stageTone(r.stage)}>{r.stage}</Chip>, sort: (r) => r.stage },
            ]} />
        </Card>
        {drafts("sponsors")}
      </div>
    );
  }

  if (panel === "volunteers") {
    const gaps = e.volunteers.roles.filter((r) => r.filled < r.needed);
    return (
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {e.volunteers.roles.map((r) => (
            <div key={r.role} className="rounded-xl border border-border bg-card p-4 shadow-card">
              <div className="flex items-center justify-between"><span className="text-sm font-medium">{r.role}</span><Chip tone={r.filled >= r.needed ? "good" : "warn"}>{r.filled}/{r.needed}</Chip></div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", r.filled >= r.needed ? "bg-success" : "bg-warning")} style={{ width: `${(r.filled / r.needed) * 100}%` }} /></div>
            </div>
          ))}
        </div>
        <Card title="Roster gaps">
          {gaps.length ? <ul className="space-y-2 text-sm">{gaps.map((r) => <li key={r.role} className="flex items-center gap-2"><Chip tone="warn">{r.needed - r.filled} more</Chip>{r.role}</li>)}</ul>
            : <Empty icon={HandHeart} title="Fully staffed" text="Every role has enough people." />}
        </Card>
        {drafts("volunteers")}
      </div>
    );
  }

  if (panel === "programme")
    return (
      <Card title="Agenda" sub={`${e.programme.filter((b) => !b.speaker).length} gaps flagged`}>
        <ol className="relative space-y-4 border-l border-border pl-6">
          {e.programme.map((b) => (
            <li key={b.time} className="relative">
              <span className={cn("absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-card", b.speaker ? "bg-primary" : "bg-warning")} />
              <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-medium tabular-nums text-muted-foreground">{b.time}</span><span className="font-medium">{b.title}</span></div>
              <div className="mt-1">{b.speaker ? <span className="text-sm text-muted-foreground">{b.speaker}</span> : <Chip tone="warn">Speaker needed</Chip>}</div>
            </li>
          ))}
        </ol>
      </Card>
    );

  const todos = buildTodos(e);
  const srcTone: Record<string, Tone> = { approval: "warn", gap: "info", manual: "neutral" };
  return (
    <Card title={`${todos.filter((t) => !t.done).length} open items`} sub="Built from empty fields and pending approvals" pad={false}>
      <ul className="mt-3 border-t border-border">
        {todos.map((t) => (
          <li key={t.id} className="flex items-center gap-3 border-b border-border px-5 py-3 text-sm transition-colors last:border-0 hover:bg-accent/50">
            {t.source === "manual" ? (
              <input type="checkbox" checked={t.done} onChange={() => setEvent((ev) => ({ ...ev, todos: ev.todos.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) }))} className="h-4 w-4 accent-primary" />
            ) : <Chip tone={srcTone[t.source] ?? "neutral"}>{t.source === "approval" ? "Approve" : "Gap"}</Chip>}
            <span className={cn("flex-1", t.done && "text-muted-foreground line-through")}>{t.text}</span>
            <button onClick={() => (t.source === "approval" ? openReview() : go(t.panel))} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary hover:bg-accent">
              {PANELS.find((p) => p.id === t.panel)?.label} <ArrowRight className="h-3 w-3" />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Drafts({ list, openReview }: { list: Event["actions"]; openReview: () => void }) {
  if (!list.length) return null;
  return (
    <Card title="Queued drafts" sub="Not sent until you approve" action={<button onClick={openReview} className="text-xs font-medium text-primary">Review</button>}>
      <div className="space-y-2">
        {list.map((a) => (
          <div key={a.id} className="flex items-start gap-3 rounded-lg border border-dashed border-border bg-muted/40 p-3 text-sm">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-chart-2" />
            <div className="flex-1"><div className="font-medium">{a.title}</div><p className="text-muted-foreground">{a.body}</p></div>
            <Chip tone={a.status === "draft" ? "warn" : "good"}>{a.status === "draft" ? "Draft" : "Approved"}</Chip>
          </div>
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
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <input value={e.goals[k]} onChange={(x) => setGoals({ [k]: x.target.value })} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
    </label>
  );
  return (
    <div className="space-y-5">
      <Card title="Outcome and audience"><div className="grid gap-4 sm:grid-cols-2">{field("Primary outcome", "outcome")}{field("Audience", "audience")}</div></Card>
      <Card title="Success metrics" sub="Click × to remove, type to add">
        <div className="flex flex-wrap gap-2">
          {e.goals.metrics.map((m, i) => (
            <span key={m} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium", TONE[(["accent", "info", "good", "warn"] as const)[i % 4] ?? "accent"])}>
              {m}
              <button aria-label={`Remove ${m}`} onClick={() => setGoals({ metrics: e.goals.metrics.filter((x) => x !== m) })}><X className="h-3 w-3" /></button>
            </span>
          ))}
          <form onSubmit={(x) => { x.preventDefault(); if (draft.trim()) { setGoals({ metrics: [...e.goals.metrics, draft.trim()] }); setDraft(""); } }}
            className="flex items-center gap-1 rounded-full border border-dashed border-border px-3 py-1 focus-within:border-primary">
            <Plus className="h-3 w-3 text-muted-foreground" />
            <input value={draft} onChange={(x) => setDraft(x.target.value)} placeholder="Add metric" className="w-28 bg-transparent text-sm outline-none" />
          </form>
        </div>
      </Card>
    </div>
  );
}
