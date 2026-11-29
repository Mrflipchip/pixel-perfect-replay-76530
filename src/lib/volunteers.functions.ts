import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { maskEmail } from "./checkin";
import {
  bestClubs, briefSettingsSchema, buildVolunteerEmail, canCheckIn, canJoinPool, canMove, clubNote, draftRoles, draftShiftTimes, openRoles, parsePeople,
  poolMatches, rolePost, roleInputSchema, rota, shiftEmailDate, shiftInputSchema, shiftLink, signupInputSchema, signupLink, skipReason, visibleEmail,
  volunteerCodeSchema, VOLUNTEER_EMAIL_KINDS, volunteerTokenSchema, type Club, type PoolMember, type Volunteer, type VolunteerEmailKind,
} from "./volunteers";

const keyInput = z.object({ key: z.string().max(100).default("") });
const kindSchema = z.enum(VOLUNTEER_EMAIL_KINDS);
const idInput = keyInput.extend({ id: z.string().uuid() });
const server = () => import("./volunteers.server");
async function organiserName(db: Awaited<ReturnType<Awaited<ReturnType<typeof server>>["adminDb"]>>, eventId: string) {
  const { data } = await db.from("mail_connections").select("provider,from_address,from_name").eq("event_id", eventId).maybeSingle();
  return { connection: data, name: data?.from_name || "Your organiser" };
}

export const getCrewDesk = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.parse(d))
  .handler(async ({ data }) => {
    const { organiserScope, crewData, SetupNeeded, must } = await server();
    try {
      const scope = await organiserScope(data.key);
      if (!scope) return { found: false as const };
      const { db, event } = scope;
      const [crew, sender, clubs, pool] = await Promise.all([
        crewData(db, event.id), organiserName(db, event.id),
        db.from("volunteer_clubs").select("*").limit(500),
        db.from("volunteer_pool").select("id,name,email,city,roles,shifts_done,opted_in").eq("opted_in", true).limit(2000),
      ]);
      const summary = rota(crew.roles, crew.shifts, crew.volunteers);
      const open = openRoles(crew.roles, crew.shifts, crew.volunteers);
      const link = signupLink(event.volunteer_code);
      const now = new Date().toISOString();
      const roleNames = open.map(r => r.name);
      const best = bestClubs(must(clubs, "Could not load the city list.") as Club[], event.city, roleNames.length ? roleNames : crew.roles.map(r => r.name));
      return {
        found: true as const, setupNeeded: false as const,
        event: { id: event.id, name: event.name, event_date: event.event_date, venue: event.venue, city: event.city, capacity: event.capacity ?? null, timezone: event.timezone ?? "UTC" },
        settings: { contact: event.volunteer_contact ?? "", meeting_point: event.volunteer_meeting_point ?? "", signup_open: event.volunteer_signup_open },
        signup: { link, post: rolePost(event, open, link) },
        connection: sender.connection ? { provider: sender.connection.provider, from_address: sender.connection.from_address } : null,
        roles: crew.roles, shifts: crew.shifts, rota: summary, shiftEmailOn: shiftEmailDate(event.event_date),
        crew: crew.volunteers.map(v => ({
          id: v.id, name: v.name, email: visibleEmail(v), source: v.source, status: v.status, preferred_role_id: v.preferred_role_id, shift_id: v.shift_id,
          availability: v.availability, pool_opt_in: v.pool_opt_in, checked_in_at: v.checked_in_at, link: shiftLink(v.token),
          emails: Object.fromEntries(VOLUNTEER_EMAIL_KINDS.map(kind => [kind, { skip: skipReason(kind, v, crew.log, now), last: crew.log.find(l => l.volunteer_id === v.id && l.kind === kind)?.status ?? null }])) as Record<VolunteerEmailKind, { skip: string | null; last: string | null }>,
        })),
        clubs: best.map(c => ({ ...c, note: clubNote(event, c, open, link, sender.name) })),
        pool: poolMatches(must(pool, "Could not load the crew pool.") as PoolMember[], event.city, roleNames, crew.volunteers.map(v => v.email)),
      };
    } catch (error) {
      if (error instanceof SetupNeeded) return { found: true as const, setupNeeded: true as const };
      throw error;
    }
  });

