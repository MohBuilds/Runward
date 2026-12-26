import Link from "next/link";
import { ViewTransition } from "react";
import { AccountChip } from "./account-chip";
import { Back } from "./back";
import { appName } from "./identity";
import { Mark } from "./mark";
import { TabBar } from "./tab-bar";
import { Toast } from "./toast";

// Pages slide the way you are going; anything untagged changes without animation.
const slide = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };

export function Shell({ back, children }: { back?: { href: string; label: string }; children: React.ReactNode }) {
  return <ViewTransition enter={slide} exit={slide} default="none"><main className="rw">
    <header>
      <Link className="rw-brand" href="/"><Mark size={30}/>{appName}</Link>
      <nav aria-label="Your account and menu"><Link className="desktop-nav" href="/leagues">My leagues</Link><Link className="desktop-nav" href="/account">My progress</Link><AccountChip/></nav>
    </header>
    {back && <Back {...back}/>}
    {children}
    <footer className="rw-footer">
      <span>© 2026 {appName}</span>
      <nav aria-label="Legal"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
    </footer>
    <TabBar/>
    <Toast/>
  </main></ViewTransition>;
}
