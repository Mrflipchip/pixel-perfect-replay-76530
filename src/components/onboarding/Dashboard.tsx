import { useState } from "react";
import { Check, Pencil } from "lucide-react";
import { OPEN, type FactKey, type Facts } from "@/lib/onboarding.logic";
import { cn } from "@/lib/utils";

const fmtDate = (d: string) => {
  const t = new Date(d + "T12:00:00");
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(+t)
    ? t.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" })
    : d;
};

function Field({ k, label, value, onEdit }: { k: FactKey; label: string; value?: string | undefined; onEdit: (k: FactKey, v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const filled = !!value && value !== OPEN;
  const shown = filled ? (k === "date" ? fmtDate(value!) : k === "people" ? `About ${value}` : value) : null;

  const save = () => {
    setEditing(false);
    if (draft.trim() !== (value ?? "")) onEdit(k, draft.trim() || OPEN);
  };

  return (
    <div className="grid grid-cols-[7.5rem_1fr] items-center gap-3 border-t border-border py-3 sm:grid-cols-[9rem_1fr]">
      <div className="text-sm text-muted-foreground">{label}</div>
      {editing ? (
        <div className="flex items-center gap-2">
          <input
            autoFocus
            aria-label={label}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") setEditing(false);
            }}
            className="w-full rounded-lg border border-foreground bg-background px-2.5 py-1.5 text-base text-foreground outline-none"
          />
          <Check className="h-4 w-4 text-muted-foreground" />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraft(filled ? value! : "");
            setEditing(true);
          }}
          className="group flex min-h-9 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left -mx-2.5 hover:bg-muted"
          aria-label={`Edit ${label}`}
        >
          {shown ? (
            <span key={value} className="animate-fill rounded px-1 -mx-1 text-foreground">{shown}</span>
          ) : (
            <span key={"open" + value} className="rounded-lg border border-dashed border-muted-foreground px-2 py-0.5 text-sm text-muted-foreground">
              Open
            </span>
          )}
          <Pencil className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
        </button>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="pt-10 first:pt-0">
      <h2 className="pb-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">{title}</h2>
      <div className="border-b border-border">{children}</div>
    </section>
  );
}

export function Dashboard({ facts, onEdit }: { facts: Facts; onEdit: (k: FactKey, v: string) => void }) {
  const f = (k: FactKey, label: string) => <Field k={k} label={label} value={facts[k]} onEdit={onEdit} />;
  const todo = facts.help && facts.help !== OPEN ? facts.help.split(/,\s*/).filter(Boolean) : [];
  const title = facts.name && facts.name !== OPEN ? facts.name : "Your event";

  return (
    <div className="mx-auto max-w-2xl px-5 pb-10 pt-8 sm:px-10 sm:pt-14">
      <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
        {facts.stage === "Running" ? "Running" : "Planning"} · Dashboard
      </div>
      <h1 key={title} className={cn("animate-fill mt-3 text-3xl font-semibold tracking-tight sm:text-4xl", title === "Your event" ? "text-muted-foreground" : "text-foreground")}>
        {title}
      </h1>

      <div className="mt-10">
        <Section title="Overview">
          {f("name", "Name")}
          {f("kind", "Kind of event")}
          {f("date", "Date")}
          {f("start", "Starts")}
          {f("end", "Ends")}
          {f("address", "Place")}
          {f("format", "Format")}
          {f("people", "People")}
        </Section>
        <Section title="Goals">
          {f("audience", "Who it is for")}
          {f("goals", "People will")}
        </Section>
        <Section title="Money">
          {f("pricing", "Free or paid")}
          {f("ticket_price", "Ticket price")}
          {f("budget", "Budget")}
        </Section>
        <Section title="Venue">
          {f("venue", "Venue")}
          {f("link", "Online link")}
        </Section>
        <Section title="Sponsors">{f("sponsors", "Sponsors")}</Section>
        <Section title="Volunteers">{f("volunteers", "Volunteers")}</Section>
        <Section title="Programme">{f("programme", "Programme")}</Section>
        <Section title="To do">
          {todo.length ? (
            todo.map((t) => (
              <div key={t} className="animate-fill flex items-center gap-3 border-t border-border py-3 text-foreground">
                <span className="h-4 w-4 shrink-0 rounded border border-foreground" />
                {t}
              </div>
            ))
          ) : (
            f("help", "Take off your hands")
          )}
        </Section>
      </div>
    </div>
  );
}
