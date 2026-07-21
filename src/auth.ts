import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import clientPromise from "@/lib/db/mongoClient";
import { connectMongoose } from "@/lib/db/mongoose";
import { UserModel } from "@/models/User";

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  adapter: MongoDBAdapter(clientPromise, {
    // Auth.js's own identity records live in separate collections from our
    // domain `User` model (which also defaults to a "users" collection) —
    // renamed here to avoid the two colliding.
    collections: {
      Users: "authUsers",
      Accounts: "authAccounts",
      Sessions: "authSessions",
      VerificationTokens: "authVerificationTokens",
    },
  }),
  session: { strategy: "jwt" },
  pages: { signIn: "/signin" },
  providers: [Google, GitHub],
  callbacks: {
    async jwt({ token, user, trigger }) {
      const needsRefresh = Boolean(user) || trigger === "update" || !token.dbUserId;
      if (needsRefresh && token.email) {
        await connectMongoose();
        let dbUser = await UserModel.findOne({ email: token.email });
        if (!dbUser) {
          dbUser = await UserModel.create({
            name: token.name ?? token.email,
            email: token.email,
          });
        }
        token.dbUserId = dbUser._id.toString();
        token.organizationId = dbUser.organizationId ? dbUser.organizationId.toString() : null;
        token.isManager = dbUser.isManager;
        // Our own name (editable via /dashboard/profile/edit) takes over
        // from the OAuth-provided name NextAuth seeds by default.
        token.name = dbUser.name;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.dbUserId as string;
      session.user.organizationId = (token.organizationId as string | null) ?? null;
      session.user.isManager = Boolean(token.isManager);
      if (token.name) session.user.name = token.name;
      return session;
    },
  },
});
