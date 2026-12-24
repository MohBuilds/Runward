import Link from "next/link";
import { AccountChip } from "./account-chip";
import { appName } from "./identity";
import { Mark } from "./mark";
import { ThemeToggle } from "./theme-toggle";

export function Shell({ tag, children }: { tag?: string; children: React.ReactNode }) {
  return <main className="rw">
    <header>
      <Link className="rw-brand" href="/"><Mark size={30}/>{appName}</Link>
      <nav aria-label="Account and display">{tag && <span>{tag}</span>}<AccountChip/><ThemeToggle/></nav>
    </header>
    {children}
  </main>;
}
