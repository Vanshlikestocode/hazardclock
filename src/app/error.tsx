"use client";
import Link from "next/link";
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return <main id="main" className="mx-auto max-w-[700px] px-5 py-20"><h1 className="text-[clamp(2.6rem,6vw,4.6rem)]">Something went wrong</h1><p className="mt-4">{error.message}</p><p className="mt-2 text-muted">Your saved cases have not been changed.</p><p className="mt-6 flex gap-3"><button className="btn" onClick={reset}>Try again</button><Link className="btn btn-quiet" href="/">Home page</Link></p></main>;
}
