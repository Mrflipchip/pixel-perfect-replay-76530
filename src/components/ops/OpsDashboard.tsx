import { useState } from "react";
import { Check, Mail, PoundSterling, X, Plus, ArrowRight } from "lucide-react";
import {
  PANELS, breakEven, buildTodos, health, pendingCount, spend,
  type Event, type Health, type PanelId,
} from "@/lib/event";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const gbp = (n: number | null | undefined) => (n == null ? "Open" : `£${n.toLocaleString("en-GB")}`);
const fmtDate = (d: string) => {
  const t = new Date(d + "T12:00:00");
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(+t) ? t.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : d || "Open";
};

function Dot({ h }: { h: Health }) {
  return <span className={cn("inline-block h-2 w-2 shrink-0 rounded-full", h === "good" ? "bg-success" : h === "warn" ? "bg-warning" : "border border-muted-foreground")} />;
}
function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>
      {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}
function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h3 className="text-sm font-medium">{title}</h3>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}
function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="-m-4 overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-border text-left text-xs text-muted-foreground">{head.map((h) => <th key={h} className="px-4 py-2 font-normal">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-border last:border-0">{r.map((c, j) => <td key={j} className="px-4 py-2.5">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
function Draft({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-muted-foreground p-3 text-sm">
      <div className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">Draft, not sent</div>
      {text}
    </div>
  );
}
const Pill = ({ children }: { children: React.ReactNode }) => (
  <span className="rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground">{children}</span>
);

type Props = { event: Event; setEvent: (fn: (e: Event) => Event) => void };

export function OpsDashboard({ event, setEvent }: Props) {
  const [panel, setPanel] = useState<PanelId>("overview");
  const [review, setReview] = useState(false);
  const pending = pendingCount(event);

  return (
    <div className="flex min-h-dvh flex-col bg-muted/40">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-background px-4 py-3 sm:px-6">
        <h1 className="min-w-0 truncate text-base font-semibold sm:text-lg">{event.name || "Your event"}</h1>
        <select
          aria-label="Status"
          value={event.status}
          onChange={(e) => setEvent((ev) => ({ ...ev, status: e.target.value as Event["status"] }))}
          className="rounded-md border border-border bg-background px-2 py-1 text-xs"
        >
          {["Draft", "Ready", "Live"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <button
          type="button"
          onClick={() => setReview(true)}
          className="ml-auto flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground"
        >
          Approve
          {pending > 0 && <span className="rounded bg-primary-foreground px-1.5 text-xs text-primary">{pending}</span>}
        </button>
      </header>

      <nav className="flex gap-1 overflow-x-auto border-b border-border bg-background px-3 py-2 md:hidden">
        {PANELS.map((p) => (
          <button key={p.id} onClick={() => setPanel(p.id)} className={cn("shrink-0 rounded-md px-3 py-1.5 text-sm", panel === p.id ? "bg-foreground text-background" : "text-muted-foreground")}>
            {p.label}
          </button>
        ))}
      </nav>

      <div className="flex flex-1">
        <nav className="hidden w-48 shrink-0 border-r border-border bg-background p-3 md:block">
          {PANELS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPanel(p.id)}
              className={cn("flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm", panel === p.id ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted")}
            >
              {p.label}
              {p.id !== "overview" && p.id !== "todo" && <Dot h={health(event, p.id)} />}
              {p.id === "todo" && <span className="text-xs">{buildTodos(event).filter((t) => !t.done).length}</span>}
            </button>
          ))}
        </nav>
        <div key={panel} className="animate-rise min-w-0 flex-1 p-4 sm:p-6">
          <h2 className="mb-4 text-xl font-semibold tracking-tight">{PANELS.find((p) => p.id === panel)?.label}</h2>
          <PanelBody panel={panel} event={event} setEvent={setEvent} go={setPanel} openReview={() => setReview(true)} />
        </div>
      </div>

      <Sheet open={review} onOpenChange={setReview}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Review before anything goes out</SheetTitle>
            <SheetDescription>Nothing is sent or spent until you approve it.</SheetDescription>
          </SheetHeader>
          <div className="mt-4 space-y-3 px-4 pb-6">
            {event.actions.map((a) => (
              <div key={a.id} className="rounded-lg border border-border p-3">
                <div className="flex items-start gap-2">
                  {a.kind === "email" ? <Mail className="mt-0.5 h-4 w-4 text-muted-foreground" /> : <PoundSterling className="mt-0.5 h-4 w-4 text-muted-foreground" />}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{a.title}</div>
                    <div className="text-xs text-muted-foreground">{a.kind === "email" ? `To ${a.to}` : gbp(a.amount)}</div>
                  </div>
                  <Pill>{a.status === "draft" ? "Draft" : "Approved"}</Pill>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{a.body}</p>
                <div className="mt-3 flex gap-2">
                  {a.status === "draft" ? (
                    <button
                      onClick={() => setEvent((e) => ({ ...e, actions: e.actions.map((x) => (x.id === a.id ? { ...x, status: "approved" } : x)) }))}
                      className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                    ><Check className="h-3.5 w-3.5" /> Approve</button>
                  ) : (
                    <button
                      onClick={() => setEvent((e) => ({ ...e, actions: e.actions.map((x) => (x.id === a.id ? { ...x, status: "draft" } : x)) }))}
                      className="rounded-md border border-border px-3 py-1.5 text-xs"
                    >Undo</button>
                  )}
                </div>
              </div>
            ))}
            {pending > 1 && (
              <button
                onClick={() => setEvent((e) => ({ ...e, actions: e.actions.map((x) => ({ ...x, status: x.status === "draft" ? "approved" : x.status })) }))}
                className="w-full rounded-lg border border-foreground py-2 text-sm font-medium"
              >Approve all {pending}</button>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function PanelBody({ panel, event: e, setEvent, go, openReview }: Props & { panel: PanelId; go: (p: PanelId) => void; openReview: () => void }) {
  const spent = spend(e);
  const budget = e.money.budget ?? 0;
  const draftsFor = (p: PanelId) => e.actions.filter((a) => a.panel === p);

  if (panel === "overview")
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Date" value={fmtDate(e.date)} sub={e.city || "City open"} />
          <Stat label="Expected headcount" value={e.headcount ?? "Open"} />
          <Stat label="Next deadline" value={e.nextDeadline ? fmtDate(e.nextDeadline.date) : "None"} sub={e.nextDeadline?.label} />
          <button onClick={openReview} className="text-left"><Stat label="Open approvals" value={pendingCount(e)} sub="Review now" /></button>
        </div>
        <Card title="Budget vs spend">
          <div className="flex items-baseline justify-between text-sm">
            <span><span className="text-2xl font-semibold">{gbp(spent)}</span> <span className="text-muted-foreground">of {gbp(e.money.budget)}</span></span>
            <span className="text-muted-foreground">{budget ? Math.round((spent / budget) * 100) : 0}%</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full", spent > budget ? "bg-warning" : "bg-foreground")} style={{ width: `${budget ? Math.min(100, (spent / budget) * 100) : 0}%` }} />
          </div>
        </Card>
        <Card title="Health">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PANELS.filter((p) => p.id !== "overview" && p.id !== "todo").map((p) => (
              <button key={p.id} onClick={() => go(p.id)} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">
                <Dot h={health(e, p.id)} /> {p.label}
              </button>
            ))}
          </div>
        </Card>
      </div>
    );

  if (panel === "goals") return <Goals e={e} setEvent={setEvent} />;

  if (panel === "money") {
    const be = breakEven(e);
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Total budget" value={gbp(e.money.budget)} />
          <Stat label="Ticket price" value={gbp(e.money.ticketPrice)} />
          <Stat label="Break even" value={be == null ? "Open" : `${be} tickets`} sub={e.headcount ? `of ${e.headcount} expected` : undefined} />
          <Stat label="Remaining runway" value={gbp(budget - spent)} />
        </div>
        <Card title="Cost lines">
          <Table head={["Line", "Amount"]} rows={[...e.money.costs.map((c) => [c.label, gbp(c.amount)]), [<b key="t">Total</b>, <b key="a">{gbp(spent)}</b>]]} />
        </Card>
        <Drafts list={draftsFor("money")} />
      </div>
    );
  }

  if (panel === "venue")
    return (
      <div className="space-y-4">
        <Stat label="Selected venue" value={e.venue.selected ?? "Not chosen"} />
        <Card title="Shortlist">
          <Table
            head={["Name", "Capacity", "Price", "Neighbourhood", ""]}
            rows={e.venue.shortlist.map((v) => [
              v.name, v.capacity, gbp(v.price), v.area,
              e.venue.selected === v.name ? <Pill key="s">Selected</Pill> : (
                <button key="b" onClick={() => setEvent((ev) => ({ ...ev, venue: { ...ev.venue, selected: v.name } }))} className="text-xs underline">Select</button>
              ),
            ])}
          />
        </Card>
        <Drafts list={draftsFor("venue")} />
      </div>
    );

  if (panel === "sponsors")
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">{e.sponsors.tiers.map((t) => <Stat key={t.name} label={t.name} value={gbp(t.amount)} sub={`${t.slots} slot${t.slots > 1 ? "s" : ""}`} />)}</div>
        <Card title="Prospects">
          <Table head={["Company", "Tier", "Contact", "Stage"]} rows={e.sponsors.prospects.map((p) => [p.company, p.tier, p.contact, <Pill key="s">{p.stage}</Pill>])} />
        </Card>
        <Drafts list={draftsFor("sponsors")} />
      </div>
    );

  if (panel === "volunteers") {
    const gaps = e.volunteers.roles.filter((r) => r.filled < r.needed);
    return (
      <div className="space-y-4">
        <Card title="Headcount by role">
          <Table head={["Role", "Needed", "Filled", ""]} rows={e.volunteers.roles.map((r) => [r.role, r.needed, r.filled, <Dot key="d" h={r.filled >= r.needed ? "good" : "warn"} />])} />
        </Card>
        <Card title="Roster gaps">
          {gaps.length ? <ul className="space-y-1 text-sm">{gaps.map((r) => <li key={r.role}>{r.needed - r.filled} more for {r.role}</li>)}</ul> : <p className="text-sm text-muted-foreground">Fully staffed.</p>}
        </Card>
        <Drafts list={draftsFor("volunteers")} />
      </div>
    );
  }

  if (panel === "programme")
    return (
      <Card title="Agenda">
        <Table
          head={["Time", "Title", "Speaker"]}
          rows={e.programme.map((b) => [b.time, b.title, b.speaker || <span key="g" className="flex items-center gap-2 text-muted-foreground"><Dot h="warn" /> Gap</span>])}
        />
      </Card>
    );

  const todos = buildTodos(e);
  return (
    <Card title={`${todos.length} items`}>
      <ul className="-m-4">
        {todos.map((t) => (
          <li key={t.id} className="flex items-center gap-3 border-b border-border px-4 py-3 text-sm last:border-0">
            {t.source === "manual" ? (
              <input type="checkbox" checked={t.done} onChange={() => setEvent((ev) => ({ ...ev, todos: ev.todos.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) }))} className="h-4 w-4 accent-foreground" />
            ) : <Dot h={t.source === "approval" ? "warn" : "empty"} />}
            <span className={cn("flex-1", t.done && "text-muted-foreground line-through")}>{t.text}</span>
            <button onClick={() => (t.source === "approval" ? openReview() : go(t.panel))} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              {PANELS.find((p) => p.id === t.panel)?.label} <ArrowRight className="h-3 w-3" />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Drafts({ list }: { list: Event["actions"] }) {
  if (!list.length) return null;
  return (
    <Card title="Queued drafts">
      <div className="space-y-2">{list.map((a) => <Draft key={a.id} text={`${a.title}${a.status === "approved" ? " (approved)" : ""}: ${a.body}`} />)}</div>
    </Card>
  );
}

function Goals({ e, setEvent }: Pick<Props, "setEvent"> & { e: Event }) {
  const [draft, setDraft] = useState("");
  const setGoals = (g: Partial<Event["goals"]>) => setEvent((ev) => ({ ...ev, goals: { ...ev.goals, ...g } }));
  const field = (label: string, k: "outcome" | "audience") => (
    <label className="block">
      <span className="text-xs text-muted-foreground">{label}</span>
      <input value={e.goals[k]} onChange={(x) => setGoals({ [k]: x.target.value })} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground" />
    </label>
  );
  return (
    <div className="space-y-4">
      <Card title="Outcome and audience"><div className="grid gap-3 sm:grid-cols-2">{field("Primary outcome", "outcome")}{field("Audience", "audience")}</div></Card>
      <Card title="Success metrics">
        <div className="flex flex-wrap gap-2">
          {e.goals.metrics.map((m) => (
            <span key={m} className="flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-sm">
              {m}
              <button aria-label={`Remove ${m}`} onClick={() => setGoals({ metrics: e.goals.metrics.filter((x) => x !== m) })}><X className="h-3 w-3 text-muted-foreground" /></button>
            </span>
          ))}
          <form onSubmit={(x) => { x.preventDefault(); if (draft.trim()) { setGoals({ metrics: [...e.goals.metrics, draft.trim()] }); setDraft(""); } }} className="flex items-center gap-1 rounded-md border border-dashed border-muted-foreground px-2 py-1">
            <Plus className="h-3 w-3 text-muted-foreground" />
            <input value={draft} onChange={(x) => setDraft(x.target.value)} placeholder="Add metric" className="w-28 bg-transparent text-sm outline-none" />
          </form>
        </div>
      </Card>
    </div>
  );
}
