import { describe, expect, it } from "vitest";
import { findPosterUrl, isPosterUrl, sameSiteHop, validatePosterPage } from "./event-poster";

describe("validatePosterPage", () => {
  it("takes Luma and Eventbrite event links only", () => {
    expect(validatePosterPage("https://lu.ma/founders-night")?.site).toBe("Luma");
    expect(validatePosterPage("https://www.eventbrite.co.uk/e/founders-night-123456789")?.site).toBe("Eventbrite");
    expect(validatePosterPage("https://example.com/e/1")).toBeNull();
  });
  it("keeps redirects on the same site", () => {
    expect(sameSiteHop("Luma", "https://luma.com/founders-night")).not.toBeNull();
    expect(sameSiteHop("Luma", "https://www.eventbrite.com/e/x-123")).toBeNull();
    expect(sameSiteHop("Eventbrite", "https://evil.example/e/x-123")).toBeNull();
  });
});

describe("isPosterUrl", () => {
  it("allows only https cover hosts", () => {
    expect(isPosterUrl("https://images.lumacdn.com/event-covers/a.png")).toBe(true);
    expect(isPosterUrl("https://img.evbuc.com/https%3A%2F%2Fcdn.evbuc.com%2Fimages%2F1.jpg?w=940")).toBe(true);
    expect(isPosterUrl("http://images.lumacdn.com/a.png")).toBe(false);
    expect(isPosterUrl("https://images.lumacdn.com.evil.example/a.png")).toBe(false);
    expect(isPosterUrl("https://user:pw@images.lumacdn.com/a.png")).toBe(false);
    expect(isPosterUrl("https://169.254.169.254/latest")).toBe(false);
  });
});

describe("findPosterUrl", () => {
  it("prefers the event's own image", () => {
    const html = `<meta property="og:image" content="https://social-images.luma.com/card.png">
      <script type="application/ld+json">{"@type":"Event","image":["https://images.lumacdn.com/event-covers/cover.png"]}</script>`;
    expect(findPosterUrl(html)).toBe("https://images.lumacdn.com/event-covers/cover.png");
  });
  it("reads the cover from page data", () => {
    const html = `<script id="__NEXT_DATA__" type="application/json">{"props":{"pageProps":{"initialData":{"data":{"event":{"cover_url":"https://images.lumacdn.com/c.jpg"}}}}}}</script>`;
    expect(findPosterUrl(html)).toBe("https://images.lumacdn.com/c.jpg");
  });
  it("falls back to the share picture, in either attribute order", () => {
    expect(findPosterUrl(`<meta content="https://img.evbuc.com/x.jpg?w=1&amp;h=2" property="og:image">`)).toBe("https://img.evbuc.com/x.jpg?w=1&h=2");
  });
  it("skips pictures on other hosts", () => {
    expect(findPosterUrl(`<meta property="og:image" content="https://tracker.example/p.png">`)).toBeNull();
    expect(findPosterUrl("<html></html>")).toBeNull();
  });
});
