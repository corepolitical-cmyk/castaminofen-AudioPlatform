import {
  Inject,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PrismaService } from "../../database/prisma.service";

const PrismaServiceToken = PrismaService;
import { REQUIRED_ADMIN_ROLES } from "../decorators/require-admin-roles.decorator";
import type { AuthenticatedRequest } from "./access-token.guard";

@Injectable()
export class AdminRolesGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(PrismaServiceToken) private readonly prisma: PrismaService,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required =
      this.reflector.getAllAndOverride<string[]>(REQUIRED_ADMIN_ROLES, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.auth?.userId)
      throw new UnauthorizedException("Authentication required");
    const assignments = await this.prisma.userRole.findMany({
      where: { userId: request.auth.userId, role: { scope: "GLOBAL" } },
      select: { role: { select: { key: true } } },
    });
    const roles = new Set(assignments.map((item) => item.role.key));
    if (!required.some((role) => roles.has(role)))
      throw new ForbiddenException("Platform administrator access required");
    return true;
  }
}
