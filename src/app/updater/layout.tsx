"use client";

import "@/styles/globals.css";
import { Lexend } from "next/font/google";

const lexend = Lexend({
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <html lang="en" className={lexend.className}>
        <body className="dark-theme">
          <div className="w-screen h-screen flex items-center justify-center">
            {children}
          </div>
        </body>
      </html>
    </>
  );
}
