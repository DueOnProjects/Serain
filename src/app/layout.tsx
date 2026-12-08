import type { Metadata } from "next";
import { Instrument_Serif, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-instrument-serif",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

export const metadata: Metadata = {
  title: "Serain — Second Brain & Time OS",
  description:
    "Handcrafted local-first workspace for your tasks, timetable, calendar, training, and second brain.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${jakarta.variable} ${jetbrains.variable} h-full`}
    >
      <body className="min-h-full bg-[#111110] text-[#F3EFE6] antialiased selection:bg-[#D99B38]/30">
        {children}
      </body>
    </html>
  );
}
