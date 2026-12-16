-- One active verification token per user.
CREATE UNIQUE INDEX "email_verification_tokens_active_user_key"
ON "email_verification_tokens" ("userId")
WHERE "consumedAt" IS NULL;

-- One active password reset token per user.
CREATE UNIQUE INDEX "password_reset_tokens_active_user_key"
ON "password_reset_tokens" ("userId")
WHERE "consumedAt" IS NULL;

-- One pending invitation per organization and normalized email.
CREATE UNIQUE INDEX "creator_invitations_pending_email_key"
ON "creator_invitations" ("organizationId", "emailNormalized")
WHERE "status" = 'PENDING';
