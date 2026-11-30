import { useState, type FormEvent } from "react";
import { Check, Clock, MessageCircle, Phone, X } from "lucide-react";
import { changeSummary, waLink } from "@/lib/whatsapp";
import type { Texting, TextedChange } from "@/lib/whatsapp.functions";
import { cn } from "@/lib/utils";

const SAMPLE: TextedChange[] = [
  { id: "s1", kind: "start_time", value: "19:30", status: "confirmed", at: "" },
  { id: "s2", kind: "note", value: "Doors open at 7, bring your ID", status: "pending", at: "" },
];

const STATUS: Record<TextedChange["status"], { label: string; icon: typeof Check }> = {
  confirmed: { label: "Done", icon: Check },
  pending: { label: "Waiting for your tap", icon: Clock },
  cancelled: { label: "Cancelled", icon: X },
  expired: { label: "Replaced", icon: X },
};

const when = (at: string) => (at ? new Date(at).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : "Sample");

/** Talk to your event from WhatsApp: link your number, text a change, tap Confirm, and it lands here. */
export function TextYourEvent({ texting, onLink }: { texting: Texting | null; onLink?: ((phone: string) => Promise<string | null>) | undefined }) {
  const live = texting?.found && !texting.setupNeeded ? texting : null;
  const changes = live ? live.changes : SAMPLE;
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const link = async (e: FormEvent) => {
    e.preventDefault();
    if (!onLink || !phone.trim()) return;
    setSaving(true);
    const problem = await onLink(phone);
    setSaving(false);
    setErr(problem);
    if (!problem) setPhone("");
  };

  const detail = !texting ? "Sample, open this from your event's private link to use it"
    : !texting.found ? "This link is not valid"
    : texting.setupNeeded ? "Needs a quick database update before it can be switched on"
    : !texting.canText ? "WhatsApp isn't connected yet"
    : texting.phone ? `From your number ending ${texting.phone.slice(-4)}`
    : "Add your WhatsApp number to start";

  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">Text your event</h2>
        <span className="truncate text-[13px] text-muted-foreground">{detail}</span>
      </div>
      <div className="surface rounded-lg p-3.5">
        <div className="flex items-start gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md border text-muted-foreground"><MessageCircle className="size-3.5" /></span>
          <p className="min-w-0 flex-1 text-[13px] text-muted-foreground">
            Text a change on WhatsApp, like "move the start to 7:30pm". Ripple checks it with you, and nothing changes until you tap Confirm.
          </p>
        </div>

        {live && live.canText && !live.phone && onLink && (
          <form onSubmit={link} className="mt-3">
            <div className="flex items-center gap-2 rounded-lg border bg-background p-1 pl-3 focus-within:border-foreground/30">
              <Phone className="size-4 shrink-0 text-muted-foreground" />
              <input value={phone} onChange={(e) => { setPhone(e.target.value); setErr(null); }} inputMode="tel" autoComplete="tel" placeholder="Your WhatsApp number, with country code" aria-label="Your WhatsApp number" className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground" />
              <button type="submit" disabled={!phone.trim() || saving} className="rounded-md rim px-3 py-1.5 text-[13px] font-medium disabled:opacity-30">{saving ? "Saving" : "Link"}</button>
            </div>
            {err && <p className="mt-1.5 text-xs text-primary">{err}</p>}
          </form>
        )}

        {live && live.canText && live.phone && live.rippleNumber && (
          <a href={waLink(live.rippleNumber, "Move the start to 7:30pm")} target="_blank" rel="noreferrer" className="mt-3.5 flex h-8 w-full items-center justify-center gap-2 rounded-md rim text-[13px] font-medium">
            <MessageCircle className="size-3.5" /> Open WhatsApp
          </a>
        )}

        {changes.length > 0 && (
          <ul className="mt-3.5 flex flex-col divide-y border-t">
            {changes.map((c) => {
              const s = STATUS[c.status];
              return (
                <li key={c.id} className="flex items-center gap-3 py-2.5 first:pt-3 last:pb-0">
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate font-medium", (c.status === "cancelled" || c.status === "expired") && "text-muted-foreground line-through")}>{changeSummary(c)}</span>
                    <span className="block text-[13px] text-muted-foreground">{when(c.at)}{c.kind === "note" && c.status === "confirmed" ? ", not sent to guests yet" : ""}</span>
                  </span>
                  <span className={cn("inline-flex shrink-0 items-center gap-1 text-[13px]", c.status === "pending" ? "text-foreground" : "text-muted-foreground")}>
                    <s.icon className="size-3.5" />{s.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {live && changes.length === 0 && live.phone && <p className="mt-3 text-[13px] text-muted-foreground">No texts yet.</p>}
      </div>
    </section>
  );
}
