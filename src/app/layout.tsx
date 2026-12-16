import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ATHLETIX PRO | Athlete Management, Nutrition & Fitness Analytics",
  description:
    "TRAIN SMART. TRACK EVERYTHING. BUILD BETTER. Production-ready athlete management, Tamil Nadu diet planning, workout programming, and analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full bg-[#08090B] text-white flex flex-col selection:bg-[#C6FF45] selection:text-[#08090B]">
        {children}
      </body>
    </html>
  );
}
