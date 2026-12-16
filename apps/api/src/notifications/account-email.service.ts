import { Injectable } from "@nestjs/common";

export type AccountEmailTemplate =
  | {
      kind: "verification";
      to: string;
      locale: "en" | "fa";
      displayName: string;
      url: string;
      expiresMinutes: number;
    }
  | {
      kind: "password_reset";
      to: string;
      locale: "en" | "fa";
      url: string;
      expiresMinutes: number;
    }
  | {
      kind: "creator_invitation";
      to: string;
      locale: "en" | "fa";
      organizationName: string;
      roleName: string;
      url: string;
      expiresHours: number;
    };

@Injectable()
export class AccountEmailService {
  async send(template: AccountEmailTemplate): Promise<{ accepted: boolean }> {
    const provider = (
      process.env.EMAIL_PROVIDER ?? "development"
    ).toLowerCase();
    const content = this.render(template);
    if (provider === "resend") {
      const apiKey = process.env.RESEND_API_KEY;
      if (!apiKey)
        throw new Error("RESEND_API_KEY is required for email delivery");
      const from =
        process.env.EMAIL_FROM_ADDRESS ??
        "Castaminofen <noreply@castaminofen.com>";
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from,
              to: [template.to],
              subject: content.subject,
              html: content.html,
              text: content.text,
            }),
          });
          if (response.ok) return { accepted: true };
          if (!this.isTransientStatus(response.status)) {
            throw new Error(
              `Email provider rejected the request (${response.status})`,
            );
          }
          if (attempt === 3)
            throw new Error(
              `Email provider request failed after 3 attempts (${response.status})`,
            );
          await this.waitBeforeRetry(response);
          continue;
        } catch (error) {
          if (
            error instanceof Error &&
            error.message.startsWith("Email provider rejected")
          )
            throw error;
          if (attempt === 3) throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, attempt * 250));
      }
    }
    if (process.env.NODE_ENV === "production")
      throw new Error("A production EMAIL_PROVIDER is not configured");
    process.stderr.write(
      `${JSON.stringify({
        service: "account-email",
        event: "development_delivery_log_only",
        kind: template.kind,
        accepted: false,
      })}\n`,
    );
    return { accepted: false };
  }

  private isTransientStatus(status: number): boolean {
    return status === 429 || status >= 500;
  }

  private async waitBeforeRetry(response: Response): Promise<void> {
    const retryAfter = response.headers.get("retry-after");
    if (retryAfter) {
      const seconds = Number(retryAfter);
      if (Number.isFinite(seconds) && seconds >= 0) {
        await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
        return;
      }
      const date = Date.parse(retryAfter);
      if (Number.isFinite(date)) {
        const delay = Math.max(0, date - Date.now());
        await new Promise((resolve) => setTimeout(resolve, delay));
        return;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  private render(template: AccountEmailTemplate): {
    subject: string;
    html: string;
    text: string;
  } {
    const fa = template.locale === "fa";
    if (template.kind === "verification") {
      const subject = fa
        ? "تأیید نشانی ایمیل کستامینوفن"
        : "Verify your Castaminofen email";
      const text = fa
        ? `سلام ${template.displayName}، نشانی ایمیل خود را تأیید کنید: ${template.url}\nاین پیوند تا ${template.expiresMinutes} دقیقه معتبر است.`
        : `Hello ${template.displayName}, verify your email: ${template.url}\nThis link expires in ${template.expiresMinutes} minutes.`;
      return {
        subject,
        text,
        html: this.layout(
          fa,
          subject,
          fa ? "نشانی ایمیل خود را تأیید کنید" : "Verify your email address",
          text,
          template.url,
          `${template.expiresMinutes} ${fa ? "دقیقه" : "minutes"}`,
          template.displayName,
        ),
      };
    }
    if (template.kind === "password_reset") {
      const subject = fa
        ? "بازنشانی گذرواژه کستامینوفن"
        : "Reset your Castaminofen password";
      const text = fa
        ? `برای بازنشانی گذرواژه از این پیوند استفاده کنید: ${template.url}\nاین پیوند تا ${template.expiresMinutes} دقیقه معتبر است.`
        : `Reset your password: ${template.url}\nThis link expires in ${template.expiresMinutes} minutes.`;
      return {
        subject,
        text,
        html: this.layout(
          fa,
          subject,
          fa ? "بازنشانی گذرواژه" : "Reset your password",
          text,
          template.url,
          `${template.expiresMinutes} ${fa ? "دقیقه" : "minutes"}`,
        ),
      };
    }
    const subject = fa
      ? "دعوت به تیم سازنده کستامینوفن"
      : "Castaminofen creator team invitation";
    const text = fa
      ? `به ${template.organizationName} به نقش ${template.roleName} دعوت شده‌اید: ${template.url}\nاین دعوت تا ${template.expiresHours} ساعت معتبر است.`
      : `You have been invited to ${template.organizationName} as ${template.roleName}: ${template.url}\nThis invitation expires in ${template.expiresHours} hours.`;
    return {
      subject,
      text,
      html: this.layout(
        fa,
        subject,
        fa ? "دعوت به تیم سازنده" : "Creator team invitation",
        text,
        template.url,
        `${template.expiresHours} ${fa ? "ساعت" : "hours"}`,
      ),
    };
  }

  private layout(
    fa: boolean,
    subject: string,
    heading: string,
    text: string,
    url: string,
    expiry: string,
    greeting?: string,
  ): string {
    const direction = fa ? "rtl" : "ltr";
    const align = fa ? "right" : "left";
    const button = fa ? "ادامه" : "Continue";
    return `<!doctype html><html lang="${fa ? "fa" : "en"}" dir="${direction}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#f4f1ea;font-family:Arial,sans-serif;color:#26231f"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border-radius:16px;padding:32px"><tr><td dir="${direction}" style="text-align:${align}"><h1 style="margin:0 0 16px;color:#1c1a17;font-size:24px">${heading}</h1>${greeting ? `<p>${fa ? "سلام" : "Hello"} ${greeting}</p>` : ""}<p style="line-height:1.7">${text.replace(url, "")}</p><p><a href="${this.escapeHtml(url)}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#ecb84b;color:#1c1a17;text-decoration:none;font-weight:700">${button}</a></p><p style="font-size:13px;color:#706a60">${fa ? "اعتبار" : "Expires"}: ${expiry}</p></td></tr></table></td></tr></table></body></html>`;
  }

  private escapeHtml(value: string): string {
    return value.replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#039;",
        })[char]!,
    );
  }
}
