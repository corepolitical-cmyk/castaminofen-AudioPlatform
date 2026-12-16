import { describe, expect, it, vi } from "vitest";
import { OrganizationsService } from "./organizations.service";

const request = {
  ip: "127.0.0.1",
  headers: { "user-agent": "Castaminofen test client" },
} as never;

describe("OrganizationsService invitation security", () => {
  it("rejects invitation creation by a non-owner or administrator", async () => {
    const prisma = {
      $transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) =>
        callback({
          creatorMembership: {
            findUnique: vi.fn().mockResolvedValue({
              role: { key: "EDITOR" },
              organization: { status: "ACTIVE", deletedAt: null },
            }),
          },
        }),
      ),
    };
    const service = new OrganizationsService(prisma as never);

    await expect(
      service.invite(
        "org_1",
        "user_1",
        { email: "listener@example.com", role: "EDITOR" },
        request,
      ),
    ).rejects.toThrow("Invitation permission is required");
  });

  it("does not disclose the invited email in public invitation validation", async () => {
    const prisma = {
      creatorInvitation: {
        findUnique: vi.fn().mockResolvedValue({
          id: "invitation_1",
          status: "PENDING",
          expiresAt: new Date(Date.now() + 60_000),
          emailNormalized: "listener@example.com",
          organization: {
            id: "org_1",
            name: "Test Studio",
            status: "ACTIVE",
            deletedAt: null,
          },
          role: { key: "EDITOR", name: "Editor" },
        }),
      },
    };
    const service = new OrganizationsService(prisma as never);

    const result = await service.validateInvitation("a".repeat(32));
    expect(result).toEqual(
      expect.objectContaining({
        organization: { id: "org_1", name: "Test Studio" },
        role: { key: "EDITOR", name: "Editor" },
      }),
    );
    expect(result).not.toHaveProperty("invitedEmail");
  });
});
