import { useState } from "react";
import { Check, Copy, ExternalLink, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { buildEnquiry, enquiryMailto, type Venue, type VenueBrief, type VenueEvent } from "@/lib/venues";
import { z } from "zod";

export function EnquirySheet({ venue, event, brief, contactEmail, canEdit, onClose, onMark }: { venue: Venue; event: VenueEvent; brief: VenueBrief; contactEmail: string; canEdit: boolean; onClose: () => void; onMark: () => Promise<void> }) {
  const [draft, setDraft] = useState(() => ({ ...buildEnquiry(event, venue, brief), to: contactEmail }));
  const [offerMark, setOfferMark] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const validEmail = !draft.to || z.string().email().safeParse(draft.to).success;
  const ready = validEmail && draft.subject.trim().length > 0 && draft.body.trim().length > 0;
  async function copyEmail() {
    try { await navigator.clipboard.writeText(`${draft.to ? `To: ${draft.to}\n` : ""}Subject: ${draft.subject}\n\n${draft.body}`); setOfferMark(true); setNotice("Email copied. Nothing was sent."); }
    catch { setNotice("Could not copy the email. Select and copy the text instead."); }
  }
  return <Sheet open onOpenChange={open => { if (!open) onClose(); }}><SheetContent className="quiet flex w-full flex-col overflow-y-auto sm:max-w-xl">
    <SheetHeader className="pr-6"><SheetTitle>Draft enquiry</SheetTitle><SheetDescription>{venue.name}</SheetDescription></SheetHeader>
    <div className="mt-6 space-y-5"><label className="block space-y-2 text-sm"><span className="font-medium">To</span><Input aria-label="To" type="email" placeholder="Venue contact email" maxLength={254} value={draft.to} onChange={e => setDraft(d => ({ ...d, to: e.target.value }))} />{!validEmail && <span className="text-xs text-destructive">Check the contact email address.</span>}</label><label className="block space-y-2 text-sm"><span className="font-medium">Subject</span><Input maxLength={300} value={draft.subject} onChange={e => setDraft(d => ({ ...d, subject: e.target.value }))} /></label><label className="block space-y-2 text-sm"><span className="font-medium">Message</span><Textarea className="min-h-80 leading-6" maxLength={5000} value={draft.body} onChange={e => setDraft(d => ({ ...d, body: e.target.value }))} /></label></div>
    <p className="mt-5 text-xs text-muted-foreground">Nothing is sent from this screen. You can edit the message before sending it in your own inbox.</p>
    <div className="mt-5 flex flex-wrap gap-2"><Button className="rim-pale" disabled={!ready} onClick={() => void copyEmail()}><Copy />Copy email</Button><Button className="rim" disabled={!ready} onClick={() => { setOfferMark(true); setNotice("Email draft opened. You choose whether to send it."); window.location.href = enquiryMailto(draft.to, draft.subject, draft.body); }}><Mail />Open in my email app<ExternalLink /></Button></div>
    {notice && <p role="status" className="mt-3 text-sm text-muted-foreground">{notice}</p>}
    {offerMark && <div className="mt-5 border-t pt-5"><p className="mb-3 text-sm">Keep your venue shortlist up to date.</p><Button className="rim" disabled={!canEdit || busy} onClick={() => { setBusy(true); void onMark().then(() => { setNotice("Venue marked as enquired."); setOfferMark(false); }).catch(error => setNotice(error instanceof Error ? error.message : "Could not update the venue.")).finally(() => setBusy(false)); }}><Check />Mark as enquired</Button>{!canEdit && <p className="mt-2 text-xs text-muted-foreground">Use this event's private organiser key to save the status.</p>}</div>}
  </SheetContent></Sheet>;
}