import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const organizationSchema = new Schema(
  {
    name: { type: String, required: true, minlength: 5 },
    // Public embed key used to authenticate the anonymous website widget —
    // there is no user session for widget requests.
    widgetKey: { type: String, required: true, unique: true },

    // Google Drive integration (Phase 4): a manager connects one Drive
    // account per organization so the app can watch it for new Meet
    // transcripts. All fields are null until connected.
    driveConnectedEmail: { type: String, default: null },
    driveRefreshTokenEncrypted: { type: String, default: null },
    driveWatchFolderId: { type: String, default: null },
    driveChangesPageToken: { type: String, default: null },
    driveWatchChannelId: { type: String, default: null },
    driveWatchResourceId: { type: String, default: null },
    driveWatchChannelToken: { type: String, default: null },
    driveWatchExpiration: { type: Date, default: null },

    // Messaging (Phase 8): a Slack Incoming Webhook URL the manager pastes
    // in from their own Slack workspace — simpler than a full Slack OAuth
    // app for MVP, no app review/installation flow needed.
    slackWebhookUrl: { type: String, default: null },
  },
  { timestamps: true }
);

export type Organization = InferSchemaType<typeof organizationSchema>;

export const OrganizationModel: Model<Organization> =
  models.Organization ?? model<Organization>("Organization", organizationSchema);
