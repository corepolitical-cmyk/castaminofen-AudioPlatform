import { Body, Controller, Inject, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { IsString, Length } from "class-validator";
import { OrganizationsService } from "./organizations.service";

class ValidateCreatorInvitationDto {
  @IsString()
  @Length(32, 256)
  token!: string;
}

@ApiTags("Creator Invitations")
@Controller("creator/invitations")
export class CreatorInvitationsController {
  constructor(
    @Inject(OrganizationsService)
    private readonly organizations: OrganizationsService,
  ) {}

  @Post("validate")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  validate(@Body() input: ValidateCreatorInvitationDto) {
    return this.organizations.validateInvitation(input.token);
  }
}
