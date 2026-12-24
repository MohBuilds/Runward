import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signedInUser } from "@/server/auth";
import { AccountForm } from "../play/account-form";
import { Shell } from "../play/shell";

export const metadata: Metadata = { title: "Account · Who Runs Here", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Only back to one of our own league boards, never to another site. */
const safeNext = (next: unknown) => typeof next === "string" && /^\/play\/leagues\/[0-9a-f-]{36}$/.test(next) ? next : null;

export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const next = safeNext(query.next);
  const user = await signedInUser();
  // Signed in from a league's "Sign in to keep it": go straight back to that board.
  if (user && next) redirect(next);
  const token = typeof query.token === "string" ? query.token : null;
  return <Shell back={next ? { href: next, label: "Back to your league" } : { href: "/leagues", label: "My leagues" }}><AccountForm user={user && { name: user.name, email: user.email }} next={next} resetToken={token}/></Shell>;
}
