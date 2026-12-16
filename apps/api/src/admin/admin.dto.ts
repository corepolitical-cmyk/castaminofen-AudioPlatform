import {
  Allow,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
export class UpdateUserStatusDto {
  @IsIn(["ACTIVE", "SUSPENDED"]) status!: "ACTIVE" | "SUSPENDED";
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}
export class UpdatePodcastModerationDto {
  @IsIn(["DRAFT", "PUBLISHED", "ARCHIVED"]) status!:
    | "DRAFT"
    | "PUBLISHED"
    | "ARCHIVED";
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}
export class UpdateEpisodeModerationDto {
  @IsIn(["DRAFT", "PUBLISHED", "FAILED"]) status!:
    | "DRAFT"
    | "PUBLISHED"
    | "FAILED";
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}
export class UpdateReportDto {
  @IsIn(["REVIEWING", "RESOLVED", "DISMISSED"]) status!:
    | "REVIEWING"
    | "RESOLVED"
    | "DISMISSED";
  @IsOptional() @IsString() @MaxLength(1000) resolutionNote?: string;
}
export class UpdateFeaturedDto {
  @IsBoolean() featured!: boolean;
}
export class UpdateSettingDto {
  @IsString() @MaxLength(120) key!: string;
  @Allow() value!: unknown;
}

export class ModerateSocialContentDto {
  @IsIn(["HIDE", "RESTORE"]) action!: "HIDE" | "RESTORE";
  @IsOptional() @IsString() @MaxLength(1000) reason?: string;
}
