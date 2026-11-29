import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type OrganiserState = { status: "loading" } | { status: "signed-out" } | { status: "signed-in"; email: string };

/** Who is signed in, kept current as the sign in link lands or the session ends. */
export function useOrganiser(): OrganiserState & { signOut: () => Promise<void> } {
  const [state, setState] = useState<OrganiserState>({ status: "loading" });
  useEffect(() => {
    let live = true;
    const apply = (email: string | undefined | null, hasSession: boolean) => {
      if (live) setState(hasSession ? { status: "signed-in", email: email ?? "" } : { status: "signed-out" });
    };
    supabase.auth.getSession().then(({ data }) => apply(data.session?.user.email, !!data.session)).catch(() => apply(null, false));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => apply(session?.user.email, !!session));
    return () => { live = false; sub.subscription.unsubscribe(); };
  }, []);
  return { ...state, signOut: async () => { await supabase.auth.signOut(); } };
}

/** Sends the email link. The link brings them back to `next` on this site, signed in. */
export async function sendSignInLink(email: string, next: string) {
  const redirect = `${window.location.origin}${next}`;
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirect, shouldCreateUser: true } });
  if (error) throw new Error(error.message.includes("rate") ? "Too many tries. Wait a minute, then try again." : "Could not send the link. Check the address and try again.");
}
