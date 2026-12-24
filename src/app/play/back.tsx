import Link from "next/link";

/** The one way back, on every inner page: to the parent page, however you arrived. */
export function Back({ href, label }: { href: string; label: string }) {
  return <Link className="rw-back" href={href} transitionTypes={["nav-back"]}><span aria-hidden="true"/>{label}</Link>;
}
