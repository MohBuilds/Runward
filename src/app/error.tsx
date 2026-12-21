"use client";

import { Shell } from "./play/shell";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <Shell><h1>Something went wrong.</h1><p>Your league is safe. Load the page again.</p><button type="button" onClick={reset}>Try again</button></Shell>;
}
