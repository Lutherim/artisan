import { Resend } from "resend";

interface NotificationEmailInput {
    to: string;
    subject: string;
    heading: string;
    body: string;
    ctaLabel?: string;
    ctaPath?: string;
}

function getAppUrl(): string {
    const raw =
        process.env.NEXT_PUBLIC_APP_URL ||
        (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
        "http://localhost:3000";

    return raw.replace(/\/+$/, "");
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export async function sendNotificationEmail({
    to,
    subject,
    heading,
    body,
    ctaLabel = "Open SkillFinder",
    ctaPath = "/dashboard",
}: NotificationEmailInput) {
    if (process.env.ENABLE_EMAILS === "false") {
        console.log(`[Email skipped locally] To: ${to} | Subject: ${subject}`);
        return { skipped: true };
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
        console.warn("RESEND_API_KEY is missing. Skipping notification email.");
        return { skipped: true };
    }

    const resend = new Resend(apiKey);
    const from =
        process.env.RESEND_FROM_EMAIL || "SkillFinder <onboarding@resend.dev>";

    const normalizedPath = ctaPath.startsWith("/") ? ctaPath : `/${ctaPath}`;
    const actionUrl = `${getAppUrl()}${normalizedPath}`;

    try {
        const { data, error } = await resend.emails.send({
            from,
            to,
            subject,
            html: `
        <div style="background-color:#F7F5F0;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#1F2421;">
          <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E6DF;border-radius:16px;overflow:hidden;">
            <div style="background:#4A5D4E;padding:20px 24px;color:#F7F5F0;">
              <strong style="font-size:18px;letter-spacing:0.3px;">SkillFinder</strong>
            </div>
            <div style="padding:24px;">
              <h2 style="margin:0 0 12px;font-size:20px;color:#1F2421;">${escapeHtml(heading)}</h2>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#3E4540;">${escapeHtml(body)}</p>
              <a href="${actionUrl}" style="display:inline-block;background:#4A5D4E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:10px;">
                ${escapeHtml(ctaLabel)}
              </a>
            </div>
            <div style="padding:14px 24px;background:#FAF8F4;border-top:1px solid #EEF0EC;font-size:12px;color:#6E7570;">
              Sent by SkillFinder • Local Artisans in South Africa
            </div>
          </div>
        </div>
      `,
        });

        if (error) {
            console.error("Resend email error:", error);
            return { success: false, error };
        }

        return { success: true, id: data?.id };
    } catch (err) {
        console.error("Unexpected email failure:", err);
        return { success: false };
    }
}
