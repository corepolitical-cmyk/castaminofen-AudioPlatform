import { Module } from "@nestjs/common";
import {
  CatalogController,
  CreatorPodcastsController,
  CreatorStudioController,
} from "./catalog.controller";
import { CatalogService } from "./catalog.service";

@Module({
  controllers: [
    CatalogController,
    CreatorPodcastsController,
    CreatorStudioController,
  ],
  providers: [CatalogService],
})
export class CatalogModule {}
