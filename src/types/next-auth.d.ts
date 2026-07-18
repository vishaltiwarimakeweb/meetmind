import type { DefaultSession } from "next-auth";

// Extend Auth.js's session/JWT shape with our own domain fields, populated
// in the jwt/session callbacks in src/auth.ts.
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      organizationId: string | null;
      isManager: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    dbUserId?: string;
    organizationId?: string | null;
    isManager?: boolean;
  }
}
