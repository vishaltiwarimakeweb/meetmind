// Sends via a Slack Incoming Webhook URL the manager configured in Settings
// — simpler than a full Slack OAuth app for MVP (no app review/install flow).
export async function sendSlackReportNotification(params: {
  webhookUrl: string;
  organizationName: string;
  summary: string;
  taskCount: number;
  reportUrl: string;
}) {
  const response = await fetch(params.webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: `*New meeting report for ${params.organizationName}*\n${params.summary}\n\n${params.taskCount} task(s) tracked. <${params.reportUrl}|View full report>`,
    }),
  });

  if (!response.ok) {
    throw new Error(`Slack webhook responded with ${response.status}`);
  }
}
