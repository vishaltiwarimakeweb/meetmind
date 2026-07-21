import type { HydratedDocument } from "mongoose";
import { OrganizationModel } from "@/models/Organization";
import { UserModel } from "@/models/User";
import type { Report } from "@/models/Report";
import { sendReportEmail } from "@/lib/email/brevo";
import { sendSlackReportNotification } from "@/lib/messaging/slack";

// Fires once a report is finished — never throws, since a delivery failure
// shouldn't undo the report that already exists in the database.
export async function notifyReportReady(report: HydratedDocument<Report>) {
  const org = await OrganizationModel.findById(report.organizationId);
  if (!org) return;

  const reportUrl = `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/reports/${report._id.toString()}`;
  const taskCount = report.tasks.length;

  const members = await UserModel.find({ organizationId: org._id }, "email");
  for (const member of members) {
    try {
      await sendReportEmail({
        to: member.email,
        organizationName: org.name,
        summary: report.summary,
        taskCount,
        reportUrl,
      });
    } catch (error) {
      console.error(`Report email failed for ${member.email}:`, error);
    }
  }

  if (org.slackWebhookUrl) {
    try {
      await sendSlackReportNotification({
        webhookUrl: org.slackWebhookUrl,
        organizationName: org.name,
        summary: report.summary,
        taskCount,
        reportUrl,
      });
    } catch (error) {
      console.error(`Slack notification failed for report ${report._id}:`, error);
    }
  }
}
