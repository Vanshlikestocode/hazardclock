import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
export const metadata: Metadata = { title: "Board" };
export default function Page() {
  return <Suspense fallback={<main id="main" className="p-8">Opening your cases…</main>}><AppShell /></Suspense>;
}
