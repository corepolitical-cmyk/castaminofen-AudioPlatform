import { describe, expect, it } from "vitest";
import { validatePublicBaseUrl } from "./public-base-url";

describe("validatePublicBaseUrl", () => {
  it("rejects missing production URL", () => {
    expect(() => validatePublicBaseUrl(undefined, "production")).toThrow(
      "EMAIL_PUBLIC_BASE_URL is required",
    );
  });

  it("rejects malformed and unsupported URLs", () => {
    expect(() => validatePublicBaseUrl("not a url", "production")).toThrow(
      "valid absolute URL",
    );
    expect(() =>
      validatePublicBaseUrl("ftp://app.example.com", "test"),
    ).toThrow("HTTP or HTTPS");
  });

  it("rejects HTTP in production", () => {
    process.env.WEB_ORIGIN = "https://app.example.com";
    expect(() =>
      validatePublicBaseUrl("http://app.example.com", "production"),
    ).toThrow("use HTTPS");
  });

  it("accepts an approved HTTPS production URL", () => {
    process.env.WEB_ORIGIN = "https://app.example.com";
    expect(validatePublicBaseUrl("https://app.example.com", "production")).toBe(
      "https://app.example.com",
    );
  });

  it("rejects credentials and unapproved hosts", () => {
    process.env.WEB_ORIGIN = "https://app.example.com";
    expect(() =>
      validatePublicBaseUrl(
        "https://user:password@app.example.com",
        "production",
      ),
    ).toThrow("credentials");
    expect(() =>
      validatePublicBaseUrl("https://evil.example.com", "production"),
    ).toThrow("approved WEB_ORIGIN");
  });

  it("allows valid development and test URLs", () => {
    expect(validatePublicBaseUrl("http://localhost:3000", "development")).toBe(
      "http://localhost:3000",
    );
    expect(validatePublicBaseUrl("http://127.0.0.1:3000", "test")).toBe(
      "http://127.0.0.1:3000",
    );
  });
});
