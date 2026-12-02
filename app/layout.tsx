import type { Metadata } from "next";
import "./globals.css";
import "./sajulab.css";

export const metadata: Metadata = {
  title: "나의사주 | 질문부터 시작하는 개인 맞춤 사주 리포트",
  description:
    "종합 인생, 커플·부부 궁합, 자녀 사주, 2027 신년 운세와 무료 일주 사주 체험까지. 결제 즉시 맞춤 분석과 PDF 리포트를 받아보세요.",
  icons: {
    icon: "/favicon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