export const draftStarterRoles = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.parse(d))
  .handler(async ({ data }) => {
    const { requireOrganiser, check, must } = await server();
    const { db, event } = await requireOrganiser(data.key);
    const existing = must(await db.from("volunteer_roles").select("id").eq("event_id", event.id).limit(1), "Could not check roles.");
    if (existing.length) throw new Error("This event already has roles. Edit them instead.");
    const drafts = draftRoles(event.capacity);
    const roles = must(await db.from("volunteer_roles").insert(drafts.map((r, i) => ({ event_id: event.id, name: r.name, brief: r.brief, sort: i }))).select("id,name"), "Could not save the roles.");
    const shifts = drafts.flatMap(r => {
      const times = draftShiftTimes(event.event_date, r.offsetMinutes, r.minutes);
      const role = roles.find(x => x.name === r.name);
      return times && role ? [{ event_id: event.id, role_id: role.id, ...times, needed: r.needed, location: null }] : [];
    });
    if (shifts.length) check(await db.from("volunteer_shifts").insert(shifts), "Roles saved, but the shifts could not be saved.");
    return { roles: roles.length, shifts: shifts.length };
  });

export const saveRole = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.extend({ id: z.string().uuid().optional(), role: roleInputSchema }).parse(d))
  .handler(async ({ data }) => {
    const { requireOrganiser, check, must } = await server();
    const { db, event } = await requireOrganiser(data.key);
    if (data.id) { check(await db.from("volunteer_roles").update(data.role).eq("id", data.id).eq("event_id", event.id), "Could not save the role."); return { id: data.id }; }
    const count = must(await db.from("volunteer_roles").select("id").eq("event_id", event.id), "Could not save the role.").length;
    if (count >= 30) throw new Error("An event can have up to 30 roles.");
    const row = must(await db.from("volunteer_roles").insert({ ...data.role, event_id: event.id, sort: count }).select("id").single(), "Could not save the role.");
    return { id: row.id };
  });

export const deleteRole = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data }) => {
    const { requireOrganiser, check, must } = await server();
    const { db, event } = await requireOrganiser(data.key);
    check(await db.from("volunteer_roles").delete().eq("id", data.id).eq("event_id", event.id), "Could not remove the role.");
    return { removed: true };
  });

export const saveShift = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.extend({ id: z.string().uuid().optional(), shift: shiftInputSchema }).parse(d))
  .handler(async ({ data }) => {
    const { requireOrganiser, check, must } = await server();
    const { db, event } = await requireOrganiser(data.key);
    const role = check(await db.from("volunteer_roles").select("id").eq("id", data.shift.role_id).eq("event_id", event.id).maybeSingle(), "Could not save the shift.");
    if (!role) throw new Error("That role is not on this event.");
    const row = { ...data.shift, location: data.shift.location || null };
    if (data.id) { check(await db.from("volunteer_shifts").update(row).eq("id", data.id).eq("event_id", event.id), "Could not save the shift."); return { id: data.id }; }
    const saved = must(await db.from("volunteer_shifts").insert({ ...row, event_id: event.id }).select("id").single(), "Could not save the shift.");
    return { id: saved.id };
  });

export const deleteShift = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data }) => {
    const { requireOrganiser, check, must } = await server();
    const { db, event } = await requireOrganiser(data.key);
    check(await db.from("volunteer_shifts").delete().eq("id", data.id).eq("event_id", event.id), "Could not remove the shift.");
    return { removed: true };
  });

