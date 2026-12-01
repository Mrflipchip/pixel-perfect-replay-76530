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
      <div aria-hidden className="signin-gradient pointer-events-none absolute inset-0 -z-10" />
      <section className="signin-glass relative w-full max-w-[460px] rounded-lg border p-7 sm:p-10">
        <div className="relative">
          <p className="flex items-center gap-2.5 text-lg font-bold"><Waves className="size-6 text-primary" />Ripple</p>
          <AnimatePresence mode="wait" initial={false}>
            {sent ? (
              <motion.div key="sent" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ delay: reduce ? 0 : 0.3 }}>
                <MailCheck className="mt-8 size-10 text-primary" />
                <h1 className="mt-4 text-[36px] font-extrabold leading-[1.1] tracking-normal">Check your inbox</h1>
                <p role="status" className="mt-4 text-[15px] leading-relaxed text-muted-foreground">A sign in link is on its way to <span className="font-semibold text-foreground break-all">{email.trim()}</span>. Open it on this device to see your events{saving ? ", with this one saved" : ""}.</p>
                <div className="mt-6 flex flex-wrap gap-2 text-sm">
                  <Button variant="secondary" onClick={() => void send()} disabled={busy}>{busy ? "Sending" : "Send it again"}</Button>
                  <Button variant="ghost" onClick={() => { setSent(false); setError(null); }}>Use a different email</Button>
                </div>
              </motion.div>
            ) : (
              <motion.form key="form" onSubmit={send} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15, delay: reduce ? 0 : 0.3 }}>
                <h1 className="mt-9 text-[40px] font-extrabold leading-[1.08] tracking-normal">{saving ? "Save your event" : "Your event awaits."}</h1>
                <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-muted-foreground">{saving ? "Add your email to keep your event with you, on any device." : "Sign in with an email link and pick up where you left off."}</p>
                <label htmlFor="email" className="mt-8 block text-[13px] font-semibold">Email address</label>
                <div className="mt-2 flex h-12 items-center gap-3 rounded-md border bg-background px-3.5 focus-within:ring-2 focus-within:ring-ring">
                  <Mail className="size-4 shrink-0 text-muted-foreground" />
                  <input id="email" type="email" autoComplete="email" inputMode="email" autoFocus value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} placeholder="you@example.com" aria-describedby={error ? "signin-error" : undefined} aria-invalid={Boolean(error)} className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-muted-foreground" />
                </div>
                <div className="relative mt-3">
                  <Button key={ripple} type="submit" disabled={busy || !email.trim()} className={`signin-cta h-12 w-full justify-between px-4 text-[15px] font-bold ${ripple && !reduce ? "signin-dissolve" : ""}`}>
                    {busy ? "Sending your link" : "Send sign in link"}{busy ? <Loader2 className="animate-spin" /> : <ArrowRight />}
                  </Button>
                  {ripple > 0 && !reduce && <span key={`ring-${ripple}`} aria-hidden className="signin-click-ring pointer-events-none absolute inset-0 rounded-md border border-primary" />}
                </div>
                <p className="mt-4 text-center text-xs text-muted-foreground">No password. Just your email.</p>
              </motion.form>
            )}
          </AnimatePresence>
          {error && <p id="signin-error" role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        </div>
      </section>
    </main>
  );
}
