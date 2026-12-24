import Link from "next/link";
import { AccountChip } from "./account-chip";
import { appName } from "./identity";
import { Mark } from "./mark";
import { Toast } from "./toast";

export function Shell({ children }: { children: React.ReactNode }) {
  return <main className="rw">
    <header>
      <Link className="rw-brand" href="/"><Mark size={30}/>{appName}</Link>
      <nav aria-label="Your account and menu"><AccountChip/></nav>
    </header>
    {children}
    <footer className="rw-footer">
      <span>© 2026 {appName}</span>
      <nav aria-label="Legal"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
    </footer>
    <Toast/>
  </main>;
}
