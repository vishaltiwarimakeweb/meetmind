import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const taskSchema = new Schema(
  {
    description: { type: String, required: true },
    status: { type: String, enum: ["pending", "completed"], default: "pending" },
  },
  { _id: false }
);

const pendingTaskSchema = new Schema(
  {
    description: { type: String, required: true },
    sinceDate: { type: Date, required: true },
  },
  { _id: false }
);

const reportSchema = new Schema(
  {
    transcriptId: { type: Schema.Types.ObjectId, ref: "Transcript", required: true },
    // Denormalized for org-scoped queries/pagination without a join.
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    summary: { type: String, required: true },
    tasks: { type: [taskSchema], default: [] },
    pendingTasksFromPrevious: { type: [pendingTaskSchema], default: [] },
  },
  { timestamps: true }
);

export type Report = InferSchemaType<typeof reportSchema>;

export const ReportModel: Model<Report> = models.Report ?? model<Report>("Report", reportSchema);
