import type { Metadata } from "next";
import { signedInUser } from "@/server/auth";
import { SettingsForm } from "../play/settings-form";
import { Shell } from "../play/shell";

export const metadata: Metadata = { title: "Settings · Who Runs Here", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await signedInUser();
  return <Shell back={{ href: "/account", label: "Me" }}><SettingsForm user={user && { name: user.name, email: user.email }}/></Shell>;
}
