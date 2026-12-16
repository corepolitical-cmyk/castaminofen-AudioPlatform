import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountEmailService } from "./account-email.service";

describe("AccountEmailService", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders and accepts a resend verification request", async () => {
    process.env.EMAIL_PROVIDER = "resend";
    process.env.RESEND_API_KEY = "test-key";
    process.env.EMAIL_FROM_ADDRESS = "Castaminofen <noreply@example.com>";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "email_1" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const service = new AccountEmailService();

    const result = await service.send({
      kind: "verification",
      to: "listener@example.com",
      locale: "en",
      displayName: "Listener",
      url: "https://example.com/en/verify-email?token=test",
      expiresMinutes: 60,
    });

    expect(result.accepted).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("does not claim delivery in development log-only mode", async () => {
    process.env.NODE_ENV = "test";
    process.env.EMAIL_PROVIDER = "development";
    const service = new AccountEmailService();

    const result = await service.send({
      kind: "password_reset",
      to: "listener@example.com",
      locale: "fa",
      url: "https://example.com/fa/reset-password?token=test",
      expiresMinutes: 30,
    });

    expect(result.accepted).toBe(false);
  });

  it("retries transient HTTP failures and succeeds", async () => {
    process.env.EMAIL_PROVIDER = "resend";
    process.env.RESEND_API_KEY = "test-key";
    process.env.EMAIL_FROM_ADDRESS = "Castaminofen <noreply@example.com>";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "email_2" }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const service = new AccountEmailService();

    await expect(
      service.send({
        kind: "verification",
        to: "listener@example.com",
        locale: "en",
        displayName: "Listener",
        url: "https://example.com/en/verify-email",
        expiresMinutes: 60,
      }),
    ).resolves.toEqual({ accepted: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry permanent HTTP 400 responses", async () => {
    process.env.EMAIL_PROVIDER = "resend";
    process.env.RESEND_API_KEY = "test-key";
    process.env.EMAIL_FROM_ADDRESS = "Castaminofen <noreply@example.com>";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);
    const service = new AccountEmailService();

    await expect(
      service.send({
        kind: "password_reset",
        to: "listener@example.com",
        locale: "en",
        url: "https://example.com/reset",
        expiresMinutes: 30,
      }),
    ).rejects.toThrow("Email provider rejected the request");
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
