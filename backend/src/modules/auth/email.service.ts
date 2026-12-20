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

async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const settings = emailSettings();
  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${settings.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: settings.from, to: [to], subject, html }),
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

export const EmailService = {
  assertConfigured: emailSettings,

  async sendVerification(email: string, displayName: string, token: string) {
    const { origin } = emailSettings();
    const link = `${origin}/api/v1/auth/email-verification?token=${encodeURIComponent(token)}`;
    await sendEmail(
      email,
      'Confirm your NumCrunch email',
      `<p>Hello ${escapeHtml(displayName)},</p><p>Confirm your email address to finish setting up NumCrunch.</p><p><a href="${link}">Review email confirmation</a></p><p>If you did not create this account, you can ignore this message.</p>`,
    );
  },

  async sendPasswordReset(email: string, displayName: string, token: string) {
    const { origin } = emailSettings();
    const link = `${origin}/api/v1/auth/password-reset?token=${encodeURIComponent(token)}`;
    await sendEmail(
      email,
      'Reset your NumCrunch password',
      `<p>Hello ${escapeHtml(displayName)},</p><p>Use this link to choose a new NumCrunch password. It expires in 30 minutes.</p><p><a href="${link}">Open password reset</a></p><p>If you did not request this, you can ignore this message.</p>`,
    );
  },
};
