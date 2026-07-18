import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const messageSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    // Null for anonymous public-widget conversations.
    forUser: { type: Schema.Types.ObjectId, ref: "User", default: null },
    // Groups messages into one conversation; the only identity anonymous
    // widget visitors have.
    sessionId: { type: String, required: true },
    content: { type: String, required: true },
    sentBy: { type: String, enum: ["user", "assistant"], required: true },
  },
  { timestamps: true }
);

export type Message = InferSchemaType<typeof messageSchema>;

export const MessageModel: Model<Message> =
  models.Message ?? model<Message>("Message", messageSchema);
