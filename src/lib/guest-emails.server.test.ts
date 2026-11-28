// Test-only random material never configures an application secret or an account.
import { describe, expect, it } from "vitest";
import { decryptMailToken, encryptMailToken, pkceChallenge, randomOAuthValue } from "./guest-emails.server";

describe("mail token protection", () => {
  it("round trips encrypted values and binds them to the event and token purpose", async () => {
    const key = randomOAuthValue();
    const value = "test-only-not-a-provider-token";
    const encrypted = await encryptMailToken(value, key, "event-one:gmail:access");
    expect(encrypted).not.toContain(value);
    expect(await decryptMailToken(encrypted, key, "event-one:gmail:access")).toBe(value);
    await expect(decryptMailToken(encrypted, key, "event-two:gmail:access")).rejects.toThrow("Reconnect your inbox.");
    await expect(decryptMailToken(encrypted, key, "event-one:gmail:refresh")).rejects.toThrow("Reconnect your inbox.");
  });
  it("uses a fresh nonce each time and rejects another key", async () => {
    const key = randomOAuthValue();
    const first = await encryptMailToken("test-only", key, "event:gmail:access");
    const second = await encryptMailToken("test-only", key, "event:gmail:access");
    expect(first).not.toBe(second);
    await expect(decryptMailToken(first, randomOAuthValue(), "event:gmail:access")).rejects.toThrow("Reconnect your inbox.");
  });
  it("requires sufficiently long encryption material", async () => {
    await expect(encryptMailToken("test-only", "short", "event:gmail:access")).rejects.toThrow("Inbox connection is not set up yet.");
  });
  it("uses the standard PKCE S256 challenge", async () => {
    expect(await pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    expect(randomOAuthValue()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});