"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Building2, Menu, Phone, Sparkles, UserCheck, X } from "lucide-react";
import Logo from "@/components/ui/Logo";
import Button from "@/components/ui/Button";
import { applyCta, navLinks, siteConfig } from "@/data/site";
import {
  PORTAL_AUTH_EVENT,
  PORTAL_USER_KEY,
  type PortalUser,
} from "@/lib/phpApi";

function subscribeAuth(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(PORTAL_AUTH_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(PORTAL_AUTH_EVENT, cb);
  };
}

function getUserRaw(): string | null {
  return sessionStorage.getItem(PORTAL_USER_KEY);
}

function getServerUserRaw(): string | null {
  return null;
}

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const rawUser = useSyncExternalStore(
    subscribeAuth,
    getUserRaw,
    getServerUserRaw
  );

  let portalUser: PortalUser | null = null;
  if (rawUser) {
    try {
      portalUser = JSON.parse(rawUser) as PortalUser;
    } catch {
      portalUser = null;
    }
  }

  const portalHref =
    portalUser?.role === "franchisor"
      ? "/franchisor"
      : portalUser?.role === "branch_manager"
        ? "/branches"
        : portalUser
          ? "/franchisee"
          : "/auth";

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-navy-950/95 backdrop-blur-lg">
      <nav
        aria-label="Primary navigation"
        className="container-page flex items-center justify-between gap-3 py-2.5 sm:py-3.5"
      >
        <Link
          href="/"
          aria-label="SBS Technologies home"
          className="shrink-0"
          onClick={() => setIsOpen(false)}
        >
          <Logo />
        </Link>

        {/* Desktop links */}
        <div className="hidden items-center gap-4 xl:flex">
          {navLinks.slice(0, 5).map((link) => (
            <Link
              key={link.href}
              href={`/${link.href}`}
              className="text-sm font-medium text-white/80 transition hover:text-gold-400"
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/opportunities"
            className="inline-flex items-center gap-1 text-sm font-medium text-white/85 transition hover:text-gold-400"
          >
            <Building2 className="size-3.5 text-gold-400" />
            Catalog
          </Link>
          <Link
            href="/ai-tools"
            className="inline-flex items-center gap-1 text-sm font-medium text-white/85 transition hover:text-gold-400"
          >
            <Sparkles className="size-3.5 text-gold-400" />
            AI Tools
          </Link>
          <Link
            href="/branches"
            className="text-sm font-medium text-white/80 transition hover:text-gold-400"
          >
            Branches
          </Link>
        </div>

        {/* Desktop CTA */}
        <div className="hidden items-center gap-2.5 xl:flex">
          <Link
            href={portalHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-gold-400/60 hover:bg-white/10"
          >
            <UserCheck className="size-3.5 text-gold-400" />
            {portalUser ? `${portalUser.fullName.split(" ")[0]} Portal` : "Partner Login"}
          </Link>
          <Button href={`/${applyCta.href}`} size="sm" withArrow>
            Apply Now
          </Button>
        </div>

        {/* Mobile / Tablet right actions */}
        <div className="flex items-center gap-2 xl:hidden">
          <Link
            href={portalHref}
            className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/5 px-3 py-2 text-xs font-semibold text-white"
            onClick={() => setIsOpen(false)}
          >
            <UserCheck className="size-3.5 text-gold-400" />
            {portalUser ? "Portal" : "Login"}
          </Link>
          <Button
            href={`/${applyCta.href}`}
            size="sm"
            className="px-3.5 py-2 text-xs sm:px-5 sm:text-sm"
            onClick={() => setIsOpen(false)}
          >
            Apply
          </Button>

          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className="grid size-10 place-items-center rounded-xl border border-white/15 bg-white/5 text-white transition hover:bg-white/10"
            aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={isOpen}
          >
            {isOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {/* Mobile / Tablet Drawer */}
      {isOpen && (
        <div className="border-t border-white/10 bg-navy-950/98 backdrop-blur-xl xl:hidden">
          <div className="container-page py-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Link
                href="/opportunities"
                onClick={() => setIsOpen(false)}
                className="flex min-h-[44px] items-center rounded-xl border border-gold-400/30 bg-gold-400/10 px-3.5 py-2.5 text-sm font-semibold text-gold-300"
              >
                Franchise Catalog
              </Link>
              <Link
                href="/ai-tools"
                onClick={() => setIsOpen(false)}
                className="flex min-h-[44px] items-center rounded-xl border border-gold-400/30 bg-gold-400/10 px-3.5 py-2.5 text-sm font-semibold text-gold-300"
              >
                AI Franchise Tools
              </Link>
              <Link
                href={portalHref}
                onClick={() => setIsOpen(false)}
                className="flex min-h-[44px] items-center rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm font-semibold text-white"
              >
                {portalUser ? "My Portal" : "Partner Sign In"}
              </Link>
              <Link
                href="/branches"
                onClick={() => setIsOpen(false)}
                className="flex min-h-[44px] items-center rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm font-medium text-white/90"
              >
                Branches
              </Link>
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={`/${link.href}`}
                  onClick={() => setIsOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm font-medium text-white/90 transition hover:border-gold-400/50 hover:bg-white/10 hover:text-gold-300"
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href="/admin"
                onClick={() => setIsOpen(false)}
                className="flex min-h-[44px] items-center rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm font-medium text-white/90"
              >
                Admin Panel
              </Link>
            </div>

            <div className="mt-4 flex flex-col gap-2.5 border-t border-white/10 pt-4 sm:flex-row">
              <Button
                href={`/${applyCta.href}`}
                fullWidth
                withArrow
                onClick={() => setIsOpen(false)}
              >
                Apply for Franchise
              </Button>
              <a
                href={`tel:${siteConfig.phones[0].tel}`}
                onClick={() => setIsOpen(false)}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <Phone className="size-4 text-gold-400" />
                <span>Call {siteConfig.phones[0].display}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
