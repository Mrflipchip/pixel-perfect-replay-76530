import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Loader2, Mail, MailCheck, Waves } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { sendSignInLink, useOrganiser } from "@/hooks/use-organiser";
import { isEmail } from "@/lib/organiser";
import { Button } from "@/components/ui/button";

/** Email link sign in, in the event home style. No passwords to remember. */
export function SignIn({ next, saving }: { next: string; saving: boolean }) {
  const who = useOrganiser();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ripple, setRipple] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (who.status === "signed-in") void navigate({ href: next, replace: true });
  }, [who.status, next, navigate]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 4000);
    return () => clearTimeout(timer);
  }, [error]);

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    if (!isEmail(email)) return setError("That doesn't look like an email address.");
    setRipple((n) => n + 1);
    setBusy(true);
    setError(null);
    try {
      await sendSignInLink(email, next);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the link. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="signin-scene relative isolate flex min-h-dvh items-center justify-center overflow-hidden bg-background px-5 py-12 text-foreground">
      <div aria-hidden className="signin-gradient pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`signin-blob signin-blob-${n}`} />)}
      </div>
      <section className="signin-glass relative w-full max-w-[30rem] rounded-2xl border p-7 text-center sm:p-10">
        <div className="relative">
          <p className="signin-brand flex items-center justify-center gap-2.5 font-bold"><Waves className="size-6 text-primary" />Ripple</p>
          <AnimatePresence mode="wait" initial={false}>
            {sent ? (
              <motion.div key="sent" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ delay: reduce ? 0 : 0.3 }}>
                <MailCheck className="mx-auto mt-8 size-10 text-primary" />
                <h1 className="signin-title mt-4 font-extrabold">Check your inbox</h1>
                <p role="status" className="signin-lead mt-4 text-muted-foreground">A sign in link is on its way to <span className="font-semibold text-foreground break-all">{email.trim()}</span>. Open it on this device to see your events{saving ? ", with this one saved" : ""}.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-2 text-sm">
                  <Button variant="secondary" onClick={() => void send()} disabled={busy}>{busy ? "Sending" : "Send it again"}</Button>
                  <Button variant="ghost" onClick={() => { setSent(false); setError(null); }}>Use a different email</Button>
                </div>
              </motion.div>
            ) : (
              <motion.form key="form" noValidate onSubmit={send} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15, delay: reduce ? 0 : 0.3 }}>
                <h1 className="signin-title mt-9 font-extrabold">{saving ? "Save your event" : "Your event awaits."}</h1>
                <p className="signin-lead mx-auto mt-4 max-w-[22rem] text-muted-foreground">{saving ? "Add your email to keep your event with you, on any device." : "Sign in with an email link and pick up where you left off."}</p>
                <label htmlFor="email" className="signin-label mt-8 block font-semibold">Email address</label>
                <div className="signin-field mt-2 flex items-center gap-3 rounded-lg px-3.5">
                  <Mail className="size-[1.125rem] shrink-0 text-foreground/70" />
                  <input id="email" type="email" autoComplete="email" inputMode="email" autoFocus value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} placeholder="you@example.com" aria-describedby={error ? "signin-error" : undefined} aria-invalid={Boolean(error)} className="min-w-0 flex-1 bg-transparent py-2 pr-7 text-center font-medium text-foreground outline-none placeholder:text-muted-foreground/80" />
                </div>
                <div className="relative mt-3">
                  <Button key={ripple} type="submit" disabled={busy || !email.trim()} className={`signin-cta h-[3.25rem] w-full justify-center rounded-lg px-4 text-base font-bold ${ripple && !reduce ? "signin-dissolve" : ""}`}>
                    {busy ? "Sending your link" : "Send sign in link"}{busy ? <Loader2 className="animate-spin" /> : <ArrowRight />}
                  </Button>
                  {ripple > 0 && !reduce && <span key={`ring-${ripple}`} aria-hidden className="signin-click-ring pointer-events-none absolute inset-0 rounded-md border border-primary" />}
                </div>
                <p className="signin-note mt-4 text-center text-muted-foreground">No password. Just your email.</p>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
          <AnimatePresence>
            {error && <motion.div key={error} id="signin-error" role="alert" initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }} transition={{ duration: reduce ? 0 : 0.2 }} className="signin-glass absolute inset-x-0 top-full z-10 mt-4 rounded-lg border px-4 py-3 text-center text-sm text-destructive">{error}</motion.div>}
          </AnimatePresence>
      </section>
    </main>
  );
}
