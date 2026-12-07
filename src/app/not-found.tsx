import Link from "next/link";
import { Header } from "@/components/Site";
export default function NotFound() {
  return <><Header /><main id="main" className="mx-auto max-w-[700px] px-5 py-20"><h1 className="text-[clamp(2.6rem,6vw,4.6rem)]">No one lives at this address</h1><p className="mt-4">That page doesn&apos;t exist. <Link className="link" href="/app?space=demo">Open the demo</Link> or <Link className="link" href="/">go home</Link>.</p></main></>;
}
