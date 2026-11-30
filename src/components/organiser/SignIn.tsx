import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Loader2, MailCheck } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { sendSignInLink, useOrganiser } from "@/hooks/use-organiser";
import { isEmail } from "@/lib/organiser";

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
    <main className="quiet flex min-h-dvh items-center justify-center bg-card p-4 text-foreground">
      <section className="w-full max-w-sm">
        <p className="text-[13px] font-medium text-muted-foreground">Ripple</p>
        <AnimatePresence mode="wait" initial={false}>
          {sent ? (
            <motion.div key="sent" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
              <span className="mt-6 flex size-10 items-center justify-center rounded-lg bg-background surface"><MailCheck className="size-5" /></span>
              <h1 className="mt-4 text-[26px] font-semibold leading-tight tracking-[-0.03em]">Check your inbox</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">We sent a sign in link to <span className="font-medium text-foreground">{email.trim()}</span>. Open it on this device and you'll land on your events{saving ? ", with this one saved" : ""}.</p>
              <div className="mt-6 flex flex-wrap gap-2 text-sm">
                <button type="button" onClick={() => void send()} disabled={busy} className="rim-pale h-9 px-3.5">{busy ? "Sending" : "Send it again"}</button>
                <button type="button" onClick={() => { setSent(false); setError(null); }} className="h-9 rounded-md px-3 font-medium text-muted-foreground hover:text-foreground">Use a different email</button>
              </div>
            </motion.div>
          ) : (
            <motion.form key="form" onSubmit={send} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
              <h1 className="mt-6 text-[26px] font-semibold leading-tight tracking-[-0.03em]">{saving ? "Save your event" : "Sign in"}</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{saving ? "Add your email and your event stays with you, on any device." : "We'll email you a link. No password needed."}</p>
              <label htmlFor="email" className="mt-7 block text-[13px] font-medium">Email</label>
              <input id="email" type="email" autoComplete="email" inputMode="email" autoFocus value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} placeholder="you@example.com"
                aria-invalid={!!error} aria-describedby={error ? "email-error" : undefined}
                className="mt-1.5 h-11 w-full rounded-lg bg-background px-3.5 text-[15px] outline-none surface placeholder:text-muted-foreground focus:shadow-[0_0_0_1.5px_var(--foreground)]" />
              {error && <p id="email-error" role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
              <button type="submit" disabled={busy || !email.trim()} className="rim mt-4 flex h-11 w-full items-center justify-center gap-2 text-[15px]">
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}{busy ? "Sending" : "Email me a link"}{busy ? null : <ArrowRight className="size-4" />}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </section>
    </main>
  );
}
