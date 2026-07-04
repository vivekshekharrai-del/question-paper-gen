import type { Metadata } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import { ExamWizardIcon } from "@/components/ExamWizardIcon";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Exam Wizard",
  description: "AI-powered practice papers for Grade 1–10",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100">
        <nav className="sticky top-0 z-50 bg-slate-950/90 backdrop-blur-md border-b border-slate-800">
          <div className="max-w-5xl mx-auto px-6 h-16 flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 mr-4">
              <ExamWizardIcon className="w-8 h-8" />
              <span className="font-bold text-lg text-white tracking-tight">Exam Wizard</span>
            </Link>
            <Link href="/generate" className="text-sm font-medium text-slate-400 hover:text-emerald-400 transition-colors">
              Generate
            </Link>
            <Link href="/papers" className="text-sm font-medium text-slate-400 hover:text-emerald-400 transition-colors">
              Papers
            </Link>
            <Link href="/books" className="text-sm font-medium text-slate-400 hover:text-emerald-400 transition-colors">
              Books
            </Link>
            <Link href="/settings" className="text-sm font-medium text-slate-400 hover:text-emerald-400 transition-colors">
              Settings
            </Link>
          </div>
        </nav>
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
