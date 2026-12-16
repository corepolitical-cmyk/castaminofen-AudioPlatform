import { describe, expect, it } from "vitest";
import { feedTestHelpers } from "./feed-processor";

describe("RSS normalization helpers", () => {
  it("parses integer, clock and ISO-8601 durations", () => {
    expect(feedTestHelpers.parseDuration("3723")).toBe(3723);
    expect(feedTestHelpers.parseDuration("03:25")).toBe(205);
    expect(feedTestHelpers.parseDuration("01:02:03")).toBe(3723);
    expect(feedTestHelpers.parseDuration("PT1H2M3S")).toBe(3723);
    expect(feedTestHelpers.parseDuration("not-a-duration")).toBeNull();
  });

  it("removes executable HTML and bounds the description", () => {
    expect(
      feedTestHelpers.sanitizeDescription(
        "<p>Hello <b>world</b></p><script>alert(1)</script>",
      ),
    ).toBe("Hello world");
    expect(feedTestHelpers.sanitizeDescription(null)).toBeNull();
  });

  it("accepts only credential-free HTTP(S) URLs", () => {
    expect(
      feedTestHelpers.validateHttpUrl("https://cdn.example.com/audio.mp3"),
    ).toBe("https://cdn.example.com/audio.mp3");
    expect(feedTestHelpers.validateHttpUrl("javascript:alert(1)")).toBeNull();
    expect(
      feedTestHelpers.validateHttpUrl("https://user:pass@example.com/a"),
    ).toBeNull();
  });

  it("creates stable bounded slugs even for Persian titles", () => {
    expect(feedTestHelpers.createSlug("A New Episode", "abcdef012345")).toBe(
      "a-new-episode-abcdef0123",
    );
    expect(feedTestHelpers.createSlug("قسمت جدید", "abcdef012345")).toBe(
      "audio-abcdef0123",
    );
  });
});
