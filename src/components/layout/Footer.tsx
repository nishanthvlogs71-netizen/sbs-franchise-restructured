import Link from "next/link";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import Logo from "@/components/ui/Logo";
import {
  footer,
  fullAddress,
  investmentPlans,
  navLinks,
  siteConfig,
} from "@/data/site";

export default function Footer() {
  const year = 2026;

  return (
    <footer className="border-t border-white/10 bg-navy-950 text-white">
      <div className="container-page py-12 sm:py-16">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          {/* Brand Summary */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/" aria-label="Back to home">
              <Logo />
            </Link>
            <p className="mt-4 text-sm font-medium text-gold-300">
              {siteConfig.subtitle} • {siteConfig.tagline}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-royal-100/75">
              {footer.about}
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-base font-semibold text-white">Portal & Explore</h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm text-royal-100/75 sm:grid-cols-1">
              <li>
                <Link href="/opportunities" className="inline-block py-0.5 transition hover:text-gold-400">
                  Franchise Catalog
                </Link>
              </li>
              <li>
                <Link href="/ai-tools" className="inline-block py-0.5 transition hover:text-gold-400">
                  AI Franchise Tools
                </Link>
              </li>
              <li>
                <Link href="/auth" className="inline-block py-0.5 transition hover:text-gold-400">
                  Franchisor / Franchisee Login
                </Link>
              </li>
              <li>
                <Link href="/franchisee" className="inline-block py-0.5 transition hover:text-gold-400">
                  Franchisee Portal
                </Link>
              </li>
              <li>
                <Link href="/franchisor" className="inline-block py-0.5 transition hover:text-gold-400">
                  Franchisor Portal
                </Link>
              </li>
              <li>
                <Link href="/branches" className="inline-block py-0.5 transition hover:text-gold-400">
                  Multi-Branch Operations
                </Link>
              </li>
              {navLinks.slice(0, 3).map((link) => (
                <li key={link.href}>
                  <Link
                    href={`/${link.href}`}
                    className="inline-block py-0.5 transition hover:text-gold-400"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Investment Tiers */}
          <div>
            <h3 className="text-base font-semibold text-white">
              Franchise Plans
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-royal-100/75">
              {investmentPlans.plans.map((plan) => (
                <li key={plan.id}>
                  <Link
                    href="/#plans"
                    className="flex items-center justify-between gap-2 py-0.5 transition hover:text-gold-400"
                  >
                    <span>{plan.name}</span>
                    <span className="shrink-0 font-semibold text-gold-300">
                      {plan.price}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-base font-semibold text-white">Contact Us</h3>
            <ul className="mt-4 space-y-3 text-sm text-royal-100/80">
              <li className="flex items-start gap-2.5">
                <Globe className="mt-0.5 size-4 shrink-0 text-gold-400" />
                <a
                  href={siteConfig.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all transition hover:text-gold-400"
                >
                  {siteConfig.url}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-gold-400" />
                <a
                  href={`mailto:${siteConfig.email}`}
                  className="break-all transition hover:text-gold-400"
                >
                  {siteConfig.email}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 size-4 shrink-0 text-gold-400" />
                <div className="flex flex-col gap-1">
                  {siteConfig.phones.map((phone) => (
                    <a
                      key={phone.tel}
                      href={`tel:${phone.tel}`}
                      className="transition hover:text-gold-400"
                    >
                      {phone.display}
                    </a>
                  ))}
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold-400" />
                <span>{fullAddress}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-center text-xs text-royal-100/60 sm:mt-12 sm:flex-row sm:pt-8 sm:text-left">
          <p>
            © {year} {footer.copyrightHolder}. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <p>
              {siteConfig.networkName} • {siteConfig.subtitle}
            </p>
            <Link
              href="/admin"
              className="text-royal-200/70 underline-offset-4 transition hover:text-gold-400 hover:underline"
            >
              Admin Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
