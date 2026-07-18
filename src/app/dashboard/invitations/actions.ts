"use server";

import { revalidatePath } from "next/cache";
import { nanoid } from "nanoid";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { InvitationModel } from "@/models/Invitation";
import { OrganizationModel } from "@/models/Organization";
import { sendInvitationEmail } from "@/lib/email/brevo";

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createInvitation(formData: FormData) {
  // Authorization check: only managers may invite, verified server-side
  // (not just via the hidden UI) since actions can be called directly.
  const session = await auth();
  if (!session?.user?.organizationId || !session.user.isManager) {
    throw new Error("Only managers can send invitations.");
  }

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!email) {
    throw new Error("Email is required.");
  }

  await connectMongoose();
  const org = await OrganizationModel.findById(session.user.organizationId);
  if (!org) throw new Error("Organization not found.");

  const token = nanoid(32);
  const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

  await InvitationModel.create({
    organizationId: org._id,
    email,
    token,
    invitedBy: session.user.id,
    expiresAt,
  });

  const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL}/invite/${token}`;
  await sendInvitationEmail({ to: email, organizationName: org.name, inviteUrl });

  revalidatePath("/dashboard/invitations");
}
