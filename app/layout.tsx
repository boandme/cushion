import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Toc } from "@/components/Toc";
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "./globals.css";

const TITLE = "Cushion: how much to set aside for medical bills";
const DESCRIPTION = "A machine-learning model trained on the Medical Expenditure Panel Survey estimates the range of yearly out-of-pocket health costs for people like you, and how big a savings cushion covers them.";
// absolute links for link previews (chat apps and email show the title, the description and a picture of the landing page)
export const metadata: Metadata = {
  metadataBase: new URL("https://boandme.github.io/cushion/"),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", url: "./", images: [{ url: "og.png", width: 1200, height: 630, alt: "The Cushion home page" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["og.png"] },
};
export const viewport: Viewport = { themeColor: "#ffd60a", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only z-50 bg-white px-3 py-2 focus:not-sr-only focus:fixed focus:left-2 focus:top-2">Skip to content</a>
        <div className="shell lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
          <aside className="toc-rail px-4 pt-4 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:pl-6 lg:pt-8">
            <Link href="/" className="text-[34px] font-extrabold leading-none tracking-tight hover:underline lg:text-[44px]">Cushion</Link>
            <nav aria-label="Contents" className="mt-6 hidden lg:block"><Toc /></nav>
            <details className="mt-2 lg:hidden">
              <summary className="min-h-11 cursor-pointer py-2 font-bold">Contents</summary>
              <nav aria-label="Contents (phone)" className="pb-2"><Toc /></nav>
            </details>
          </aside>
          <div className="min-w-0">
            <main id="main">{children}</main>
            <footer className="border-t-[3px] border-ink px-4 py-6 text-[16px] sm:px-8">
              <p className="max-w-4xl"><strong>Educational estimate, not financial or medical advice.</strong> Cushion describes what people with similar answers spent in a national survey. It can&apos;t know your bills, plan or prices.</p>
              <p className="mt-1 max-w-4xl">Your answers are used only to compute the estimate and are not stored. Data: AHRQ Medical Expenditure Panel Survey, public use files.</p>
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}
