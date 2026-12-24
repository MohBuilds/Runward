import Link from "next/link";
export default function NotFound() {
  return <main className="error-page"><h1>This route is unclaimed.</h1><p>We couldn’t find that page.</p><Link className="btn" href="/">Back to Runward</Link></main>;
}
