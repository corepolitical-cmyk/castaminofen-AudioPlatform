import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  Matches,
  IsUrl,
} from "class-validator";

export class CreatePodcastDto {
  @IsString() @MaxLength(180) title!: string;
  @IsString()
  @MaxLength(200)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;
  @IsOptional() @IsString() @MaxLength(10000) description?: string;
  @IsOptional() @IsString() @MaxLength(12) language?: string;
  @IsOptional() @IsString() @MaxLength(180) author?: string;
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(2048)
  websiteUrl?: string;
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(2048)
  coverImageUrl?: string;
  @IsOptional() @IsBoolean() isExplicit?: boolean;
}

export class UpdatePodcastDto {
  @IsOptional() @IsString() @MaxLength(180) title?: string;
  @IsOptional() @IsString() @MaxLength(10000) description?: string;
  @IsOptional() @IsString() @MaxLength(12) language?: string;
  @IsOptional() @IsString() @MaxLength(180) author?: string;
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(2048)
  websiteUrl?: string;
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(2048)
  coverImageUrl?: string;
  @IsOptional() @IsBoolean() isExplicit?: boolean;
  @IsOptional() @IsIn(["DRAFT", "PUBLISHED", "ARCHIVED"]) status?:
    | "DRAFT"
    | "PUBLISHED"
    | "ARCHIVED";
}

export class CreateEpisodeDto {
  @IsString() @MaxLength(300) title!: string;
  @IsString()
  @MaxLength(320)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;
  @IsOptional() @IsString() @MaxLength(20000) description?: string;
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(2048)
  audioUrl?: string;
  @IsOptional() @IsString() @MaxLength(160) audioMimeType?: string;
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(2048)
  imageUrl?: string;
  @IsOptional() @IsBoolean() isExplicit?: boolean;
  @IsOptional() @IsIn(["DRAFT", "PUBLISHED"]) status?: "DRAFT" | "PUBLISHED";
}

export class UpdateEpisodeDto {
  @IsOptional() @IsString() @MaxLength(300) title?: string;
  @IsOptional() @IsString() @MaxLength(20000) description?: string;
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(2048)
  audioUrl?: string;
  @IsOptional() @IsString() @MaxLength(160) audioMimeType?: string;
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(2048)
  imageUrl?: string;
  @IsOptional() @IsBoolean() isExplicit?: boolean;
  @IsOptional() @IsIn(["DRAFT", "PUBLISHED"]) status?: "DRAFT" | "PUBLISHED";
}
