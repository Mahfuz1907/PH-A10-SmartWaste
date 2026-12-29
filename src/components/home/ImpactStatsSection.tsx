"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Recycle, Truck, Users, type LucideIcon } from "lucide-react";

// Placeholder impact figures — replace with real platform aggregates (API)
// when analytics are wired up in the backend.
const STATS: { icon: LucideIcon; value: number; suffix: string; label: string }[] = [
  { icon: Truck, value: 12500, suffix: "+", label: "Pickups Completed" },
  { icon: Recycle, value: 480, suffix: " t", label: "Tons Recycled" },
  { icon: Users, value: 3200, suffix: "+", label: "Active Customers" },
  { icon: MapPin, value: 25, suffix: "+", label: "Service Areas" },
];

function AnimatedNumber({ value, start }: { value: number; start: boolean }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!start) return;

    let animationFrame: number;
    const duration = 1500;
    const startedAt = performance.now();

    const tick = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        animationFrame = requestAnimationFrame(tick);
      }
    };

    animationFrame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrame);
  }, [start, value]);

  return <>{display.toLocaleString()}</>;
}

export function ImpactStatsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const element = sectionRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="pb-16 sm:pb-20 lg:pb-24"
      aria-labelledby="impact-heading"
    >
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-600/25 bg-emerald-600/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
            Our Impact
          </span>
          <h2 id="impact-heading" className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
            Impact you can measure
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
            Every scheduled pickup keeps streets cleaner and puts materials back
            to work — here is the difference our community is making together.
          </p>
        </div>

        <dl className="mt-12 grid grid-cols-2 gap-5 lg:grid-cols-4 lg:gap-6">
          {STATS.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-2xl border bg-card p-6 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-emerald-600/30 hover:shadow-lg"
              >
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <dd className="mt-4 text-3xl font-extrabold tracking-tight text-emerald-700 dark:text-emerald-400 sm:text-4xl">
                  <AnimatedNumber value={stat.value} start={started} />
                  {stat.suffix}
                </dd>
                <dt className="mt-1.5 text-sm font-medium text-muted-foreground">
                  {stat.label}
                </dt>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}

export default ImpactStatsSection;
