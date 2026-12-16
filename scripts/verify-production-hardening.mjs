import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
const root = process.cwd();
const checks = [
  [
    "JSON body parser is explicitly bounded",
    "apps/api/src/main.ts",
    /bodyParser:\s*false[\s\S]*useBodyParser\('json',\s*\{\s*limit:\s*'256kb'/,
  ],
  [
    "Production origin validation requires HTTPS",
    "apps/api/src/main.ts",
    /parsed\.protocol === 'https:'/,
  ],
  [
    "Production requires a Redis URL",
    "apps/api/src/main.ts",
    /Production REDIS_URL must use rediss:\/\/ TLS/,
  ],
  [
    "Production object storage requires HTTPS",
    "apps/api/src/main.ts",
    /Production S3_ENDPOINT must be a valid HTTPS URL/,
  ],
  [
    "Swagger is disabled by default in production",
    "apps/api/src/main.ts",
    /NODE_ENV !== 'production' \|\| process\.env\.ENABLE_PRODUCTION_API_DOCS/,
  ],
  [
    "Sensitive request fields are redacted",
    "apps/api/src/main.ts",
    /req\.body\.refreshToken[\s\S]*req\.body\.resetToken/,
  ],
  [
    "Sensitive social writes have route-level throttles",
    "apps/api/src/social/social.controller.ts",
    /@Throttle\(\{ default: \{ limit: 5, ttl: 60000 \} \}\)/,
  ],
  [
    "Metrics endpoint requires configured token",
    "apps/api/src/health/health.controller.ts",
    /API_METRICS_TOKEN[\s\S]*timingSafeEqual/,
  ],
  [
    "Liveness and readiness endpoints remain present",
    "apps/api/src/health/health.controller.ts",
    /@Get\('live'\)[\s\S]*@Get\('ready'\)/,
  ],
  [
    "Web security headers are configured",
    "apps/web/next.config.ts",
    /X-Content-Type-Options[\s\S]*X-Frame-Options[\s\S]*Referrer-Policy/,
  ],
  [
    "Audio preload stays metadata-only",
    "apps/web/src/lib/player-store.ts",
    /audio\.preload = 'metadata'/,
  ],
  [
    "API rate limit uses shared Redis storage",
    "apps/api/src/modules/app.module.ts",
    /RedisThrottlerStorageModule[\s\S]*storage/,
  ],
];
let failed = 0;
for (const [label, file, pattern] of checks) {
  const ok =
    existsSync(join(root, file)) &&
    pattern.test(readFileSync(join(root, file), "utf8"));
  console.log(`${ok ? "PASS" : "FAIL"} ${label}`);
  if (!ok) failed++;
}
console.log(
  `\n${checks.length - failed}/${checks.length} production hardening checks passed.`,
);
if (failed) process.exitCode = 1;
