import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { eventTimezone, organiserKeySchema } from "./guest-emails";
import type { EmailLog, Role, Shift, Volunteer, VolunteerEvent } from "./volunteers";

type DB = SupabaseClient<Database>;
export const SETUP_NEEDED = "Crew needs its database update applied before it can be used.";

/** True when the crew tables or columns are not in the database yet (migration not applied). */
export function isMissingSchema(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return ["42P01", "42703", "PGRST204", "PGRST205"].includes(error.code ?? "") || /does not exist|could not find the (table|column)|schema cache/i.test(error.message ?? "");
}
export class SetupNeeded extends Error { constructor() { super(SETUP_NEEDED); } }
export function check<T>(result: { data: T; error: { code?: string; message?: string } | null }, message: string): T {
  if (isMissingSchema(result.error)) throw new SetupNeeded();
  if (result.error) throw new Error(message);
  return result.data;
}
export async function adminDb(): Promise<DB> { return (await import("@/integrations/supabase/client.server")).supabaseAdmin; }

const EVENT_FIELDS = "id,name,event_date,venue,city,guest_form_closes_at,capacity";
export type CrewEvent = VolunteerEvent & { id: string; volunteer_code: string; volunteer_signup_open: boolean };

/** Finds the event for a private organiser key. Returns null for unknown keys. */
export async function organiserScope(key: string) {
  const valid = organiserKeySchema.safeParse(key);
  if (!valid.success) return null;
  const db = await adminDb();
  const base = check(await db.from("events").select(EVENT_FIELDS).eq("organiser_key", valid.data).maybeSingle(), "Could not load the event.");
  if (!base) return null;
  const extra = must(await db.from("events").select("volunteer_code,volunteer_signup_open,volunteer_contact,volunteer_meeting_point").eq("id", base.id).single(), "Could not load crew settings.");
  const event: CrewEvent = { ...base, ...extra, timezone: eventTimezone(base) };
  return { db, event };
}
export async function requireOrganiser(key: string) {
  const scope = await organiserScope(key);
  if (!scope) throw new Error("This link is not valid");
  return scope;
}
export async function crewData(db: DB, eventId: string) {
  const [roles, shifts, volunteers, log] = await Promise.all([
    db.from("volunteer_roles").select("id,name,brief,sort").eq("event_id", eventId).order("sort").order("created_at"),
    db.from("volunteer_shifts").select("id,role_id,starts_at,ends_at,needed,location").eq("event_id", eventId).order("starts_at"),
    db.from("volunteers").select("id,name,email,source,status,preferred_role_id,shift_id,availability,token,pool_opt_in,responded_at,checked_in_at,created_at").eq("event_id", eventId).order("created_at").limit(1000),
    db.from("volunteer_emails").select("volunteer_id,kind,status,created_at,sent_at").eq("event_id", eventId).order("created_at", { ascending: false }).limit(5000),
  ]);
  return {
    roles: must(roles, "Could not load crew roles.") as Role[],
    shifts: must(shifts, "Could not load shifts.") as Shift[],
    volunteers: must(volunteers, "Could not load the crew.") as Volunteer[],
    log: must(log, "Could not load crew emails.") as EmailLog[],
  };
}
/** Finds a crew member by their own private token, with the event they help at. */
export async function tokenScope(token: string) {
  const db = await adminDb();
  const volunteer = check(await db.from("volunteers").select("id,event_id,name,email,source,status,preferred_role_id,shift_id,availability,token,pool_opt_in,responded_at,checked_in_at,created_at").eq("token", token).maybeSingle(), "Could not load your crew page.");
  if (!volunteer) return null;
  const event = must(await db.from("events").select(`${EVENT_FIELDS},volunteer_contact,volunteer_meeting_point`).eq("id", volunteer.event_id).single(), "Could not load the event.");
  return { db, volunteer, event: { ...event, timezone: eventTimezone(event) } };
}
/** Like check, for queries that always return data on success (lists, inserts, single rows). */
export function must<T>(result: { data: T; error: { code?: string; message?: string } | null }, message: string): NonNullable<T> {
  const data = check(result, message);
  if (data === null || data === undefined) throw new Error(message);
  return data as NonNullable<T>;
}
