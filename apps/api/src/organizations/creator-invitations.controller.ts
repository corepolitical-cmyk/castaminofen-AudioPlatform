import { Controller, Get, Param } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { OrganizationsService } from "./organizations.service";

@ApiTags("Creator Invitations")
@Controller("creator/invitations")
export class CreatorInvitationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Get(":token")
  validate(@Param("token") token: string) {
    return this.organizations.validateInvitation(token);
  }
}
