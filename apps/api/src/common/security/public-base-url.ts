export function validatePublicBaseUrl(
  value: string | undefined,
  nodeEnv: string,
): string {
  if (!value) throw new Error("EMAIL_PUBLIC_BASE_URL is required");

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("EMAIL_PUBLIC_BASE_URL must be a valid absolute URL");
  }
  if (!["http:", "https:"].includes(parsed.protocol))
    throw new Error("EMAIL_PUBLIC_BASE_URL must use HTTP or HTTPS");
  if (parsed.username || parsed.password)
    throw new Error("EMAIL_PUBLIC_BASE_URL must not contain credentials");
  if (parsed.search || parsed.hash)
    throw new Error(
      "EMAIL_PUBLIC_BASE_URL must not contain a query or fragment",
    );

  if (nodeEnv === "production") {
    if (parsed.protocol !== "https:")
      throw new Error("Production EMAIL_PUBLIC_BASE_URL must use HTTPS");

    const allowedOrigins = (process.env.WEB_ORIGIN ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (allowedOrigins.length === 0 || !allowedOrigins.includes(parsed.origin))
      throw new Error(
        "EMAIL_PUBLIC_BASE_URL must match an approved WEB_ORIGIN",
      );
  }
  return parsed.origin;
}

export function getPublicBaseUrl(
  nodeEnv = process.env.NODE_ENV ?? "development",
) {
  return validatePublicBaseUrl(
    process.env.EMAIL_PUBLIC_BASE_URL ??
      (nodeEnv === "development" || nodeEnv === "test"
        ? "http://localhost:3000"
        : undefined),
    nodeEnv,
  );
}
