"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Leaf,
  Recycle,
  Route,
  Truck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/auth-client";

const HIGHLIGHTS = [
  { icon: CalendarCheck, label: "Scheduled pickups" },
  { icon: Recycle, label: "Sorted recycling" },
  { icon: Route, label: "Tracked collections" },
];

export function HeroSection() {
  const { data: session } = useSession();

  // Logged-out users go to login first; logged-in users go straight to the
  // existing customer pickup-request page.
  const pickupHref = session?.user ? "/dashboard/request-pickup" : "/login";

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50 via-background to-background dark:from-emerald-950/40">
      {/* Decorative eco glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-teal-400/20 blur-3xl"
      />

      <div className="container relative grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-2 lg:gap-14 lg:py-24">
        {/* Copy */}
        <div className="min-w-0 text-center lg:text-left">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-600/25 bg-emerald-600/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
            <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
            Smart Waste Collection &amp; Recycling Platform
          </span>

          <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.4rem]">
            Smart Waste Collection &amp;{" "}
            <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
              Recycling
            </span>{" "}
            for a Greener City
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg lg:mx-0">
            Book doorstep waste pickups, sort recyclables the right way, and track
            every collection — making it easy for homes and businesses to keep
            streets clean and waste out of landfill.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
            <Button
              asChild
              size="lg"
              className="w-full bg-emerald-600 text-white shadow-md hover:bg-emerald-700 sm:w-auto"
            >
              <Link href={pickupHref}>
                <Truck className="mr-2 h-5 w-5" aria-hidden="true" />
                Request Waste Pickup
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="w-full border-emerald-600/30 hover:bg-emerald-600/10 sm:w-auto"
            >
              <Link href="/services">
                Explore Services
                <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-muted-foreground lg:justify-start">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.label} className="flex items-center gap-1.5">
                  <Icon
                    className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  {item.label}
                </li>
              );
            })}
          </ul>
        </div>

        {/* Banner image */}
        <div className="relative min-w-0">
          <div className="group relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-2xl ring-1 ring-black/5 sm:aspect-[16/10] lg:aspect-[4/3]">
            {/* Local SVG banner illustration (public/images/hero-recycling.svg) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-recycling.svg"
              alt="Recycling collection truck and color-separated recycling bins in a green city"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-emerald-950/25 via-transparent to-transparent"
            />
          </div>

          {/* Floating badges (sm and up, kept inside the image bounds) */}
          <div className="absolute right-4 top-4 hidden items-center gap-2 rounded-full bg-card/90 py-1.5 pl-2 pr-3.5 text-xs font-semibold shadow-lg backdrop-blur sm:flex">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300">
              <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            Eco-friendly collection
          </div>
          <div className="absolute bottom-4 left-4 hidden items-center gap-3 rounded-2xl bg-card/90 p-3 pr-4 shadow-lg backdrop-blur sm:flex">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Recycle className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-bold">Doorstep pickups</span>
              <span className="block text-xs text-muted-foreground">
                Scheduled &amp; tracked
              </span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HeroSection;
