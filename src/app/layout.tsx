import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Poppins } from "next/font/google";
import {
  faq,
  howItWorks,
  investmentPlans,
  siteConfig,
  softwarePortfolio,
} from "../data/site";
import "./globals.css";
import AiAssistantWidget from "@/components/ai/AiAssistantWidget";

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

// ---------- AI & Search Engine SEO Metadata ----------
export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} – ${siteConfig.networkName} | IT, Software & AI Franchise India`,
    template: `%s | ${siteConfig.name}`,
  },
  description:
    "Become an SBS Technologies Franchise Partner in India. Start your own software, ERP, CRM, HRMS, POS, AI automation, web & mobile development, and IT training business with Associate to Master Franchise plans starting from ₹1,00,000.",
  keywords: [
    ...siteConfig.keywords,
    "SBS ERP CRM HRMS POS franchise",
    "AI automation franchise India",
    "software company franchise partner",
    "technology business opportunity India",
    "Smart Business Solutions Erode",
  ],
  category: "Technology & Business Franchise",
  applicationName: siteConfig.name,
  icons: {
    icon: "/images/sbs-logo.png",
    apple: "/images/sbs-logo.png",
  },
  authors: [{ name: siteConfig.name, url: siteConfig.url }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: `${siteConfig.name} – ${siteConfig.networkName} | ${siteConfig.tagline}`,
    description: siteConfig.description,
    images: [
      {
        url: "/images/sbs-logo.png",
        width: 512,
        height: 512,
        alt: "SBS Technologies – Smart Business Solutions Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} – ${siteConfig.networkName}`,
    description: siteConfig.description,
    images: ["/images/sbs-logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#081633",
};

// ---------- Structured Data Graph (SEO + AI Answer Engines / GEO) ----------
const structuredDataGraph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": ["Organization", "LocalBusiness"],
      "@id": `${siteConfig.url}/#organization`,
      name: siteConfig.name,
      alternateName: siteConfig.subtitle,
      slogan: siteConfig.tagline,
      url: siteConfig.url,
      logo: `${siteConfig.url}/images/sbs-logo.png`,
      image: `${siteConfig.url}/images/sbs-logo.png`,
      description: siteConfig.description,
      email: siteConfig.email,
      telephone: siteConfig.phones[0].tel,
      areaServed: {
        "@type": "Country",
        name: "India",
      },
      address: {
        "@type": "PostalAddress",
        streetAddress: siteConfig.address.street,
        addressLocality: siteConfig.address.city,
        addressRegion: siteConfig.address.state,
        postalCode: siteConfig.address.postalCode,
        addressCountry: siteConfig.address.country,
      },
      contactPoint: siteConfig.phones.map((phone) => ({
        "@type": "ContactPoint",
        telephone: phone.tel,
        contactType: "franchise inquiries",
        email: siteConfig.email,
        areaServed: "IN",
        availableLanguage: ["English", "Tamil"],
      })),
    },
    {
      "@type": "WebSite",
      "@id": `${siteConfig.url}/#website`,
      url: siteConfig.url,
      name: `${siteConfig.name} – ${siteConfig.networkName}`,
      publisher: { "@id": `${siteConfig.url}/#organization` },
      inLanguage: "en-IN",
    },
    {
      "@type": "Service",
      "@id": `${siteConfig.url}/#franchise-service`,
      name: "SBS Technologies Franchise Partner Program",
      provider: { "@id": `${siteConfig.url}/#organization` },
      areaServed: { "@type": "Country", name: "India" },
      serviceType: "Software, IT Services & AI Solutions Franchise Partnership",
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "SBS Franchise Investment Plans & Software Portfolio",
        itemListElement: [
          ...investmentPlans.plans.map((plan) => ({
            "@type": "Offer",
            name: `${plan.name} (${plan.price})`,
            description: plan.benefits.join("; "),
            priceCurrency: "INR",
            price: plan.price.replace(/[^0-9]/g, ""),
            availability: "https://schema.org/InStock",
          })),
          ...softwarePortfolio.products.map((product) => ({
            "@type": "Offer",
            itemOffered: {
              "@type": "SoftwareApplication",
              name: product.name,
              applicationCategory: product.category,
            },
          })),
        ],
      },
    },
    {
      "@type": "HowTo",
      "@id": `${siteConfig.url}/#onboarding-steps`,
      name: "How to Become an SBS Franchise Partner",
      description: howItWorks.description,
      step: howItWorks.steps.map((step) => ({
        "@type": "HowToStep",
        position: step.stepNumber,
        name: step.title,
        text: step.description,
      })),
    },
    {
      "@type": "FAQPage",
      "@id": `${siteConfig.url}/#faq`,
      mainEntity: faq.items.map((item) => ({
        "@type": "Question",
        name: item.question.replace(/^\d+\.\s*/, ""),
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ],
};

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
