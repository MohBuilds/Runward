"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="error-page"><h1>Something interrupted your session.</h1><p>Try loading Runward again.</p><button className="btn" onClick={reset}>Try again</button></main>;
}
