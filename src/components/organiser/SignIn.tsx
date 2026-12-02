import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Loader2, Mail, MailCheck, Waves } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { sendSignInLink, useOrganiser } from "@/hooks/use-organiser";
import { isEmail } from "@/lib/organiser";
import { Button } from "@/components/ui/button";
import { SignInBackdrop } from "./SignInBackdrop";

/** Email link sign in, in the event home style. No passwords to remember. */
export function SignIn({ next, saving }: { next: string; saving: boolean }) {
  const who = useOrganiser();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  // "Complete" moment between a successful send and the check your inbox view.
  const [done, setDone] = useState(false);
  const doneTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(doneTimer.current), []);
  const [error, setError] = useState<string | null>(null);
  const [ripple, setRipple] = useState(0);
  const reduce = useReducedMotion();
  // Real refraction needs an SVG filter inside backdrop-filter, which only Chromium draws; other browsers keep the frosted blur.
  const [liquid, setLiquid] = useState(false);
  useEffect(() => setLiquid(/Chrome\/\d+/.test(navigator.userAgent)), []);
  // A specular highlight that slides across the glass with the pointer.
  const shine = (e: ReactPointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--shine-x", `${((e.clientX - box.left) / box.width) * 100}%`);
    e.currentTarget.style.setProperty("--shine-y", `${((e.clientY - box.top) / box.height) * 100}%`);
  };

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
      if (!sent) {
        setDone(true);
        doneTimer.current = setTimeout(() => setSent(true), reduce ? 700 : 1600);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the link. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="signin-scene relative isolate flex min-h-dvh items-center justify-center overflow-hidden bg-background px-5 py-12 text-foreground">
      <SignInBackdrop />
      <svg aria-hidden width="0" height="0" className="absolute">
        <filter id="signin-liquid" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.009" numOctaves="2" seed="7" result="noise" />
          <feGaussianBlur in="noise" stdDeviation="3" result="soft" />
          <feDisplacementMap in="SourceGraphic" in2="soft" scale="70" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <section onPointerMove={shine} className="signin-card relative w-full max-w-[30rem] p-7 text-center sm:p-10">
        <span aria-hidden className={`signin-liquid ${liquid ? "is-liquid" : ""}`} />
        <div className="relative z-[1]">
          <p className="signin-brand flex items-center justify-center gap-2.5 font-bold"><Waves className="size-6 text-[#e8550f]" />Ripple</p>
          <AnimatePresence mode="wait" initial={false}>
            {sent ? (
              <motion.div key="sent" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ delay: reduce ? 0 : 0.3 }}>
                <MailCheck className="mx-auto mt-8 size-10 text-primary" />
                <h1 className="signin-title mt-4 font-extrabold">Check your inbox</h1>
                <p role="status" className="signin-lead mt-4 text-muted-foreground">A sign in link is on its way to <span className="font-semibold text-foreground break-all">{email.trim()}</span>. Open it on this device to see your events{saving ? ", with this one saved" : ""}.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-2 text-sm">
                  <Button variant="secondary" onClick={() => void send()} disabled={busy}>{busy ? "Sending" : "Send it again"}</Button>
                  <Button variant="ghost" onClick={() => { setSent(false); setDone(false); setError(null); }}>Use a different email</Button>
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
                  {/* Solid from the start; on hover the arrow's line stretches; on send the arrow dissolves into ripples. */}
                  <Button type="submit" disabled={busy || done} className={`signin-cta ${done ? "signin-cta-done" : ""} relative h-[3.25rem] w-full justify-center overflow-hidden rounded-lg px-4 text-base font-bold disabled:opacity-100`}>
                    <span className="signin-cta-label relative z-[1]" aria-live="polite">{done ? "Complete" : busy ? "Sending your link" : "Send sign in link"}</span>
                    <span aria-hidden className="relative inline-flex items-center">
                      <span key={`arrow-${ripple}`} className={`signin-arrow ${busy || done ? "signin-arrow-gone" : ""}`}>
                        <span className="signin-arrow-shaft" />
                        <svg viewBox="0 0 10 16" className="signin-arrow-head"><path d="M2 2l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      </span>
                      {ripple > 0 && !reduce && [0, 1, 2].map((n) => <span key={`ring-${ripple}-${n}`} className="signin-ring" style={{ animationDelay: `${n * 0.12}s` }} />)}
                      {busy && <Loader2 className="signin-spinner absolute right-0 animate-spin" />}
                      {/* On success a white fill ripples out from the arrow and the text turns black. */}
                      {done && <span className="signin-fill" />}
                      {done && <Check className="signin-check absolute right-0 z-[1]" />}
                    </span>
                  </Button>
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
