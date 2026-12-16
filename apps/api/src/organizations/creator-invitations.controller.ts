import { Controller, Get, Inject, Param } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { OrganizationsService } from "./organizations.service";

@ApiTags("Creator Invitations")
@Controller("creator/invitations")
export class CreatorInvitationsController {
  constructor(
    @Inject(OrganizationsService)
    private readonly organizations: OrganizationsService,
  ) {}

  @Get(":token")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  validate(@Param("token") token: string) {
    return this.organizations.validateInvitation(token);
  }
}
