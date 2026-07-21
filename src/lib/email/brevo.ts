import { BrevoClient } from "@getbrevo/brevo";

const apiKey = process.env.BREVO_API_KEY;
const senderEmail = process.env.BREVO_SENDER_EMAIL;
const senderName = process.env.BREVO_SENDER_NAME ?? "MeetMind";

function getBrevoClient() {
  if (!apiKey || !senderEmail) {
    throw new Error('Missing BREVO_API_KEY or BREVO_SENDER_EMAIL environment variable');
  }
  return new BrevoClient({ apiKey });
}

export async function sendInvitationEmail(params: {
  to: string;
  organizationName: string;
  inviteUrl: string;
}) {
  const brevo = getBrevoClient();

  await brevo.transactionalEmails.sendTransacEmail({
    sender: { email: senderEmail!, name: senderName },
    to: [{ email: params.to }],
    subject: `You're invited to join ${params.organizationName} on MeetMind`,
    htmlContent: `
      <p>You've been invited to join <strong>${params.organizationName}</strong> on MeetMind.</p>
      <p><a href="${params.inviteUrl}">Click here to accept the invitation</a></p>
      <p>This link expires in 7 days.</p>
    `,
  });
}

// Sent to every member of the organization once a new report is ready.
// Looped per-recipient (rather than one email with everyone in "to"/"bcc")
// to keep this simple and avoid bcc-list edge cases for an MVP-sized org.
export async function sendReportEmail(params: {
  to: string;
  organizationName: string;
  summary: string;
  taskCount: number;
  reportUrl: string;
}) {
  const brevo = getBrevoClient();

  await brevo.transactionalEmails.sendTransacEmail({
    sender: { email: senderEmail!, name: senderName },
    to: [{ email: params.to }],
    subject: `New meeting report for ${params.organizationName}`,
    htmlContent: `
      <p>A new meeting report is ready for <strong>${params.organizationName}</strong>.</p>
      <p>${params.summary}</p>
      <p>${params.taskCount} task(s) tracked.</p>
      <p><a href="${params.reportUrl}">View the full report</a></p>
    `,
  });
}