export const addOwnCrowd = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.extend({ text: z.string().max(20000), role_id: z.string().uuid().nullable().default(null) }).parse(d))
  .handler(async ({ data }) => {
    const { requireOrganiser, check, must } = await server();
    const { db, event } = await requireOrganiser(data.key);
    const { people, invalid } = parsePeople(data.text);
    if (!people.length) throw new Error(invalid.length ? "No valid name and email found. Use one person per line, like: Sam Lee, sam@email.com" : "Add at least one name and email.");
    if (people.length > 200) throw new Error("Add up to 200 people at a time.");
    if (data.role_id) { const role = check(await db.from("volunteer_roles").select("id").eq("id", data.role_id).eq("event_id", event.id).maybeSingle(), "Could not check the role."); if (!role) throw new Error("That role is not on this event."); }
    const rows = people.map(p => ({ ...p, event_id: event.id, source: "own_crowd", status: "invited", preferred_role_id: data.role_id }));
    const saved = must(await db.from("volunteers").upsert(rows, { onConflict: "event_id,email", ignoreDuplicates: true }).select("id"), "Could not add those people.");
    return { added: saved.length, alreadyOn: people.length - saved.length, invalid };
  });

export const updateCrewMember = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => idInput.extend({ status: z.enum(["confirmed", "declined"]).optional(), shift_id: z.string().uuid().nullable().optional() }).parse(d))
  .handler(async ({ data }) => {
    const { requireOrganiser, check, must } = await server();
    const { db, event } = await requireOrganiser(data.key);
    const member = check(await db.from("volunteers").select("status").eq("id", data.id).eq("event_id", event.id).maybeSingle(), "Could not load that person.");
    if (!member) throw new Error("That person is not on this crew.");
    const patch: { status?: string; shift_id?: string | null; responded_at?: string } = {};
    if (data.status) {
      if (!canMove(member.status, data.status, "organiser")) throw new Error(`Cannot change ${member.status} to ${data.status}.`);
      patch.status = data.status;
      if (data.status === "declined") patch.shift_id = null;
    }
    if (data.shift_id !== undefined && data.status !== "declined") {
      if (data.shift_id) { const shift = check(await db.from("volunteer_shifts").select("id").eq("id", data.shift_id).eq("event_id", event.id).maybeSingle(), "Could not check the shift."); if (!shift) throw new Error("That shift is not on this event."); }
      patch.shift_id = data.shift_id;
    }
    if (!Object.keys(patch).length) return { changed: false };
    // The status in the filter stops two tabs overwriting each other's decision.
    check(await db.from("volunteers").update(patch).eq("id", data.id).eq("event_id", event.id).eq("status", member.status), "Could not save that change.");
    return { changed: true };
  });

export const removeCrewMember = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => idInput.parse(d))
  .handler(async ({ data }) => {
    const { requireOrganiser, check, must } = await server();
    const { db, event } = await requireOrganiser(data.key);
    check(await db.from("volunteers").delete().eq("id", data.id).eq("event_id", event.id), "Could not remove that person.");
    return { removed: true };
  });

export const saveCrewSettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.extend({ settings: briefSettingsSchema.extend({ signup_open: z.boolean() }) }).parse(d))
  .handler(async ({ data }) => {
    const { requireOrganiser, check, must } = await server();
    const { db, event } = await requireOrganiser(data.key);
    check(await db.from("events").update({ volunteer_contact: data.settings.contact || null, volunteer_meeting_point: data.settings.meeting_point || null, volunteer_signup_open: data.settings.signup_open }).eq("id", event.id), "Could not save crew settings.");
    return { saved: true };
  });

export const inviteFromPool = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.extend({ ids: z.array(z.string().uuid()).min(1).max(20) }).parse(d))
  .handler(async ({ data }) => {
    const { requireOrganiser, check, must } = await server();
    const { db, event } = await requireOrganiser(data.key);
    const members = must(await db.from("volunteer_pool").select("name,email,city").in("id", data.ids).eq("opted_in", true), "Could not load the crew pool.");
    const place = (event.city ?? "").trim().toLowerCase();
    const eligible = members.filter(m => !place || (m.city ?? "").trim().toLowerCase() === place);
    if (!eligible.length) return { added: 0 };
    const saved = must(await db.from("volunteers").upsert(eligible.map(m => ({ event_id: event.id, name: m.name, email: m.email, source: "pool", status: "invited" })), { onConflict: "event_id,email", ignoreDuplicates: true }).select("id"), "Could not invite from the pool.");
    return { added: saved.length };
  });

