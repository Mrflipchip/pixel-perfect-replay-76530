import { describe, expect, it } from "vitest";
import { cityFromAddress, cleanTitle, isPrivateAddress, isPrivateHost, looksLikeLink, parseEventPage, validateEventPage } from "./event-page";

describe("validateEventPage", () => {
  it("accepts any public event page and adds https when missing", () => {
    expect(validateEventPage("https://www.unga-soiree.com/tickets?ref=ig#top")).toBe("https://www.unga-soiree.com/tickets?ref=ig");
    expect(validateEventPage("partiful.com/e/abc123")).toBe("https://partiful.com/e/abc123");
  });
  it("refuses private networks, odd ports, logins and other schemes", () => {
    for (const bad of ["http://localhost:3000", "http://127.0.0.1/x", "http://10.0.0.5", "http://169.254.169.254/latest", "http://[::1]/", "http://intranet/page", "https://user:pw@site.com", "https://site.com:8080/x", "ftp://site.com/x", "javascript:alert(1)", "file:///etc/passwd", ""]) {
      expect(validateEventPage(bad), bad).toBeNull();
    }
  });
});

describe("private address checks", () => {
  it("knows private and public addresses", () => {
    expect(isPrivateAddress("192.168.1.4")).toBe(true);
    expect(isPrivateAddress("172.20.0.1")).toBe(true);
    expect(isPrivateAddress("100.64.0.1")).toBe(true);
    expect(isPrivateAddress("fd00::1")).toBe(true);
    expect(isPrivateAddress("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
    expect(isPrivateAddress("2606:4700::1111")).toBe(false);
  });
  it("treats local names as private", () => {
    expect(isPrivateHost("printer.local")).toBe(true);
    expect(isPrivateHost("example.com")).toBe(false);
  });
});

describe("looksLikeLink", () => {
  it("tells a link from an answer", () => {
    expect(looksLikeLink("www.mysoiree.co.uk")).toBe(true);
    expect(looksLikeLink("https://x.com/e/1")).toBe(true);
    expect(looksLikeLink("mysoiree.com/rsvp")).toBe(true);
    expect(looksLikeLink("It is on my own website")).toBe(false);
    expect(looksLikeLink("Luma")).toBe(false);
  });
});

describe("parseEventPage", () => {
  it("reads event data, including inside a graph", () => {
    const html = `<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":"MusicEvent","name":"UNGA Y2K Afrobeats Soir&eacute;e","startDate":"2026-09-23T21:00:00-04:00","location":{"@type":"Place","name":"The Venue","address":{"streetAddress":"707 8th Ave","addressLocality":"New York","addressCountry":"US"}},"maximumAttendeeCapacity":300}]}</script>`;
    const e = parseEventPage(html);
    expect(e.startAt).toBe("2026-09-23T21:00:00-04:00");
    expect(e.venue).toBe("The Venue");
    expect(e.address).toBe("707 8th Ave, New York, US");
    expect(e.city).toBe("New York");
    expect(e.capacity).toBe(300);
    expect(e.missing).toEqual([]);
  });
  it("marks an online event", () => {
    expect(parseEventPage(`<script type="application/ld+json">{"@type":"Event","name":"Webinar","location":{"@type":"VirtualLocation","url":"https://x.com"}}</script>`).venue).toBe("Online");
  });
  it("falls back to meta tags, a time tag and the page title", () => {
    const e = parseEventPage(`<title>Founders Supper | Supper Club</title><meta content="Long table supper" name="description"><time datetime="2026-12-10T19:00">10 Dec</time>`);
    expect(e.name).toBe("Founders Supper");
    expect(e.description).toBe("Long table supper");
    expect(e.startAt).toBe("2026-12-10T19:00");
    expect(e.missing).toEqual(["venue", "city", "capacity"]);
  });
  it("prefers og:title over the page title and survives bad JSON", () => {
    const e = parseEventPage(`<script type="application/ld+json">{bad</script><meta property="og:title" content="Late &amp; Live"><title>Other</title>`);
    expect(e.name).toBe("Late & Live");
  });
  it("cleans site names off titles", () => {
    expect(cleanTitle("Rooftop Party - Tickets")).toBe("Rooftop Party");
    expect(cleanTitle("AB")).toBe("AB");
  });
});

describe("cityFromAddress", () => {
  it("finds the city in common address shapes", () => {
    expect(cityFromAddress("Native Harlem, 2319 Frederick Douglass Blvd, New York, NY 10027, USA")).toBe("New York");
    expect(cityFromAddress("1 High St, London SW1A 1AA, United Kingdom")).toBe("London");
    expect(cityFromAddress("12 Rue de Rivoli, 75001 Paris, France")).toBe("Paris");
    expect(cityFromAddress("Somewhere nice")).toBeNull();
    expect(cityFromAddress(null)).toBeNull();
  });
  it("fills the city when a page gives the address as one line", () => {
    const html = `<script type="application/ld+json">{"@type":"Event","name":"Night","startDate":"2026-12-27T03:00:00Z","location":{"@type":"Place","name":"Native Harlem","address":"2319 Frederick Douglass Blvd, New York, NY 10027, USA"}}</script>`;
    expect(parseEventPage(html).city).toBe("New York");
  });
});
