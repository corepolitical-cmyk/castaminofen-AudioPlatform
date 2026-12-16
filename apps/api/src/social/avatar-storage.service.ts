import {
  Inject,
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { PrismaService } from "../database/prisma.service";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 5 * 1024 * 1024;

@Injectable()
export class AvatarStorageService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  private get db(): PrismaService {
    return this.prisma;
  }
  private config() {
    const endpoint = process.env.S3_ENDPOINT;
    const region = process.env.S3_REGION || "us-east-1";
    const bucket = process.env.S3_BUCKET;
    const accessKey = process.env.S3_ACCESS_KEY;
    const secretKey = process.env.S3_SECRET_KEY;
    if (!endpoint || !bucket || !accessKey || !secretKey)
      throw new ServiceUnavailableException("Avatar storage is not configured");
    const publicEndpoint = process.env.S3_PUBLIC_ENDPOINT
      ? new URL(process.env.S3_PUBLIC_ENDPOINT)
      : new URL(endpoint);
    if (
      !["http:", "https:"].includes(publicEndpoint.protocol) ||
      publicEndpoint.username ||
      publicEndpoint.password
    )
      throw new ServiceUnavailableException(
        "S3_PUBLIC_ENDPOINT must be a valid HTTP(S) URL without credentials",
      );
    return {
      endpoint: new URL(endpoint),
      publicEndpoint,
      region,
      bucket,
      accessKey,
      secretKey,
      pathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
    };
  }
  private hmac(key: Buffer | string, value: string): Buffer {
    return createHmac("sha256", key).update(value).digest();
  }
  private sha(value: string): string {
    return createHash("sha256").update(value).digest("hex");
  }
  private encode(value: string): string {
    return encodeURIComponent(value).replace(
      /[!'()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
    );
  }
  private sign(
    method: string,
    key: string,
    expires: number,
    contentType?: string,
    contentLength?: number,
    usePublicEndpoint = false,
  ): string {
    const c = this.config();
    const url = new URL(
      (usePublicEndpoint ? c.publicEndpoint : c.endpoint).toString(),
    );
    if (c.pathStyle)
      url.pathname = `${url.pathname.replace(/\/$/, "")}/${c.bucket}${
        key
          ? `/${key
              .split("/")
              .map((x) => this.encode(x))
              .join("/")}`
          : ""
      }`;
    else {
      url.hostname = `${c.bucket}.${url.hostname}`;
      url.pathname = `${url.pathname.replace(/\/$/, "")}${
        key
          ? `/${key
              .split("/")
              .map((x) => this.encode(x))
              .join("/")}`
          : ""
      }`;
    }
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const date = amzDate.slice(0, 8);
    const scope = `${date}/${c.region}/s3/aws4_request`;
    const signedHeaders =
      contentLength !== undefined
        ? "content-length;content-type;host"
        : contentType
          ? "content-type;host"
          : "host";
    const params: Record<string, string> = {
      "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
      "X-Amz-Credential": `${c.accessKey}/${scope}`,
      "X-Amz-Date": amzDate,
      "X-Amz-Expires": String(expires),
      "X-Amz-SignedHeaders": signedHeaders,
    };
    const canonicalQuery = Object.keys(params)
      .sort()
      .map((k) => `${this.encode(k)}=${this.encode(params[k]!)}`)
      .join("&");
    const canonicalHeaders = `${contentLength !== undefined ? `content-length:${contentLength}\n` : ""}${contentType ? `content-type:${contentType.trim()}\n` : ""}host:${url.host}\n`;
    const canonicalRequest = `${method}\n${url.pathname}\n${canonicalQuery}\n${canonicalHeaders}\n${signedHeaders}\nUNSIGNED-PAYLOAD`;
    const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${this.sha(canonicalRequest)}`;
    const kDate = this.hmac(`AWS4${c.secretKey}`, date);
    const kRegion = this.hmac(kDate, c.region);
    const kService = this.hmac(kRegion, "s3");
    const kSigning = this.hmac(kService, "aws4_request");
    const signature = createHmac("sha256", kSigning)
      .update(stringToSign)
      .digest("hex");
    url.search = `${canonicalQuery}&X-Amz-Signature=${signature}`;
    return url.toString();
  }
  /** Verify that the configured bucket is reachable with the deployed credentials. */
  async checkConnectivity(): Promise<boolean> {
    const response = await fetch(this.sign("HEAD", "", 15), {
      method: "HEAD",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok)
      throw new Error(
        `Object storage health check failed with HTTP ${response.status}`,
      );
    return true;
  }

  private signPostPolicy(key: string, contentType: string, expires: number) {
    const c = this.config();
    // The browser must reach this URL directly. The POST policy itself is host-independent,
    // while server-side HEAD/DELETE operations continue to use the private S3 endpoint.
    const url = new URL(c.publicEndpoint.toString());
    if (c.pathStyle)
      url.pathname = `${url.pathname.replace(/\/$/, "")}/${c.bucket}`;
    else url.hostname = `${c.bucket}.${url.hostname}`;
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const date = amzDate.slice(0, 8);
    const scope = `${date}/${c.region}/s3/aws4_request`;
    const credential = `${c.accessKey}/${scope}`;
    const expiration = new Date(now.getTime() + expires * 1000).toISOString();
    const policy = {
      expiration,
      conditions: [
        { bucket: c.bucket },
        { key },
        { "Content-Type": contentType },
        ["content-length-range", 1, MAX_BYTES + 64 * 1024],
        { "x-amz-algorithm": "AWS4-HMAC-SHA256" },
        { "x-amz-credential": credential },
        { "x-amz-date": amzDate },
      ],
    };
    const encodedPolicy = Buffer.from(JSON.stringify(policy)).toString(
      "base64",
    );
    const kDate = this.hmac(`AWS4${c.secretKey}`, date);
    const kRegion = this.hmac(kDate, c.region);
    const kService = this.hmac(kRegion, "s3");
    const kSigning = this.hmac(kService, "aws4_request");
    const signature = createHmac("sha256", kSigning)
      .update(encodedPolicy)
      .digest("hex");
    return {
      uploadUrl: url.toString(),
      fields: {
        key,
        "Content-Type": contentType,
        "x-amz-algorithm": "AWS4-HMAC-SHA256",
        "x-amz-credential": credential,
        "x-amz-date": amzDate,
        policy: encodedPolicy,
        "x-amz-signature": signature,
      },
    };
  }
  // kind مشخص می‌کند فایل متعلق به آواتار است یا کاور؛ هر دو از اعتبارسنجی و امضای امن یکسان استفاده می‌کنند.
  async createUpload(
    userId: string,
    contentType: string,
    size: number,
    kind: "avatar" | "cover" = "avatar",
  ) {
    this.config();
    if (!ALLOWED.has(contentType))
      throw new BadRequestException("Avatar must be JPEG, PNG or WebP");
    if (!Number.isInteger(size) || size < 1 || size > MAX_BYTES)
      throw new BadRequestException("Avatar must be between 1 byte and 5 MB");
    const ext =
      contentType === "image/jpeg"
        ? "jpg"
        : contentType === "image/png"
          ? "png"
          : "webp";
    await this.db.avatarUpload.deleteMany({
      where: { userId, expiresAt: { lt: new Date() }, usedAt: null },
    });
    const activeGrants = await this.db.avatarUpload.count({
      where: { userId, expiresAt: { gt: new Date() }, usedAt: null },
    });
    if (activeGrants >= 5)
      throw new BadRequestException("Too many active avatar upload attempts");
    const objectKey = `${kind === "cover" ? "profile-covers" : "avatars"}/${userId}/${randomUUID()}.${ext}`;
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await this.db.avatarUpload.create({
      data: { userId, objectKey, contentType, expectedSize: size, expiresAt },
    });
    return {
      ...this.signPostPolicy(objectKey, contentType, 300),
      objectKey,
      method: "POST",
      expiresAt,
      maxBytes: MAX_BYTES,
    };
  }
  async confirmUpload(
    userId: string,
    objectKey: string,
    kind: "avatar" | "cover" = "avatar",
  ) {
    const expectedPrefix = `${kind === "cover" ? "profile-covers" : "avatars"}/${userId}/`;
    if (!objectKey.startsWith(expectedPrefix))
      throw new BadRequestException("Invalid upload key");
    const upload = await this.db.avatarUpload.findFirst({
      where: { userId, objectKey, usedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!upload)
      throw new NotFoundException("Upload session not found or expired");
    // Some S3-compatible providers expose a short visibility delay after a successful
    // browser POST. Retry HEAD briefly before treating the object as missing.
    let response: Response | null = null;
    try {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        response = await fetch(this.sign("HEAD", objectKey, 60), {
          method: "HEAD",
          signal: AbortSignal.timeout(5000),
          cache: "no-store",
        });
        if (response.ok) break;
        if (![404, 409, 425].includes(response.status) || attempt === 4) break;
        await new Promise((resolve) =>
          setTimeout(resolve, 350 * (attempt + 1)),
        );
      }
    } catch (error) {
      throw new ServiceUnavailableException(
        `Could not verify uploaded image in object storage: ${error instanceof Error ? error.message : "network error"}`,
      );
    }
    if (!response?.ok) {
      const status = response?.status ?? "no response";
      throw new BadRequestException(
        `Uploaded image is not visible in object storage (HTTP ${status}). Check S3 endpoint, bucket, POST policy and object key.`,
      );
    }
    const actualType = response.headers
      .get("content-type")
      ?.split(";")[0]
      ?.trim();
    const actualSize = Number(response.headers.get("content-length"));
    if (
      actualType !== upload.contentType ||
      actualSize !== upload.expectedSize ||
      actualSize > MAX_BYTES
    ) {
      await fetch(this.sign("DELETE", objectKey, 60)).catch(() => undefined);
      throw new BadRequestException(
        "Uploaded avatar metadata does not match the approved upload",
      );
    }
    const field = kind === "cover" ? "coverKey" : "avatarKey";
    const previous = await this.db.userProfile.findUnique({
      where: { userId },
      select: { avatarKey: true, coverKey: true },
    });
    await this.db.$transaction(async (tx) => {
      await tx.userProfile.update({
        where: { userId },
        data: { [field]: objectKey },
      });
      await tx.avatarUpload.update({
        where: { id: upload.id },
        data: { usedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action:
            kind === "cover"
              ? "user.profile_cover_updated"
              : "user.avatar_updated",
          targetType: "user",
          targetId: userId,
        },
      });
    });
    const previousKey = previous?.[field];
    if (previousKey?.startsWith(expectedPrefix) && previousKey !== objectKey)
      await fetch(this.sign("DELETE", previousKey, 60)).catch(() => undefined);
    return {
      avatarUrl: this.sign("GET", objectKey, 900, undefined, undefined, true),
      avatarKey: objectKey,
    };
  }
  async readPublicImage(
    key: string | null | undefined,
    kind: "avatar" | "cover" = "avatar",
  ) {
    const prefix = kind === "cover" ? "profile-covers/" : "avatars/";
    if (!key || !key.startsWith(prefix)) return null;
    const response = await fetch(this.sign("GET", key, 60), {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const contentType =
      response.headers.get("content-type")?.split(";")[0]?.trim() ??
      "application/octet-stream";
    if (!ALLOWED.has(contentType)) return null;
    const body = Buffer.from(await response.arrayBuffer());
    if (!body.length || body.length > MAX_BYTES) return null;
    return { body, contentType };
  }

  async avatarUrlForKey(
    key: string | null | undefined,
    kind: "avatar" | "cover" = "avatar",
  ) {
    const prefix = kind === "cover" ? "profile-covers/" : "avatars/";
    if (!key || !key.startsWith(prefix)) return null;
    return this.sign("GET", key, 900, undefined, undefined, true);
  }
  async remove(userId: string, kind: "avatar" | "cover" = "avatar") {
    const field = kind === "cover" ? "coverKey" : "avatarKey";
    const prefix = `${kind === "cover" ? "profile-covers" : "avatars"}/${userId}/`;
    const profile = await this.db.userProfile.findUnique({
      where: { userId },
      select: { avatarKey: true, coverKey: true },
    });
    if (!profile) throw new NotFoundException("Profile not found");
    const key = profile[field];
    await this.db.userProfile.update({
      where: { userId },
      data: { [field]: null },
    });
    if (key?.startsWith(prefix))
      await fetch(this.sign("DELETE", key, 60)).catch(() => undefined);
    await this.db.auditLog.create({
      data: {
        actorUserId: userId,
        action:
          kind === "cover"
            ? "user.profile_cover_removed"
            : "user.avatar_removed",
        targetType: "user",
        targetId: userId,
      },
    });
    return { removed: true };
  }
}
