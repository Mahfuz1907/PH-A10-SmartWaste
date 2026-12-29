import { Leaf, Lightbulb, Recycle, Sprout, type LucideIcon } from "lucide-react";

interface Tip {
  icon: LucideIcon;
  title: string;
  description: string;
}

interface FactStat {
  value: string;
  label: string;
  description: string;
}

// Educational tips for households.
const TIPS: Tip[] = [
  {
    icon: Recycle,
    title: "Rinse & sort before recycling",
    description:
      "Clean plastic, paper, metal and glass are far more likely to be recycled — a quick rinse goes a long way.",
  },
  {
    icon: Lightbulb,
    title: "Keep e-waste separate",
    description:
      "Phones, batteries and bulbs contain recoverable metals. Never bin them with household waste.",
  },
  {
    icon: Sprout,
    title: "Compost your organics",
    description:
      "Food scraps become nutrient-rich compost instead of methane-producing landfill waste.",
  },
  {
    icon: Leaf,
    title: "Refuse & reuse first",
    description:
      "Say no to single-use plastic and reuse what you can — prevention beats recycling every time.",
  },
];

// General recycling-awareness figures (approximate, for education).
const FACT_STATS: FactStat[] = [
  {
    value: "≈ 1.5 t",
    label: "CO₂e saved",
    description: "for every tonne of waste recycled instead of landfilled",
  },
  {
    value: "Up to 95%",
    label: "less energy",
    description: "to recycle aluminium than to produce it from raw materials",
  },
  {
    value: "450+ yrs",
    label: "to decompose",
    description: "for a single plastic bottle left in landfill",
  },
  {
    value: "3 Rs",
    label: "Reduce · Reuse · Recycle",
    description: "the simple habit behind every cleaner, greener street",
  },
];

export function RecyclingAwarenessSection() {
  return (
    <section className="py-16 sm:py-20 lg:py-24" aria-labelledby="recycling-awareness-heading">
      <div className="container">
        <div className="relative overflow-hidden rounded-[2rem] bg-emerald-950 px-6 py-10 text-emerald-50 shadow-xl sm:px-10 sm:py-12 lg:px-14">
          {/* Decorative watermark */}
          <Recycle
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 rotate-12 text-white/5"
          />

          <div className="relative grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
            {/* Copy + tips */}
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-200">
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                Recycling Awareness
              </span>
              <h2
                id="recycling-awareness-heading"
                className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-4xl"
              >
                Small sorting habits, big planet impact
              </h2>
              <p className="mt-4 max-w-xl leading-relaxed text-emerald-100/80">
                Most household waste can be recovered instead of buried. A few
                simple habits at home make every pickup we collect worth more.
              </p>

              <ul className="mt-8 space-y-5">
                {TIPS.map((tip) => {
                  const Icon = tip.icon;
                  return (
                    <li key={tip.title} className="flex gap-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-emerald-300">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block font-semibold text-white">{tip.title}</span>
                        <span className="mt-1 block text-sm leading-relaxed text-emerald-100/75">
                          {tip.description}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Awareness stat cards */}
            <div className="grid gap-4 sm:grid-cols-2">
              {FACT_STATS.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur transition-colors hover:bg-white/15"
                >
                  <p className="text-2xl font-extrabold tracking-tight text-emerald-300 sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">{stat.label}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-emerald-100/75">
                    {stat.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default RecyclingAwarenessSection;
