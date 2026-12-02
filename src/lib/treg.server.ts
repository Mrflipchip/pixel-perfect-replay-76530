import { TREG_BASE, TREG_ENDPOINTS, fromEmailReverse, fromLeads, fromProfile, lookupUrl, type Found } from "./treg-enrich";

/** True once the Treg token is added as a secret in Lovable Cloud. */
export const tregReady = () => !!process.env["TREG_TOKEN"];

async function call(endpoint: string, body: unknown, ms: number): Promise<unknown> {
  const token = process.env["TREG_TOKEN"];
  if (!token) throw new Error("Treg is not connected yet.");
  const res = await fetch(`${TREG_BASE}/${endpoint}`, {
    method: "POST",
    headers: { "content-type": "application/json", "X-Treg-Token": token, "X-Treg-Route-Max-Cost": "0.02" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms),
  });
  if (!res.ok) throw new Error(`Treg answered ${res.status}`);
  return res.json();
}

/** Looks up one person by LinkedIn link: the cheap enrich first, then the routed profile as a backup. */
export async function lookupLinkedIn(raw: string | null | undefined, ms = 8000): Promise<Found | null> {
  const url = lookupUrl(raw);
  if (!url) return null;
  try {
    const hit = fromLeads(await call(TREG_ENDPOINTS.linkedin, { items: [{ linkedin_url: url }], limit_per_item: 1 }, ms));
    if (hit) return hit;
  } catch (e) {
    console.error("treg enrich failed:", (e as Error).message);
  }
  try {
    return fromProfile(await call(TREG_ENDPOINTS.profile, { linkedin_url: url }, ms));
  } catch (e) {
    console.error("treg profile failed:", (e as Error).message);
    return null;
  }
}

/** Looks up one person by their work email. Charged only when someone is found. */
export async function lookupEmail(email: string, ms = 8000): Promise<(Found & { linkedin: string | null }) | null> {
  try {
    return fromEmailReverse(await call(TREG_ENDPOINTS.email, { email }, ms));
  } catch (e) {
    console.error("treg email lookup failed:", (e as Error).message);
    return null;
  }
}
