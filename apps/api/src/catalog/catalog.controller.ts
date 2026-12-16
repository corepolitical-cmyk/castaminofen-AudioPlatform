import {
  Inject,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
} from "@nestjs/common";
import { ApiExtraModels, ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { AuthenticatedRequest } from "../common/guards/access-token.guard";
import { AccessTokenGuard } from "../common/guards/access-token.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/require-permissions.decorator";
import { CatalogService } from "./catalog.service";
import {
  CreatePodcastDto,
  CreateEpisodeDto,
  UpdatePodcastDto,
  UpdateEpisodeDto,
} from "./catalog.dto";

@ApiExtraModels(
  CreatePodcastDto,
  CreateEpisodeDto,
  UpdatePodcastDto,
  UpdateEpisodeDto,
)
@ApiTags("Catalog")
@Controller("catalog")
export class CatalogController {
  constructor(
    @Inject(CatalogService) private readonly catalog: CatalogService,
  ) {}

  @Get("categories") categories() {
    return this.catalog.listCategories();
  }
  @Get("search") searchAll(@Query("q") q = "") {
    return this.catalog.searchAll(q);
  }
  @Get("ui/navigation") uiNavigation() {
    return this.catalog.uiNavigation();
  }
  @Get("episodes/latest") latest(
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page = 1,
    @Query("limit", new DefaultValuePipe(20), ParseIntPipe) limit = 20,
  ) {
    return this.catalog.latestEpisodes(page, limit);
  }
  @Get("episodes/trending") trending(
    @Query("limit", new DefaultValuePipe(10), ParseIntPipe) limit = 10,
  ) {
    return this.catalog.trendingEpisodes(limit);
  }
  @Get("podcasts/featured") featured(
    @Query("limit", new DefaultValuePipe(8), ParseIntPipe) limit = 8,
  ) {
    return this.catalog.featuredPodcasts(limit);
  }
  @Get("podcasts/popular") popular(
    @Query("limit", new DefaultValuePipe(8), ParseIntPipe) limit = 8,
  ) {
    return this.catalog.popularPodcasts(limit);
  }

  @Get("podcasts")
  podcasts(
    @Query("q") q?: string,
    @Query("language") language?: string,
    @Query("category") category?: string,
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page = 1,
    @Query("limit", new DefaultValuePipe(20), ParseIntPipe) limit = 20,
  ) {
    return this.catalog.listPodcasts({
      ...(q !== undefined ? { q } : {}),
      ...(language !== undefined ? { language } : {}),
      ...(category !== undefined ? { category } : {}),
      page,
      limit,
    });
  }

  @Get("creators/:handle") creator(@Param("handle") handle: string) {
    return this.catalog.getCreator(handle);
  }

  @Get("episodes/search") searchEpisodes(@Query("q") q = "") {
    return this.catalog.searchEpisodes(q);
  }
  @Get("episodes/:id/waveform") waveform(@Param("id") id: string) {
    return this.catalog.getEpisodeWaveform(id);
  }
  @Get("episodes/:id") episode(@Param("id") id: string) {
    return this.catalog.getEpisode(id);
  }

  @Get("podcasts/:slug") podcast(@Param("slug") slug: string) {
    return this.catalog.getPodcast(slug);
  }
}

@ApiTags("Creator podcasts")
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, PermissionsGuard)
@Controller("organizations/:organizationId/podcasts")
export class CreatorPodcastsController {
  constructor(
    @Inject(CatalogService) private readonly catalog: CatalogService,
  ) {}

  @Post()
  @RequirePermissions("podcast.create")
  create(
    @Param("organizationId") organizationId: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: CreatePodcastDto,
  ) {
    return this.catalog.createForOrganization(
      organizationId,
      req.auth.userId,
      body,
    );
  }

  @Post(":podcastId/episodes")
  @RequirePermissions("podcast.update")
  createEpisode(
    @Param("organizationId") organizationId: string,
    @Param("podcastId") podcastId: string,
    @Body() body: CreateEpisodeDto,
  ) {
    return this.catalog.createEpisode(organizationId, podcastId, body);
  }

  @Patch(":podcastId")
  @RequirePermissions("podcast.update")
  update(
    @Param("organizationId") organizationId: string,
    @Param("podcastId") podcastId: string,
    @Body() body: UpdatePodcastDto,
  ) {
    return this.catalog.updateForOrganization(organizationId, podcastId, body);
  }
}

@ApiTags("Creator Studio")
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, PermissionsGuard)
@Controller("organizations/:organizationId/studio")
export class CreatorStudioController {
  constructor(
    @Inject(CatalogService) private readonly catalog: CatalogService,
  ) {}

  @Get("overview")
  @RequirePermissions("analytics.read")
  overview(@Param("organizationId") organizationId: string) {
    return this.catalog.studioOverview(organizationId);
  }

  @Get("podcasts")
  @RequirePermissions("podcast.read")
  podcasts(@Param("organizationId") organizationId: string) {
    return this.catalog.listOrganizationPodcasts(organizationId);
  }

  @Get("episodes")
  @RequirePermissions("podcast.read")
  episodes(
    @Param("organizationId") organizationId: string,
    @Query("podcastId") podcastId?: string,
  ) {
    return this.catalog.listOrganizationEpisodes(organizationId, podcastId);
  }

  @Patch("episodes/:episodeId")
  @RequirePermissions("podcast.update")
  updateEpisode(
    @Param("organizationId") organizationId: string,
    @Param("episodeId") episodeId: string,
    @Body() input: UpdateEpisodeDto,
  ) {
    return this.catalog.updateEpisode(organizationId, episodeId, input);
  }

  @Delete("episodes/:episodeId")
  @RequirePermissions("podcast.update")
  deleteEpisode(
    @Param("organizationId") organizationId: string,
    @Param("episodeId") episodeId: string,
  ) {
    return this.catalog.deleteEpisode(organizationId, episodeId);
  }
}