async function emailPlan(key: string, kind: VolunteerEmailKind) {
  const { requireOrganiser, crewData } = await server();
  const { db, event } = await requireOrganiser(key);
  const [crew, sender] = await Promise.all([crewData(db, event.id), organiserName(db, event.id)]);
  const now = new Date().toISOString();
  const rows = crew.volunteers.map(v => {
    const shift = crew.shifts.find(s => s.id === v.shift_id) ?? null;
    const role = crew.roles.find(r => r.id === (shift?.role_id ?? v.preferred_role_id)) ?? null;
    return { volunteer: v, reason: skipReason(kind, v, crew.log, now), email: buildVolunteerEmail(kind, { event, volunteer: v, role, shift, organiser: sender.name }) };
  });
  return { db, event, connection: sender.connection, rows };
}

export const previewCrewEmails = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.extend({ kind: kindSchema }).parse(d))
  .handler(async ({ data }) => {
    const plan = await emailPlan(data.key, data.kind);
    return { emails: plan.rows.map(r => ({ id: r.volunteer.id, name: r.volunteer.name, email: maskEmail(r.volunteer.email), subject: r.email.subject, body_text: r.email.body_text, skip: r.reason })) };
  });

export const sendCrewEmails = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => keyInput.extend({ kind: kindSchema, ids: z.array(z.string().uuid()).max(500).optional() }).parse(d))
  .handler(async ({ data }) => {
    const plan = await emailPlan(data.key, data.kind);
    if (!plan.connection) throw new Error("Connect your inbox on the Guest emails page first.");
    const { deliverEmail } = await import("./guest-emails.server");
    const counts = { sent: 0, skipped: 0, failed: 0 };
    let lastAttempt = 0;
    for (const row of plan.rows) {
      if (data.ids && !data.ids.includes(row.volunteer.id)) continue;
      if (row.reason) { counts.skipped++; continue; }
      // The unique (volunteer, kind) row claims the send before the provider call, so a retry never emails twice.
      const { data: claimed, error } = await plan.db.from("volunteer_emails").insert({ event_id: plan.event.id, volunteer_id: row.volunteer.id, kind: data.kind, to_address: row.volunteer.email, subject: row.email.subject, body_text: row.email.body_text, status: "sending", provider: plan.connection.provider }).select("id").single();
      if (error?.code === "23505") { counts.skipped++; continue; }
      if (error || !claimed) throw new Error("Could not record the email. Sending stopped to avoid duplicates.");
      const delay = Math.max(0, 1000 - (Date.now() - lastAttempt));
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      lastAttempt = Date.now();
      let delivered: Awaited<ReturnType<typeof deliverEmail>>;
      try {
        delivered = await deliverEmail(plan.db, plan.event.id, row.email, row.volunteer.email);
      } catch {
        // Nothing went out, so free the claim and let the organiser try again later.
        await plan.db.from("volunteer_emails").delete().eq("id", claimed.id);
        counts.failed++;
        continue;
      }
      // It went out: keep the claim even if the record update fails, so it is never sent twice.
      await plan.db.from("volunteer_emails").update({ status: "sent", sent_at: new Date().toISOString(), provider: delivered.provider, provider_message_id: delivered.messageId }).eq("id", claimed.id);
      counts.sent++;
    }
    return counts;
  });

export const copyCrewMessage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => idInput.extend({ kind: kindSchema }).parse(d))
  .handler(async ({ data }) => {
    const plan = await emailPlan(data.key, data.kind);
    const row = plan.rows.find(r => r.volunteer.id === data.id);
    if (!row) throw new Error("That person is not on this crew.");
    // A pool member's address stays hidden until they accept; the message itself is still copyable.
    return { to: visibleEmail(row.volunteer), subject: row.email.subject, body: row.email.body_text, link: row.email.link };
  });

