import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const leadSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    // Ties the lead back to its widget conversation.
    sourceSessionId: { type: String, default: null },
  },
  { timestamps: true }
);

export type Lead = InferSchemaType<typeof leadSchema>;

export const LeadModel: Model<Lead> = models.Lead ?? model<Lead>("Lead", leadSchema);
