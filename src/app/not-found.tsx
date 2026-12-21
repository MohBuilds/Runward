import Link from "next/link";
import { Shell } from "./play/shell";

export default function NotFound() {
  return <Shell><h1>Nobody runs here.</h1><p>We could not find that page.</p><Link className="rw-button" href="/">Back to Who Runs Here</Link></Shell>;
}
