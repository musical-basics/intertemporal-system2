import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Intertemporal System 2",
  description: "A 14-Lionel scheduling and task logging system.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
