"use server";

import { redirect } from "next/navigation";
import { auth, unstable_update } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { UserModel } from "@/models/User";

export async function updateProfile(formData: FormData) {
  const session = await auth();
  if (!session?.user) redirect("/signin");

  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) {
    throw new Error("Name must be at least 2 characters.");
  }

  await connectMongoose();
  await UserModel.findByIdAndUpdate(session.user.id, { name });

  // Refresh the cached session name (see the jwt callback in src/auth.ts)
  // so the Navbar/profile page reflect the change immediately.
  await unstable_update({});
  redirect("/dashboard/profile");
}
