import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sign In | Resource Management",
  description: "Sign in to Resource Management",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex h-full flex-col">{children}</body>
    </html>
  );
}
