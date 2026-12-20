import { assertEmailDeliveryConfiguration, env } from '../../config/env.js';
import { ApiError } from '../../shared/errors.js';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!);
}

function emailSettings() {
  try {
    assertEmailDeliveryConfiguration();
  } catch {
    throw new ApiError(503, 'Email delivery is not configured yet.', 'EMAIL_NOT_CONFIGURED');
  }
  return {
    apiKey: env.RESEND_API_KEY!,
    from: env.EMAIL_FROM!,
    origin: env.PUBLIC_API_ORIGIN!.replace(/\/+$/, ''),
  };
}

async function sendEmail(to: string, subject: string, html: string, text: string): Promise<void> {
  const settings = emailSettings();
  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${settings.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: settings.from, to: [to], subject, html, text }),
    });
  } catch {
    throw new ApiError(503, 'Email could not be sent. Try again shortly.', 'EMAIL_DELIVERY_FAILED');
  }
  if (!response.ok) {
    // Avoid logging the provider response, recipient address, or secret.
    console.error('Resend rejected an email request with status', response.status);
    throw new ApiError(503, 'Email could not be sent. Try again shortly.', 'EMAIL_DELIVERY_FAILED');
  }
}

function brandedEmail(options: {
  preview: string;
  greeting: string;
  message: string;
  buttonLabel: string;
  link: string;
  note: string;
}): { html: string; text: string } {
  const safeLink = escapeHtml(options.link);
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>NumCrunch</title>
  </head>
  <body style="margin:0;background:#f3f4f1;font-family:Arial,Helvetica,sans-serif;color:#171918;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(options.preview)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f4f1;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e3e5e1;">
          <tr><td style="padding:32px 36px 12px;">
            <p style="margin:0;color:#777c78;font-size:13px;letter-spacing:2px;text-transform:uppercase;">NumCrunch</p>
            <h1 style="margin:22px 0 12px;font-size:26px;line-height:1.3;font-weight:600;">${escapeHtml(options.greeting)}</h1>
            <p style="margin:0;color:#666c68;font-size:16px;line-height:1.7;">${escapeHtml(options.message)}</p>
            <table role="presentation" cellspacing="0" cellpadding="0" style="margin:26px 0 22px;">
              <tr><td bgcolor="#171918" style="background:#171918;">
                <a href="${safeLink}" style="display:inline-block;padding:15px 24px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;">${escapeHtml(options.buttonLabel)}</a>
              </td></tr>
            </table>
            <p style="margin:0 0 8px;color:#777c78;font-size:13px;line-height:1.6;">If the button doesn’t open, copy this link into your browser:</p>
            <p style="margin:0 0 22px;font-size:13px;line-height:1.6;word-break:break-all;"><a href="${safeLink}" style="color:#5c50c8;">${safeLink}</a></p>
            <p style="margin:0;color:#777c78;font-size:13px;line-height:1.6;">${escapeHtml(options.note)}</p>
          </td></tr>
          <tr><td style="padding:18px 36px;border-top:1px solid #eceeeb;color:#929692;font-size:12px;line-height:1.5;">NumCrunch · Personal finance, kept in sync</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
  const text = `${options.greeting}\n\n${options.message}\n\n${options.buttonLabel}: ${options.link}\n\n${options.note}\n\nNumCrunch`;
  return { html, text };
}

export const EmailService = {
  assertConfigured: emailSettings,

  async sendVerification(email: string, displayName: string, token: string) {
    const { origin } = emailSettings();
    const link = `${origin}/api/v1/auth/email-verification?token=${encodeURIComponent(token)}`;
    const content = brandedEmail({
      preview: 'Confirm your email to finish setting up NumCrunch.',
      greeting: `Hello ${displayName},`,
      message: 'Confirm your email address to finish setting up your NumCrunch account.',
      buttonLabel: 'CONFIRM EMAIL',
      link,
      note: 'If you didn’t create a NumCrunch account, you can ignore this email.',
    });
    await sendEmail(
      email,
      'Confirm your NumCrunch email',
      content.html,
      content.text,
    );
  },

  async sendPasswordReset(email: string, displayName: string, token: string) {
    const { origin } = emailSettings();
    const link = `${origin}/api/v1/auth/password-reset?token=${encodeURIComponent(token)}`;
    const content = brandedEmail({
      preview: 'Use the secure link to reset your NumCrunch password.',
      greeting: `Hello ${displayName},`,
      message: 'We received a request to reset your NumCrunch password. Choose a new password using the button below. This link expires in 30 minutes.',
      buttonLabel: 'RESET PASSWORD',
      link,
      note: 'If you didn’t request a password reset, you can ignore this email. Your password will stay unchanged.',
    });
    await sendEmail(
      email,
      'Reset your NumCrunch password',
      content.html,
      content.text,
    );
  },
};
