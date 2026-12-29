import {
  ClipboardList,
  Recycle,
  Truck,
  UserCheck,
  Wallet,
  type LucideIcon,
} from "lucide-react";

interface Step {
  icon: LucideIcon;
  title: string;
  description: string;
}

const STEPS: Step[] = [
  {
    icon: ClipboardList,
    title: "Submit a Request",
    description:
      "Tell us what waste you have, where it is, and when you'd like it collected.",
  },
  {
    icon: UserCheck,
    title: "Admin Approval",
    description:
      "Our team reviews your request and assigns the nearest verified operator.",
  },
  {
    icon: Truck,
    title: "Operator Collects",
    description:
      "The operator arrives on schedule, collects your waste, and confirms pickup.",
  },
  {
    icon: Wallet,
    title: "Pay the Fee",
    description:
      "Pay the transparent collection fee securely online and get an instant receipt.",
  },
  {
    icon: Recycle,
    title: "Sorted & Recycled",
    description:
      "Waste is delivered to a recycling center, sorted, and given a new life.",
  },
];

export function HowItWorksSection() {
  return (
    <section
      className="bg-gradient-to-b from-emerald-50 to-background py-16 dark:from-emerald-950/40 dark:to-background sm:py-20 lg:py-24"
      aria-labelledby="how-it-works-heading"
    >
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-600/25 bg-emerald-600/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
            How It Works
          </span>
          <h2
            id="how-it-works-heading"
            className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl"
          >
            From pickup request to recycling, in 5 simple steps
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
            No sorting knowledge or heavy lifting needed — we handle the rest and
            keep you updated along the way.
          </p>
        </div>

        <ol className="relative mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
          {/* Connector line (desktop timeline) */}
          <span
            aria-hidden="true"
            className="absolute left-[11%] right-[11%] top-9 hidden border-t-2 border-dashed border-emerald-600/30 lg:block"
          />
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={step.title} className="relative flex flex-col items-center text-center">
                <span className="relative z-10 flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full border-2 border-emerald-600/20 bg-card text-emerald-700 shadow-md dark:text-emerald-300">
                  <Icon className="h-8 w-8" aria-hidden="true" />
                  <span className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold text-white shadow">
                    {index + 1}
                  </span>
                </span>
                <h3 className="mt-5 text-base font-semibold sm:text-lg">{step.title}</h3>
                <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export default HowItWorksSection;
