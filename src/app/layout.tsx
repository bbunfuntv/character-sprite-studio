import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SD / Pixel Character Motion Studio",
  description: "귀엽고 빠르게 움직이는 캐릭터 제작 웹앱",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