// Public crew sign up page (F17). The code grants nothing beyond applying.
export const getCrewSignup = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ code: z.string().max(40).default("") }).parse(d))
  .handler(async ({ data }) => {
    const valid = volunteerCodeSchema.safeParse(data.code);
    if (!valid.success) return { found: false as const };
    const { adminDb, check, must, crewData, SetupNeeded } = await server();
    try {
      const db = await adminDb();
      const event = check(await db.from("events").select("id,name,event_date,venue,city,guest_form_closes_at,volunteer_signup_open").eq("volunteer_code", valid.data).maybeSingle(), "Could not load this page.");
      if (!event) return { found: false as const };
      const { eventTimezone } = await import("./guest-emails");
      const crew = await crewData(db, event.id);
      return { found: true as const, open: event.volunteer_signup_open, event: { name: event.name, event_date: event.event_date, venue: event.venue, city: event.city, timezone: eventTimezone(event) }, roles: openRoles(crew.roles, crew.shifts, crew.volunteers) };
    } catch (error) {
      if (error instanceof SetupNeeded) return { found: false as const };
      throw error;
    }
  });

export const submitCrewSignup = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => signupInputSchema.parse(d))
  .handler(async ({ data }) => {
    const { adminDb, check, must } = await server();
    const db = await adminDb();
    const event = check(await db.from("events").select("id,volunteer_signup_open").eq("volunteer_code", data.code).maybeSingle(), "Could not send your details.");
    if (!event || !event.volunteer_signup_open) throw new Error("Crew sign up is closed for this event.");
    if (data.role_id) { const role = check(await db.from("volunteer_roles").select("id").eq("id", data.role_id).eq("event_id", event.id).maybeSingle(), "Could not send your details."); if (!role) throw new Error("Pick one of the roles listed."); }
    const saved = must(await db.from("volunteers").upsert({ event_id: event.id, name: data.name, email: data.email, source: "signup", status: "applied", preferred_role_id: data.role_id, availability: data.availability || null, pool_opt_in: data.pool_opt_in }, { onConflict: "event_id,email", ignoreDuplicates: true }).select("token"), "Could not send your details.");
    // The same reply either way, so the form never reveals who has already applied.
    return { ok: true, link: saved[0] ? shiftLink(saved[0].token) : null };
  });

// The crew member's own page: answer an invite, read the brief, check in, join the pool (F18).
const tokenInput = z.object({ t: z.string().max(64).default("") });
export const getShiftPage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => tokenInput.parse(d))
  .handler(async ({ data }) => {
    const valid = volunteerTokenSchema.safeParse(data.t);
    if (!valid.success) return { found: false as const };
    const { tokenScope, crewData, SetupNeeded } = await server();
    try {
      const scope = await tokenScope(valid.data);
      if (!scope) return { found: false as const };
      const { db, volunteer: v, event } = scope;
      const crew = await crewData(db, event.id);
      const shift = crew.shifts.find(s => s.id === v.shift_id) ?? null;
      const role = crew.roles.find(r => r.id === (shift?.role_id ?? v.preferred_role_id)) ?? null;
      const { name: organiser } = await organiserName(db, event.id);
      const now = new Date().toISOString();
      const pool = await db.from("volunteer_pool").select("opted_in").eq("email", v.email).maybeSingle();
      return {
        found: true as const, now,
        me: { firstName: v.name.trim().split(/\s+/)[0] ?? v.name, status: v.status, checked_in_at: v.checked_in_at, inPool: pool.data?.opted_in ?? null },
        event: { name: event.name, event_date: event.event_date, venue: event.venue, city: event.city, timezone: event.timezone, contact: event.volunteer_contact || organiser, meeting_point: event.volunteer_meeting_point },
        role: role ? { name: role.name, brief: role.brief } : null,
        shift: shift ? { starts_at: shift.starts_at, ends_at: shift.ends_at, location: shift.location } : null,
        team: shift ? crew.volunteers.filter(x => x.shift_id === shift.id && x.status === "confirmed" && x.id !== v.id).map(x => x.name.trim().split(/\s+/)[0] ?? "") : [],
        choices: v.status === "invited" ? openRoles(crew.roles, crew.shifts, crew.volunteers).flatMap(r => crew.shifts.filter(s => s.role_id === r.id && rota(crew.roles, crew.shifts, crew.volunteers).shifts.find(x => x.id === s.id)?.open).map(s => ({ id: s.id, role: r.name, starts_at: s.starts_at, ends_at: s.ends_at }))) : [],
        canCheckIn: canCheckIn(v, shift, now), canJoinPool: canJoinPool(v, event.event_date, now),
      };
    } catch (error) {
      if (error instanceof SetupNeeded) return { found: false as const };
      throw error;
    }
  });

