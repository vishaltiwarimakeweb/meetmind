import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const knowledgeBaseDocSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
  },
  { timestamps: true }
);

export type KnowledgeBaseDoc = InferSchemaType<typeof knowledgeBaseDocSchema>;

export const KnowledgeBaseDocModel: Model<KnowledgeBaseDoc> =
  models.KnowledgeBaseDoc ?? model<KnowledgeBaseDoc>("KnowledgeBaseDoc", knowledgeBaseDocSchema);
