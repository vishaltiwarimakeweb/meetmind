import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const transcriptSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    transcript: { type: String, required: true },
    // When the Meet call happened, distinct from createdAt (when the
    // backend ingested the doc from Google Drive).
    meetingDate: { type: Date, required: true },
  },
  { timestamps: true }
);

export type Transcript = InferSchemaType<typeof transcriptSchema>;

export const TranscriptModel: Model<Transcript> =
  models.Transcript ?? model<Transcript>("Transcript", transcriptSchema);