export const answerCrewInvite = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ t: volunteerTokenSchema, answer: z.enum(["yes", "no"]), shift_id: z.string().uuid().nullable().default(null) }).parse(d))
  .handler(async ({ data }) => {
    const { tokenScope, crewData, check, must } = await server();
    const scope = await tokenScope(data.t);
    if (!scope) throw new Error("This link is not valid");
    const { db, volunteer: v, event } = scope;
    const to = data.answer === "yes" ? "confirmed" : "declined";
    if (!canMove(v.status, to, "volunteer")) throw new Error("You have already answered. Contact the organiser to change it.");
    let shiftId: string | null = null;
    if (to === "confirmed" && data.shift_id) {
      const crew = await crewData(db, event.id);
      const open = rota(crew.roles, crew.shifts, crew.volunteers).shifts.find(s => s.id === data.shift_id)?.open ?? 0;
      if (!open) throw new Error("That shift has just filled. Pick another one.");
      shiftId = data.shift_id;
    }
    check(await db.from("volunteers").update({ status: to, shift_id: shiftId, responded_at: new Date().toISOString() }).eq("id", v.id).eq("status", "invited"), "Could not save your answer.");
    return { status: to };
  });

export const crewCheckIn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ t: volunteerTokenSchema }).parse(d))
  .handler(async ({ data }) => {
    const { tokenScope, check, must } = await server();
    const scope = await tokenScope(data.t);
    if (!scope) throw new Error("This link is not valid");
    const { db, volunteer: v } = scope;
    const shift = v.shift_id ? check(await db.from("volunteer_shifts").select("starts_at,ends_at").eq("id", v.shift_id).maybeSingle(), "Could not load your shift.") : null;
    if (!canCheckIn(v, shift, new Date().toISOString())) throw new Error("Check in opens 3 hours before your shift starts.");
    check(await db.from("volunteers").update({ checked_in_at: new Date().toISOString() }).eq("id", v.id).is("checked_in_at", null), "Could not check you in.");
    return { checkedIn: true };
  });

export const setPoolChoice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ t: volunteerTokenSchema, join: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { tokenScope, check, must } = await server();
    const scope = await tokenScope(data.t);
    if (!scope) throw new Error("This link is not valid");
    const { db, volunteer: v, event } = scope;
    if (!canJoinPool(v as Volunteer, event.event_date, new Date().toISOString())) throw new Error("You can join the crew pool once the event has started.");
    const existing = check(await db.from("volunteer_pool").select("id,roles,shifts_done").eq("email", v.email).maybeSingle(), "Could not save your choice.");
    if (!data.join) {
      if (existing) check(await db.from("volunteer_pool").update({ opted_in: false }).eq("id", existing.id), "Could not save your choice.");
      check(await db.from("volunteers").update({ pool_opt_in: false }).eq("id", v.id), "Could not save your choice.");
      return { inPool: false };
    }
    const role = v.shift_id ? check(await db.from("volunteer_shifts").select("role_id").eq("id", v.shift_id).maybeSingle(), "Could not save your choice.") : null;
    const roleName = role ? check(await db.from("volunteer_roles").select("name").eq("id", role.role_id).maybeSingle(), "Could not save your choice.")?.name : null;
    const roles = Array.from(new Set([...(existing?.roles ?? []), ...(roleName ? [roleName] : [])]));
    const done = (existing?.shifts_done ?? 0) + (v.checked_in_at && (!existing || !v.pool_opt_in) ? 1 : 0);
    if (existing) check(await db.from("volunteer_pool").update({ opted_in: true, roles, shifts_done: done, name: v.name, city: event.city }).eq("id", existing.id), "Could not save your choice.");
    else check(await db.from("volunteer_pool").insert({ email: v.email, name: v.name, city: event.city, roles, shifts_done: done }), "Could not save your choice.");
    check(await db.from("volunteers").update({ pool_opt_in: true }).eq("id", v.id), "Could not save your choice.");
    return { inPool: true };
  });
