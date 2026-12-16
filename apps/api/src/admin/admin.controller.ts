import {
  Inject,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
  DefaultValuePipe,
  ParseIntPipe,
} from "@nestjs/common";
import { ApiExtraModels, ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { AuthenticatedRequest } from "../common/guards/access-token.guard";
import { AccessTokenGuard } from "../common/guards/access-token.guard";
import { AdminRolesGuard } from "../common/guards/admin-roles.guard";
import { RequireAdminRoles } from "../common/decorators/require-admin-roles.decorator";
import { AdminService } from "./admin.service";
import {
  UpdateEpisodeModerationDto,
  UpdateFeaturedDto,
  UpdatePodcastModerationDto,
  UpdateReportDto,
  UpdateSettingDto,
  UpdateUserStatusDto,
  ModerateSocialContentDto,
} from "./admin.dto";

@ApiExtraModels(
  UpdateEpisodeModerationDto,
  UpdateFeaturedDto,
  UpdatePodcastModerationDto,
  UpdateReportDto,
  UpdateSettingDto,
  UpdateUserStatusDto,
  ModerateSocialContentDto,
)
@ApiTags("Platform administration")
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, AdminRolesGuard)
@Controller("admin")
@RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN", "MODERATOR")
export class AdminController {
  constructor(@Inject(AdminService) private readonly admin: AdminService) {}
  @Get("me") me(@Req() r: AuthenticatedRequest) {
    return this.admin.getAdminIdentity(r.auth.userId);
  }
  @Get("overview")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN")
  overview() {
    return this.admin.overview();
  }
  @Get("users") @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN") users(
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query("q") q?: string,
  ) {
    return this.admin.listUsers(page, q);
  }
  @Patch("users/:id/status")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN")
  userStatus(
    @Req() r: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() b: UpdateUserStatusDto,
  ) {
    return this.admin.setUserStatus(r.auth.userId, id, b.status, b.reason);
  }
  @Get("podcasts")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN", "MODERATOR")
  podcasts(
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query("status") status?: string,
  ) {
    return this.admin.listPodcasts(page, status);
  }
  @Patch("podcasts/:id/status")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN", "MODERATOR")
  podcastStatus(
    @Req() r: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() b: UpdatePodcastModerationDto,
  ) {
    return this.admin.moderatePodcast(r.auth.userId, id, b.status, b.reason);
  }
  @Patch("podcasts/:id/featured")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN")
  featured(
    @Req() r: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() b: UpdateFeaturedDto,
  ) {
    return this.admin.setFeatured(r.auth.userId, id, b.featured);
  }
  @Get("episodes")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN", "MODERATOR")
  episodes(
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query("status") status?: string,
  ) {
    return this.admin.listEpisodes(page, status);
  }
  @Patch("episodes/:id/status")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN", "MODERATOR")
  episodeStatus(
    @Req() r: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() b: UpdateEpisodeModerationDto,
  ) {
    return this.admin.moderateEpisode(r.auth.userId, id, b.status, b.reason);
  }
  @Get("reports")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN", "MODERATOR")
  reports(
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query("status") status?: string,
  ) {
    return this.admin.listReports(page, status);
  }
  @Patch("reports/:id")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN", "MODERATOR")
  updateReport(
    @Req() r: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() b: UpdateReportDto,
  ) {
    return this.admin.updateReport(
      r.auth.userId,
      id,
      b.status,
      b.resolutionNote,
    );
  }
  @Patch("social/posts/:id")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN", "MODERATOR")
  moderateSocialPost(
    @Req() r: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() b: ModerateSocialContentDto,
  ) {
    return this.admin.moderateSocialPost(r.auth.userId, id, b.action, b.reason);
  }
  @Patch("social/comments/:id")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN", "MODERATOR")
  moderateSocialComment(
    @Req() r: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() b: ModerateSocialContentDto,
  ) {
    return this.admin.moderateSocialPostComment(
      r.auth.userId,
      id,
      b.action,
      b.reason,
    );
  }
  @Get("audit-logs") @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN") audit(
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number,
  ) {
    return this.admin.auditLogs(page);
  }
  @Get("settings")
  @RequireAdminRoles("SUPER_ADMIN", "PLATFORM_ADMIN")
  settings() {
    return this.admin.settings();
  }
  @Patch("settings") @RequireAdminRoles("SUPER_ADMIN") updateSetting(
    @Req() r: AuthenticatedRequest,
    @Body() b: UpdateSettingDto,
  ) {
    return this.admin.updateSetting(r.auth.userId, b.key, b.value);
  }
}
