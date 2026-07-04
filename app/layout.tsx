import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CS Role Scout",
  description: "Find Customer Success roles that fit your resume",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
