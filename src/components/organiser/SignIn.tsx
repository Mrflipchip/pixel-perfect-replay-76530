import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Loader2, MailCheck } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { sendSignInLink, useOrganiser } from "@/hooks/use-organiser";
import { isEmail } from "@/lib/organiser";

const HUE = 275;

/** Email link sign in, in the event home style. No passwords to remember. */
export function SignIn({ next, saving }: { next: string; saving: boolean }) {
  const who = useOrganiser();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (who.status === "signed-in") void navigate({ href: next, replace: true });
  }, [who.status, next, navigate]);

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!isEmail(email)) return setError("That doesn't look like an email address.");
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
    <main className="flex min-h-dvh items-center justify-center bg-background p-4">
      <section className="relative w-full max-w-md overflow-hidden rounded-3xl p-6 text-white sm:p-8" style={{ backgroundColor: `oklch(0.2 0.04 ${HUE})` }}>
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full opacity-40 blur-3xl" style={{ backgroundColor: `oklch(0.6 0.21 ${HUE - 17})` }} />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-10 size-56 rounded-full opacity-30 blur-3xl" style={{ backgroundColor: `oklch(0.6 0.24 ${HUE + 20})` }} />
        <div className="relative">
          <p className="text-sm font-medium text-[var(--lime)]">Ripple</p>
          <AnimatePresence mode="wait" initial={false}>
            {sent ? (
              <motion.div key="sent" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <MailCheck className="mt-6 size-10 text-[var(--lime)]" />
                <h1 className="mt-3 text-2xl font-semibold tracking-tight">Check your inbox</h1>
                <p className="mt-2 text-white/70">We sent a sign in link to <span className="font-medium text-white">{email.trim()}</span>. Open it on this device and you'll land on your events{saving ? ", with this one saved" : ""}.</p>
                <div className="mt-6 flex flex-wrap gap-2 text-sm">
                  <button onClick={() => void send()} disabled={busy} className="rounded-xl bg-white/10 px-3.5 py-2 font-medium hover:bg-white/15 disabled:opacity-50">{busy ? "Sending" : "Send it again"}</button>
                  <button onClick={() => { setSent(false); setError(null); }} className="rounded-xl px-3.5 py-2 font-medium text-white/70 hover:text-white">Use a different email</button>
                </div>
              </motion.div>
            ) : (
              <motion.form key="form" onSubmit={send} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <h1 className="mt-6 text-2xl font-semibold tracking-tight">{saving ? "Save your event" : "Sign in to Ripple"}</h1>
                <p className="mt-2 text-white/70">{saving ? "Add your email and your event stays with you, on any device." : "We'll email you a link. No password needed."}</p>
                <label htmlFor="email" className="mt-6 block text-sm text-white/70">Email</label>
                <div className="mt-1.5 flex items-center gap-2 rounded-2xl bg-white/10 p-1.5 pl-4 ring-1 ring-white/15 focus-within:ring-[var(--lime)]/60">
                  <input id="email" type="email" autoComplete="email" inputMode="email" autoFocus value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} placeholder="you@example.com" className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-white/40" />
                  <button type="submit" disabled={busy || !email.trim()} className="flex items-center gap-1.5 rounded-xl bg-[var(--lime)] px-3.5 py-2 text-sm font-semibold text-[oklch(0.2_0.04_275)] disabled:opacity-40">
                    {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}Send link
                  </button>
                </div>
                {error && <p role="alert" className="mt-2 text-sm text-[oklch(0.82_0.12_25)]">{error}</p>}
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </section>
    </main>
  );
}
