import { Plus_Jakarta_Sans, Poppins } from "next/font/google";
import "./globals.css";
import AiAssistantWidget from "@/components/ai/AiAssistantWidget";
import {
  metadata as siteMetadata,
  viewport as siteViewport,
  structuredDataGraph,
} from "./metadata";

// Body font
const fontBody = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

// Heading font
const fontHeading = Poppins({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-heading",
  display: "swap",
});

// SEO metadata + structured data are defined in ./metadata.ts
export const metadata = siteMetadata;
export const viewport = siteViewport;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${fontBody.variable} ${fontHeading.variable}`}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredDataGraph),
          }}
        />
        {children}
        <AiAssistantWidget />
      </body>
    </html>
  );
}
