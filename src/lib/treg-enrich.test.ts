import { describe, expect, it } from "vitest";
import { enrichUpdate, fromEmailReverse, fromLeads, fromProfile, lookupUrl } from "./treg-enrich";

describe("Treg lookups", () => {
  it("reads the enrich answer", () => {
    const raw = { output: { ok: true, results: [{ success: true, data: { current_title: "Head of Product", current_company_name: "Northwind", location_city: "London", location_country: "United Kingdom" } }] } };
    expect(fromLeads(raw)).toEqual({ role: "Head of Product", company: "Northwind", location: "London, United Kingdom" });
    expect(fromLeads({ results: [{ success: false }] })).toBeNull();
    // Real answer shape: the headline names the main job, current_title a board seat.
    const board = { ok: true, results: [{ success: true, data: { headline: "Chairman and CEO at Microsoft", current_title: "Member Board Of Trustees", current_company_name: "University of Chicago", location_city: "Redmond", location_country: "United States" } }] };
    expect(fromLeads(board)).toEqual({ role: "Chairman and CEO", company: "Microsoft", location: "Redmond, United States" });
    expect(fromLeads({})).toBeNull();
  });
  it("splits a LinkedIn headline into role and company", () => {
    expect(fromProfile({ output: { full_name: "Ada L", headline: "Founder at Lumen | Ex Stripe", location: "NYC" } })).toEqual({ role: "Founder", company: "Lumen", location: "NYC" });
    expect(fromProfile({ output: { full_name: "Ada L", headline: "Building things" } })).toMatchObject({ role: "Building things", company: null });
    expect(fromProfile({ output: { full_name: null } })).toBeNull();
  });
  it("never overwrites what the guest typed", () => {
    const found = { role: "Head of Product", company: "Northwind", location: null };
    expect(enrichUpdate({ role: "Founder", company: null, field_sources: { role: "guest" } }, found)).toEqual({ company: "Northwind", field_sources: { role: "guest", company: "treg" } });
    expect(enrichUpdate({ role: "Founder", company: "Acme", field_sources: { role: "guest", company: "guest" } }, found)).toBeNull();
    expect(enrichUpdate({ role: "Old title", company: null, field_sources: { role: "treg" } }, found)).toMatchObject({ role: "Head of Product", company: "Northwind" });
  });
  it("leaves alone a value from an import it didn't write", () => {
    expect(enrichUpdate({ role: "From Luma", company: null, field_sources: { role: "luma" } }, { role: "X", company: "Y", location: null })).toEqual({ company: "Y", field_sources: { role: "luma", company: "treg" } });
  });
  it("only looks up real LinkedIn member links", () => {
    expect(lookupUrl("linkedin.com/in/ada")).toBe("https://www.linkedin.com/in/ada");
    expect(lookupUrl("https://evil.com/in/ada")).toBeNull();
    expect(lookupUrl("")).toBeNull();
  });

  it("reads a reverse email lookup", () => {
    const raw = { output: { found: true, person: { headline: "CTO at Old Co", linkedin_url: "https://www.linkedin.com/in/ada", location: { city: "London", country_code: "GB" }, experiences: [{ job_title: "Founder", company_name: "Analytical Engines", job_is_current: true }] } } };
    expect(fromEmailReverse(raw)).toMatchObject({ role: "Founder", company: "Analytical Engines", location: "London, GB" });
    expect(fromEmailReverse({ output: { found: false } })).toBeNull();
    expect(fromEmailReverse({ person: { headline: "Designer at Studio" } })).toMatchObject({ role: "Designer", company: "Studio" });
  });
});
