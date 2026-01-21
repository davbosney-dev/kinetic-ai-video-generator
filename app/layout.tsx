import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cartoon Image Processor",
  description: "Transform your images into cartoon style",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
