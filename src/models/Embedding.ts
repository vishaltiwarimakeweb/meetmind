import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const embeddingSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    sourceType: {
      type: String,
      enum: ["transcript", "report", "knowledgeBaseDoc"],
      required: true,
    },
    sourceId: { type: Schema.Types.ObjectId, required: true },
    chunkText: { type: String, required: true },
    // Indexed via MongoDB Atlas Vector Search.
    vector: { type: [Number], required: true },
  },
  { timestamps: true }
);

export type Embedding = InferSchemaType<typeof embeddingSchema>;

export const EmbeddingModel: Model<Embedding> =
  models.Embedding ?? model<Embedding>("Embedding", embeddingSchema);
