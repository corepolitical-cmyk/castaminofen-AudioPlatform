import { Module } from "@nestjs/common";
import { OrganizationsController } from "./organizations.controller";
import { OrganizationsService } from "./organizations.service";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { AuthModule } from "../auth/auth.module";
import { AccountEmailModule } from "../notifications/account-email.module";
import { CreatorInvitationsController } from "./creator-invitations.controller";

@Module({
  imports: [AuthModule, AccountEmailModule],
  controllers: [OrganizationsController, CreatorInvitationsController],
  providers: [OrganizationsService, PermissionsGuard],
})
export class OrganizationsModule {}
