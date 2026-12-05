import type { DefaultSession } from "next-auth";

type Role = "ADMIN" | "STAFF";

declare module "next-auth" {
  interface User {
    role: Role;
  }
  interface Session {
    user: { id: string; role: Role } & DefaultSession["user"];
  }
}

// NextAuth v5 defines the JWT type in @auth/core, so the augmentation must
// target that module ("next-auth/jwt" re-exports it but cannot be augmented).
declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
  }
}
