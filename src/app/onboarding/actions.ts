"use server";

import { redirect } from "next/navigation";
import { nanoid } from "nanoid";
import { auth, unstable_update } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { OrganizationModel } from "@/models/Organization";
import { UserModel } from "@/models/User";
import { InvitationModel } from "@/models/Invitation";

export async function createOrganization(formData: FormData) {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  if (session.user.organizationId) redirect("/dashboard");

  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 5) {
    throw new Error("Organization name must be at least 5 characters.");
  }

  await connectMongoose();
  const org = await OrganizationModel.create({ name, widgetKey: nanoid(24) });
  await UserModel.findByIdAndUpdate(session.user.id, {
    organizationId: org._id,
    isManager: true,
  });

  // Refresh the JWT so the session reflects the new org before we redirect —
  // otherwise the stale cached token bounces the user right back here.
  await unstable_update({});
  redirect("/dashboard");
}

export async function acceptInvitation(formData: FormData) {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  if (session.user.organizationId) redirect("/dashboard");

  const invitationId = String(formData.get("invitationId") ?? "");

  await connectMongoose();
  const invitation = await InvitationModel.findOne({
    _id: invitationId,
    email: session.user.email,
    status: "pending",
    expiresAt: { $gt: new Date() },
  });

  if (!invitation) {
    throw new Error("This invitation is no longer valid.");
  }

  await UserModel.findByIdAndUpdate(session.user.id, {
    organizationId: invitation.organizationId,
    isManager: false,
  });
  invitation.status = "accepted";
  await invitation.save();

  await unstable_update({});
  redirect("/dashboard");
}
