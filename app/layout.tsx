import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Intervju-tränare",
  description: "Träna på jobbintervjuer baserat på riktiga arbetsannonser."
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="sv" className="bg-background text-foreground">
      <body className="min-h-screen bg-background antialiased">
        {children}
      </body>
    </html>
  );
}


