import { BrevoClient } from "@getbrevo/brevo";

const apiKey = process.env.BREVO_API_KEY;
const senderEmail = process.env.BREVO_SENDER_EMAIL;
const senderName = process.env.BREVO_SENDER_NAME ?? "MeetMind";

export async function sendInvitationEmail(params: {
  to: string;
  organizationName: string;
  inviteUrl: string;
}) {
  if (!apiKey || !senderEmail) {
    throw new Error(
      'Missing BREVO_API_KEY or BREVO_SENDER_EMAIL environment variable'
    );
  }

  const brevo = new BrevoClient({ apiKey });

  await brevo.transactionalEmails.sendTransacEmail({
    sender: { email: senderEmail, name: senderName },
    to: [{ email: params.to }],
    subject: `You're invited to join ${params.organizationName} on MeetMind`,
    htmlContent: `
      <p>You've been invited to join <strong>${params.organizationName}</strong> on MeetMind.</p>
      <p><a href="${params.inviteUrl}">Click here to accept the invitation</a></p>
      <p>This link expires in 7 days.</p>
    `,
  });
}
