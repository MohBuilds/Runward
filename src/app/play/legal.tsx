import { Shell } from "./shell";

/** The address people write to about their data. Set CONTACT_EMAIL where the site runs. */
const contact = process.env.CONTACT_EMAIL;
export const updated = "24 December 2026";

export function Contact() {
  return contact ? <a href={`mailto:${contact}`}>{contact}</a> : <>the person who invited you, who can pass your request to us</>;
}

export function Legal({ title, turn, children }: { title: string; turn: string; children: React.ReactNode }) {
  return <Shell back={{ href: "/", label: "Home" }}>
    <article className="rw-legal">
      <p className="season-label">Last updated {updated}</p>
      <h1>{title} <em>{turn}</em></h1>
      {children}
    </article>
  </Shell>;
}
