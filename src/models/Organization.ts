import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const organizationSchema = new Schema(
  {
    name: { type: String, required: true, minlength: 5 },
    // Public embed key used to authenticate the anonymous website widget —
    // there is no user session for widget requests.
    widgetKey: { type: String, required: true, unique: true },
  },
  { timestamps: true }
);

export type Organization = InferSchemaType<typeof organizationSchema>;

export const OrganizationModel: Model<Organization> =
  models.Organization ?? model<Organization>("Organization", organizationSchema);
