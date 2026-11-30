import { useState } from "react";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, Check, Copy, Eye, Inbox, Link2, LoaderCircle, Mail, Send, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { APP_NAME, displayEmailDate, EMAIL_KINDS, KIND_LABELS, type EmailKind } from "@/lib/guest-emails";
import { copyInvites, disconnect, getEmailCentre, previewEmails, sendKind, sendTestToMe } from "@/lib/guest-emails.functions";

export const emailCentreQuery = (key: string) => queryOptions({ queryKey: ["email-centre", key], queryFn: () => getEmailCentre({ data: { key } }) });
type Preview = Awaited<ReturnType<typeof previewEmails>>;
const timing: Record<EmailKind, string> = { invite: "Day 0, when you send", reminder: "3 days after the invite", last_call: "4 days before the event", pass: "2 days before the event" };

export function EmailCentre({ organiserKey, connectionResult }: { organiserKey: string; connectionResult?: string }) {
  const { data } = useSuspenseQuery(emailCentreQuery(organiserKey));
  const queries = useQueryClient();
  const previewFn = useServerFn(previewEmails);
  const sendFn = useServerFn(sendKind);
  const testFn = useServerFn(sendTestToMe);
  const disconnectFn = useServerFn(disconnect);
  const copyFn = useServerFn(copyInvites);
  const [kind, setKind] = useState<EmailKind>("invite");
  const [previews, setPreviews] = useState<Partial<Record<EmailKind, Preview>>>({});
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  async function perform(label: string, action: () => Promise<void>) {
    if (busy) return;
    setBusy(label); setNotice(""); setError("");
    try { await action(); } catch (error) { setError(error instanceof Error ? error.message : "Could not complete that. Try again."); }
    finally { setBusy(""); }
  }
  const refresh = () => queries.invalidateQueries({ queryKey: ["email-centre", organiserKey] });
  async function copy(which: "all" | "link" | "message", id?: string) {
    const rows = await copyFn({ data: { key: organiserKey } });
    const row = rows.find(r => r.id === id);
    const text = which === "all" ? rows.map(r => [r.name.replace(/[\t\r\n]/g, " "), r.email, r.link].join("\t")).join("\n") : which === "message" ? row?.message : row?.link;
    if (!text) throw new Error("No guest link to copy.");
    await navigator.clipboard.writeText(text); setNotice(which === "all" ? "All guest links copied." : which === "message" ? "Message copied." : "Invite link copied.");
  }
  if (!data.found) return <main className="quiet min-h-dvh bg-card p-8 text-foreground"><h1 className="mx-auto max-w-xl text-xl font-semibold">This link is not valid</h1></main>;
  const eligible = data.guests.filter(g => !g.kinds[kind].skip_reason);
  const skipped = data.guests.filter(g => g.kinds[kind].skip_reason);
  const preview = previews[kind];
  const connected = data.connection;
  const zone = data.event.timezone;
  const firstDate = data.guests[0]?.dates[kind] ?? null;
  return <main className="quiet min-h-dvh bg-card text-foreground"><div className="mx-auto max-w-3xl space-y-7 px-4 py-8 sm:px-8">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
      <div><p className="text-sm text-muted-foreground">{APP_NAME} / Guest emails</p><h1 className="mt-2 text-[26px] font-semibold tracking-[-0.03em]">{data.event.name}</h1><p className="mt-2 text-sm text-muted-foreground">{displayEmailDate(data.event.event_date, zone)} · {data.event.venue || data.event.city || "Venue to be confirmed"}</p></div>
      
    </header>
    <section aria-label="Inbox" className="rounded-xl bg-background p-5 surface sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex min-w-0 items-start gap-3"><span className="rounded-lg bg-muted p-3 text-foreground"><Inbox className="size-5" /></span><div className="min-w-0"><h2 className="text-lg font-semibold">Your inbox</h2><p className="mt-1 max-w-xl text-sm text-muted-foreground">Emails go out from your own address and replies land in your inbox.</p>{connected && <p className="mt-3 break-all text-sm font-medium">Sending from {connected.from_address}</p>}</div></div>
        {connected ? <Button className="rim-pale" disabled={Boolean(busy)} onClick={() => void perform("disconnect", async () => { const result = await disconnectFn({ data: { key: organiserKey } }); await refresh(); setNotice(result.revoked ? "Inbox disconnected." : "Inbox disconnected. Google could not confirm revocation. You can also remove access in your Google account."); })}><Unplug />Disconnect</Button> : <div className="flex flex-wrap gap-3">{(["gmail", "outlook"] as const).map(provider => <div key={provider}><Button className="rim-pale" disabled={!data.configured[provider] || Boolean(busy)} onClick={() => { window.location.assign(`/api/public/mail/${provider === "gmail" ? "google" : "microsoft"}/start?key=${encodeURIComponent(organiserKey)}`); }}><Mail />Connect {provider === "gmail" ? "Gmail" : "Outlook"}</Button>{!data.configured[provider] && <p className="mt-1 text-center text-xs text-muted-foreground">Not set up yet</p>}</div>)}</div>}
      </div>
      <details className="mt-5 border-t pt-4 text-xs text-muted-foreground"><summary className="cursor-pointer font-medium">For setup</summary><div className="mt-3 space-y-3"><p>Google and Microsoft need their sign in values. Encrypted token storage also needs MAIL_TOKEN_KEY. No credentials are shown here.</p>{(["gmail", "outlook"] as const).map(provider => <div key={provider} className="flex min-w-0 items-center gap-2"><div className="min-w-0 flex-1"><p className="font-medium">{provider === "gmail" ? "Google" : "Microsoft"} redirect URL</p><p className="mt-1 break-all font-mono">{data.redirects[provider]}</p></div><Button size="icon" variant="ghost" aria-label={`Copy ${provider === "gmail" ? "Google" : "Microsoft"} redirect URL`} title="Copy redirect URL" onClick={() => void perform("copy redirect", async () => { await navigator.clipboard.writeText(data.redirects[provider]); setNotice("Redirect URL copied."); })}><Copy /></Button></div>)}</div></details>
    </section>
    {(notice || error || connectionResult === "failed" || connectionResult === "cancelled") && <p role={error || connectionResult === "failed" ? "alert" : "status"} className={`rounded-md px-4 py-3 text-sm ${error || connectionResult === "failed" ? "bg-background text-destructive surface" : "bg-muted"}`}>{error || notice || (connectionResult === "failed" ? "The inbox connection could not be completed. Try connecting again." : "Inbox connection cancelled.")}</p>}
    <section aria-label="Guest email kinds" className="space-y-5">
      <div role="tablist" aria-label="Email kind" className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1">{EMAIL_KINDS.map(tab => <Button key={tab} role="tab" aria-selected={kind === tab} aria-controls={`email-${tab}`} id={`tab-${tab}`} variant="ghost" disabled={Boolean(busy)} className={`h-8 rounded-md px-1 text-[13px] ${kind === tab ? "bg-background text-foreground surface hover:bg-background" : "text-muted-foreground hover:bg-transparent hover:text-foreground"}`} onClick={() => setKind(tab)}>{KIND_LABELS[tab]}</Button>)}</div>
      <div role="tabpanel" id={`email-${kind}`} aria-labelledby={`tab-${kind}`} className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-xl font-semibold">{KIND_LABELS[kind]}</h2><p className="mt-1 text-sm text-muted-foreground">{timing[kind]}</p><p className="mt-2 text-sm">{firstDate ? displayEmailDate(firstDate, zone) : "Date to be confirmed"}{kind === "reminder" && " · based on each guest's invite"}</p></div><div className="flex items-center gap-5"><div><p className="text-2xl font-semibold tabular-nums">{eligible.length}</p><p className="text-xs text-muted-foreground">Eligible guests</p></div><div><p className="text-2xl font-semibold tabular-nums text-muted-foreground">{skipped.length}</p><p className="text-xs text-muted-foreground">Skipped guests</p></div></div></div>
        <p className="text-xs text-muted-foreground">Times are in {zone}. These are suggested send dates. Emails are sent only when you confirm.</p>
        <div className="flex flex-wrap gap-2"><Button className="rim-pale" disabled={Boolean(busy)} onClick={() => void perform("preview", async () => { const result = await previewFn({ data: { key: organiserKey, kind } }); setPreviews(p => ({ ...p, [kind]: result })); await refresh(); setNotice(`${result.previewed} previews. Nothing was sent.`); })}>{busy === "preview" ? <LoaderCircle className="animate-spin" /> : <Eye />}Preview emails</Button><Button className="rim-pale" disabled={!connected || Boolean(busy)} onClick={() => void perform("test", async () => { const result = await testFn({ data: { key: organiserKey, kind } }); setNotice(`Test sent to ${result.address}.`); })}><Send />Send a test to me</Button><Button className="rim" disabled={!connected || !eligible.length || Boolean(busy)} onClick={() => setConfirm(true)}><Send />Send to {eligible.length} guests</Button></div>
        <div className="rounded-xl bg-background surface"><ul className="divide-y px-4">{data.guests.map(g => <li key={g.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5"><div className="min-w-0 flex-1"><p className="truncate font-medium">{g.name}</p><p className="truncate text-xs text-muted-foreground">{g.email}</p></div><div className="flex items-center gap-3 text-xs"><span className={`rounded-md px-2 py-1 ${g.kinds[kind].skip_reason ? "bg-muted text-muted-foreground" : "bg-foreground text-background"}`}>{g.kinds[kind].skip_reason || "Ready"}</span><span className="text-muted-foreground">{g.kinds[kind].last?.status ?? "Not sent"}</span></div><Button size="sm" variant="ghost" disabled={Boolean(busy)} aria-label={`Copy invite link for ${g.name}`} onClick={() => void perform("copy", () => copy("link", g.id))}><Link2 />Copy link</Button></li>)}</ul>{!data.guests.length && <p className="p-8 text-center text-muted-foreground">No guests on this event yet.</p>}</div>
        {preview && <section aria-label="Email previews" className="space-y-4"><h3 className="font-semibold">{preview.previewed} email previews</h3>{preview.emails.map(email => <article key={email.id} className="rounded-xl bg-background p-5 surface"><header className="flex flex-wrap items-start justify-between gap-2 border-b pb-4"><div><h4 className="font-medium">{email.name}</h4><p className="mt-1 text-xs text-muted-foreground">{email.email}</p></div><span className="rounded-md bg-muted px-2 py-1 text-xs">{email.skip_reason ? `Skipped: ${email.skip_reason}` : "Preview only"}</span></header><h5 className="mt-4 font-semibold">{email.subject}</h5><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6">{email.body_text}</p>{"qr" in email && email.qr && <img src={email.qr} alt={`Entry pass for ${email.name}`} width={320} height={320} className="mt-4 size-64 max-w-full" />}</article>)}</section>}
      </div>
    </section>
    <section aria-label="Copy guest messages" className="space-y-4 border-t pt-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Send it your way</h2><p className="mt-1 text-sm text-muted-foreground">Copy personal links or an invite message for your own email or WhatsApp.</p></div><Button className="rim-pale" disabled={Boolean(busy) || !data.guests.length} onClick={() => void perform("copy all", () => copy("all"))}><Copy />Copy all</Button></div><ul className="divide-y rounded-xl bg-background px-4 surface">{data.guests.map(g => <li key={g.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="text-sm font-medium">{g.name}</p><p className="text-xs text-muted-foreground">{g.email}</p></div><Button size="sm" variant="ghost" disabled={Boolean(busy)} aria-label={`Copy message for ${g.name}`} onClick={() => void perform("copy message", () => copy("message", g.id))}><Copy />Copy message</Button></li>)}</ul></section>
    <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent className="max-w-[calc(100%-2rem)] rounded-lg sm:max-w-lg"><DialogTitle>Send {KIND_LABELS[kind].toLowerCase()} emails?</DialogTitle><DialogDescription>{eligible.length} guests will receive an email from {connected?.from_address}. This sends now, not on the suggested date. Skipped guests will not receive anything.</DialogDescription><DialogFooter><Button className="rim-pale" onClick={() => setConfirm(false)}>Cancel</Button><Button className="rim" disabled={Boolean(busy)} onClick={() => { setConfirm(false); void perform("send", async () => { const result = await sendFn({ data: { key: organiserKey, kind } }); await refresh(); setNotice(`${result.sent} sent, ${result.skipped} skipped, ${result.failed} failed.`); }); }}><Check />Confirm and send</Button></DialogFooter></DialogContent></Dialog>
    <footer className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground"><ArrowUpRight className="size-3" />Keep this email link private. It gives access to this event's guest emails.</footer>
  </div></main>;
}