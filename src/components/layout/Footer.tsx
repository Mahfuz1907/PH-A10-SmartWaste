import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { Facebook, Instagram, Linkedin, Mail, Phone, Recycle, Youtube } from "lucide-react";

// TODO: replace these placeholder contact details / social profile URLs with the real ones.
const CONTACT_EMAIL = "support@smartwasteplatform.com";
const CONTACT_PHONE_DISPLAY = "+880 1700-000000";
const CONTACT_PHONE_HREF = "tel:+8801700000000";

const QUICK_LINKS = [
  { href: "/", label: "Home" },
  { href: "/#about", label: "About Us" },
  { href: "/services", label: "Services" },
  { href: "/waste-categories", label: "Waste Categories" },
  { href: "/login", label: "Login" },
  { href: "/register", label: "Register" },
];

// Category pages filter by `?category=<slug>`; the waste-categories page reads it later.
const CATEGORY_LINKS = [
  { href: "/waste-categories?category=plastic", label: "Plastic Waste" },
  { href: "/waste-categories?category=organic", label: "Organic Waste" },
  { href: "/waste-categories?category=paper-cardboard", label: "Paper & Cardboard" },
  { href: "/waste-categories?category=metal-scrap", label: "Metal & Scrap" },
  { href: "/waste-categories?category=e-waste", label: "E-Waste" },
  { href: "/waste-categories?category=glass", label: "Glass Waste" },
];

/** Modern X (formerly Twitter) logo — Lucide has no X brand icon, so this is an inline SVG. */
function XIcon(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  );
}

interface SocialLink {
  label: string;
  href: string;
  icon: ReactNode;
}

const SOCIAL_LINKS: SocialLink[] = [
  {
    label: "Smart Waste Platform on X",
    href: "https://x.com",
    icon: <XIcon className="h-4 w-4" />,
  },
  {
    label: "Smart Waste Platform on Facebook",
    href: "https://facebook.com",
    icon: <Facebook className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: "Smart Waste Platform on Instagram",
    href: "https://instagram.com",
    icon: <Instagram className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: "Smart Waste Platform on LinkedIn",
    href: "https://linkedin.com",
    icon: <Linkedin className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: "Smart Waste Platform on YouTube",
    href: "https://youtube.com",
    icon: <Youtube className="h-4 w-4" aria-hidden="true" />,
  },
];

const linkClass =
  "text-sm text-emerald-100/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-950 rounded-sm";

const headingClass = "text-sm font-semibold uppercase tracking-wide text-white";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="w-full bg-emerald-950 text-emerald-50">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.3fr]">
          {/* Brand + description + socials */}
          <div className="min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-950"
              aria-label="Smart Waste Platform — home"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                <Recycle className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="truncate text-lg font-bold leading-tight tracking-tight text-white">
                Smart Waste <span className="text-emerald-400">Platform</span>
              </span>
            </Link>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-emerald-100/70">
              Smart, scheduled waste collection and responsible recycling for homes and
              businesses — book a pickup, track your request, and keep recyclables out of
              landfill.
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-emerald-100/80 transition-colors hover:border-emerald-500 hover:bg-emerald-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-950"
                >
                  {social.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Quick navigation */}
          <nav aria-labelledby="footer-quick-links" className="min-w-0">
            <h3 id="footer-quick-links" className={headingClass}>
              Quick Links
            </h3>
            <ul className="mt-4 space-y-2.5">
              {QUICK_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Waste categories */}
          <nav aria-labelledby="footer-waste-categories" className="min-w-0">
            <h3 id="footer-waste-categories" className={headingClass}>
              Waste Categories
            </h3>
            <ul className="mt-4 space-y-2.5">
              {CATEGORY_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact */}
          <div className="min-w-0">
            <h3 id="footer-contact" className={headingClass}>
              Contact Us
            </h3>
            <address className="mt-4 space-y-3 text-sm not-italic">
              <p>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="flex items-center gap-2.5 text-emerald-100/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-950 rounded-sm"
                >
                  <Mail className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span className="break-all">{CONTACT_EMAIL}</span>
                </a>
              </p>
              <p>
                <a
                  href={CONTACT_PHONE_HREF}
                  className="flex items-center gap-2.5 text-emerald-100/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-950 rounded-sm"
                >
                  <Phone className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span>{CONTACT_PHONE_DISPLAY}</span>
                </a>
              </p>
            </address>
            <p className="mt-4 text-sm leading-relaxed text-emerald-100/70">
              Questions about a pickup? Request one in your dashboard and our team will
              confirm your slot.
            </p>
            <Link
              href="/dashboard/request-pickup"
              className="mt-4 inline-flex items-center justify-center rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-950"
            >
              Request a Pickup
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom bar: legal links + copyright */}
      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-3 px-4 py-5 text-center sm:px-6 md:flex-row md:justify-between md:text-left lg:px-8">
          <p className="text-sm text-emerald-100/60">
            © {year} Smart Waste Collection &amp; Recycling Platform. All rights reserved.
          </p>
          <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            <Link href="/privacy-policy" className={linkClass}>
              Privacy Policy
            </Link>
            <Link href="/terms-and-conditions" className={linkClass}>
              Terms &amp; Conditions
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
