import Link from "next/link";
import { appName } from "./identity";
import { Mark } from "./mark";

export function Shell({ tag, children }: { tag?: string; children: React.ReactNode }) {
  return <main className="rw">
    <header><Link className="rw-brand" href="/"><Mark size={30}/>{appName}</Link>{tag && <span>{tag}</span>}</header>
    {children}
  </main>;
}
