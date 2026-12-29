import {
  BadgeCheck,
  Leaf,
  ReceiptText,
  Route,
  ShieldCheck,
  Zap,
  type LucideIcon,
} from "lucide-react";

interface Benefit {
  icon: LucideIcon;
  title: string;
  description: string;
}

const BENEFITS: Benefit[] = [
  {
    icon: Zap,
    title: "Fast Pickup",
    description:
      "Book a collection in minutes and choose a time that suits you — our operators arrive on schedule, every time.",
  },
  {
    icon: BadgeCheck,
    title: "Verified Operators",
    description:
      "Every pickup is handled by trained, background-checked operators you can track from request to recycling.",
  },
  {
    icon: ReceiptText,
    title: "Transparent Pricing",
    description:
      "See your collection fee upfront based on waste type and weight. No hidden charges, surprises, or haggling.",
  },
  {
    icon: Leaf,
    title: "Eco-Friendly Recycling",
    description:
      "Collected waste is sorted at certified recycling centers so materials go back into use — not into landfill.",
  },
  {
    icon: Route,
    title: "Easy Tracking",
    description:
      "Follow your request live from submission to recycling, with instant updates at every step of the journey.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Payments",
    description:
      "Pay your collection fee safely online with instant digital receipts for every completed pickup.",
  },
];

export function WhyChooseUsSection() {
  return (
    <section className="py-16 sm:py-20 lg:py-24" aria-labelledby="why-choose-us-heading">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-600/25 bg-emerald-600/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
            Why Choose Us?
          </span>
          <h2
            id="why-choose-us-heading"
            className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl"
          >
            Waste collection you can count on
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
            A simple, transparent service for homes and businesses — from the moment
            you book to the moment your waste starts its next life.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {BENEFITS.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <div
                key={benefit.title}
                className="group rounded-2xl border bg-card p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-emerald-600/30 hover:shadow-lg"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white dark:text-emerald-300">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-semibold">{benefit.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {benefit.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default WhyChooseUsSection;
