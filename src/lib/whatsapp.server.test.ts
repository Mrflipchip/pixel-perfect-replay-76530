// @ts-nocheck: a loose stand in for the database keeps this flow test short.
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { handleMessage, handleVerify, handleWebhook, verifySignature } from "./whatsapp.server";

type Row = Record<string, unknown>;
/** A tiny stand in for the database: enough of the query builder for the texting flow. */
function fakeDb(tables: Record<string, Row[]>) {
  let n = 0;
  return {
    tables,
    from(table: string) {
      const rows = (tables[table] ??= []);
      const filters: [string, unknown][] = [];
      let op: "select" | "insert" | "update" = "select";
      let payload: Row = {};
      let returning = false;
      const match = (r: Row) => filters.every(([k, v]) => r[k] === v);
      const run = () => {
        if (op === "insert") {
          if (table === "whatsapp_inbound" && rows.some((r) => r.wa_message_id === payload.wa_message_id)) return { data: null, error: { code: "23505", message: "duplicate" } };
          const row = { id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, status: "pending", ...payload };
          rows.push(row);
          return { data: returning ? [row] : null, error: null };
        }
        if (op === "update") {
          const hit = rows.filter(match);
          hit.forEach((r) => Object.assign(r, payload));
          return { data: returning ? hit : null, error: null };
        }
        return { data: rows.filter(match), error: null };
      };
      const q = {
        select() { if (op === "select") op = "select"; else returning = true; return q; },
        insert(row: Row) { op = "insert"; payload = row; return q; },
        update(row: Row) { op = "update"; payload = row; return q; },
        eq(k: string, v: unknown) { filters.push([k, v]); return q; },
        limit() { return q; },
        maybeSingle() { const r = run(); return Promise.resolve({ data: (r.data as Row[] | null)?.[0] ?? null, error: r.error }); },
        single() { const r = run(); return Promise.resolve({ data: (r.data as Row[] | null)?.[0] ?? null, error: r.error }); },
        then(res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) { return Promise.resolve(run()).then(res, rej); },
      };
      return q;
    },
  };
}

const NOW = new Date("2026-11-30T15:00:00Z");
const PHONE = "16465550100";
const setup = () => {
  const db = fakeDb({ events: [{ id: "ev1", name: "Ripple Test Night NYC", event_date: "2026-12-10", organiser_whatsapp: PHONE, capacity: 50, start_time: null }], event_changes: [], whatsapp_inbound: [] });
  const sent: { to: string; msg: { type: string; text: string; changeId?: string } }[] = [];
  const send = async (to: string, msg: { type: "text"; text: string } | { type: "buttons"; text: string; changeId: string }) => { sent.push({ to, msg }); return true; };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handle = (m: any) => handleMessage(db as any, send, m, NOW);
  return { db, sent, handle };
};

describe("texting flow", () => {
  it("asks first, then applies the change on Confirm", async () => {
    const { db, sent, handle } = setup();
    await handle({ id: "w1", from: PHONE, name: null, type: "text", text: "Move the start to 7:30pm" });
    expect(sent[0].msg.type).toBe("buttons");
    expect(sent[0].msg.text).toContain("7:30 PM");
    expect(db.tables.events[0].start_time).toBeNull();
    const changeId = sent[0].msg.changeId as string;
    await handle({ id: "w2", from: PHONE, name: null, type: "button", buttonId: `confirm:${changeId}` });
    expect(db.tables.events[0].start_time).toBe("19:30");
    expect(db.tables.event_changes[0].status).toBe("confirmed");
    expect(sent[1].msg.text).toContain("Done. Start time 7:30 PM");
    // A second tap changes nothing.
    await handle({ id: "w3", from: PHONE, name: null, type: "button", buttonId: `confirm:${changeId}` });
    expect(sent[2].msg.text).toBe("That change is already done.");
  });

  it("cancel leaves the event alone, and an old question expires", async () => {
    const { db, sent, handle } = setup();
    await handle({ id: "w1", from: PHONE, name: null, type: "text", text: "Capacity 120" });
    await handle({ id: "w2", from: PHONE, name: null, type: "text", text: "Capacity 150" });
    expect(db.tables.event_changes[0].status).toBe("expired");
    await handle({ id: "w3", from: PHONE, name: null, type: "button", buttonId: `confirm:${sent[0].msg.changeId}` });
    expect(db.tables.events[0].capacity).toBe(50);
    await handle({ id: "w4", from: PHONE, name: null, type: "button", buttonId: `cancel:${sent[1].msg.changeId}` });
    expect(db.tables.events[0].capacity).toBe(50);
    expect(sent.at(-1)?.msg.text).toBe("Cancelled. Nothing changed.");
  });

  it("ignores repeats, helps strangers, and never acts on another phone's change", async () => {
    const { db, sent, handle } = setup();
    await handle({ id: "w1", from: PHONE, name: null, type: "text", text: "Capacity 120" });
    await handle({ id: "w1", from: PHONE, name: null, type: "text", text: "Capacity 120" });
    expect(sent).toHaveLength(1);
    await handle({ id: "w2", from: "447700900123", name: null, type: "button", buttonId: `confirm:${sent[0].msg.changeId}` });
    expect(sent.at(-1)?.msg.text).toContain("isn't linked to an event");
    expect(db.tables.events[0].capacity).toBe(50);
    await handle({ id: "w3", from: PHONE, name: null, type: "text", text: "what's up" });
    expect(sent.at(-1)?.msg.text).toContain("I didn't catch a change");
  });
});

describe("webhook checks", () => {
  const saved = { ...process.env };
  beforeEach(() => { process.env.WHATSAPP_APP_SECRET = "s3cret"; process.env.WHATSAPP_VERIFY_TOKEN = "ripple-verify"; });
  afterEach(() => { process.env = { ...saved }; });

  it("checks Meta's signature", () => {
    const body = '{"a":1}';
    const sig = "sha256=" + createHmac("sha256", "s3cret").update(body).digest("hex");
    expect(verifySignature(body, sig, "s3cret")).toBe(true);
    expect(verifySignature(body + " ", sig, "s3cret")).toBe(false);
    expect(verifySignature(body, null, "s3cret")).toBe(false);
  });
  it("refuses unsigned deliveries", async () => {
    const res = await handleWebhook(new Request("https://x/api/public/whatsapp/webhook", { method: "POST", body: "{}" }));
    expect(res.status).toBe(401);
  });
  it("answers Meta's setup check only with the right token", () => {
    expect(handleVerify(new Request("https://x/w?hub.mode=subscribe&hub.verify_token=ripple-verify&hub.challenge=123")).status).toBe(200);
    expect(handleVerify(new Request("https://x/w?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=123")).status).toBe(403);
  });
});
