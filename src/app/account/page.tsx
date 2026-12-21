import type { Metadata } from "next";
import { signedInUser } from "@/server/auth";
import { AccountForm } from "../play/account-form";
import { Shell } from "../play/shell";

export const metadata: Metadata = { title: "Account · Who Runs Here", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await signedInUser();
  return <Shell><AccountForm user={user && { name: user.name, email: user.email }}/></Shell>;
}
