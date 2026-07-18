import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const invitationSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    email: { type: String, required: true, lowercase: true },
    token: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ["pending", "accepted", "expired"],
      default: "pending",
    },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

export type Invitation = InferSchemaType<typeof invitationSchema>;

export const InvitationModel: Model<Invitation> =
  models.Invitation ?? model<Invitation>("Invitation", invitationSchema);
