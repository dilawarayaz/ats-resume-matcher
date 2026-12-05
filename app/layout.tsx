import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ATS Resume Matcher — Check Your Resume Against Any Job Description",
  description:
    "Paste a job description and your resume to get an instant ATS-style match score, matched and missing keywords, and quick wins to tailor your resume. Free, no sign-up, 100% client-side — your text never leaves your browser.",
  keywords: [
    "ats resume matcher",
    "resume keyword checker",
    "ats score",
    "resume match job description",
    "resume scanner",
    "job description keyword matcher",
    "tailor resume",
  ],
  openGraph: {
    title: "ATS Resume Matcher — Check Your Resume Against Any Job Description",
    description:
      "Paste a job description and your resume to get an instant ATS-style match score and the exact keywords you are missing. Free, no sign-up, 100% private.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
