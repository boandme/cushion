import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found · Cushion" };

export default function NotFound() {
  return (
    <div className="max-w-3xl px-4 py-16 sm:px-8">
      <h1 className="text-[44px] sm:text-[64px]">Nothing saved at this address</h1><p className="mt-2 text-[22px] font-bold">Page not found.</p>
      <p className="mt-3 text-lg text-muted">There is no page at this address. It may have been mistyped, or the link may be from an older version of the site.</p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href="/estimate" className="btn btn-primary">Estimate my cushion</Link>
        <Link href="/" className="py-2 font-semibold text-ledger underline hover:text-ledger-dark hover:decoration-2">Go to the home page</Link>
      </div>
    </div>
  );
}
