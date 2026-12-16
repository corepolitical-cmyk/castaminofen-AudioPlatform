import { describe, expect, it, vi } from "vitest";
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { AdminService } from "./admin.service";

describe("AdminService identity", () => {
  it("returns only global administrator role keys for the signed-in account", async () => {
    const prisma = {
      user: {
        findFirst: vi.fn().mockResolvedValue({
          id: "user-1",
          email: "owner@example.test",
          profile: { displayName: "Platform Owner", handle: "owner" },
          globalRoles: [
            { role: { key: "SUPER_ADMIN", name: "Super administrator" } },
          ],
        }),
      },
    };
    const service = new AdminService(prisma as never);
    await expect(service.getAdminIdentity("user-1")).resolves.toEqual({
      id: "user-1",
      email: "owner@example.test",
      profile: { displayName: "Platform Owner", handle: "owner" },
      roles: ["SUPER_ADMIN"],
    });
    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "user-1", status: "ACTIVE", deletedAt: null },
      }),
    );
  });

  it("does not expose administrator identity for a missing or inactive account", async () => {
    const prisma = { user: { findFirst: vi.fn().mockResolvedValue(null) } };
    const service = new AdminService(prisma as never);
    await expect(service.getAdminIdentity("missing")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe("AdminService administrator protection", () => {
  it("prevents a Platform Admin from suspending another platform administrator", async () => {
    const prisma = {
      userRole: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ role: { key: "PLATFORM_ADMIN" } }]),
      },
      user: {
        findFirst: vi.fn().mockResolvedValue({
          id: "target",
          status: "ACTIVE",
          globalRoles: [{ role: { key: "PLATFORM_ADMIN", scope: "GLOBAL" } }],
        }),
      },
      $transaction: vi.fn(),
    };
    const service = new AdminService(prisma as never);
    await expect(
      service.setUserStatus("actor", "target", "SUSPENDED", "test"),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
