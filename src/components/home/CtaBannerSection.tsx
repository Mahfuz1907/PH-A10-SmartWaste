import Link from "next/link";
import { ArrowRight, Recycle, Truck } from "lucide-react";

import { Button } from "@/components/ui/button";

export function CtaBannerSection() {
  return (
    <section className="pb-16 sm:pb-20 lg:pb-24" aria-labelledby="cta-heading">
      <div className="container">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 px-6 py-12 text-center text-white shadow-xl sm:px-10 sm:py-16">
          {/* Decorative circles + watermark */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -right-10 h-72 w-72 rounded-full bg-white/10"
          />
          <Recycle
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 top-6 hidden h-40 w-40 rotate-12 text-white/10 sm:block"
          />

          <div className="relative mx-auto max-w-2xl">
            <h2 id="cta-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
              Ready to make your waste work for the planet?
            </h2>
            <p className="mt-4 leading-relaxed text-emerald-50/90 sm:text-lg">
              Schedule a pickup today and join thousands of households and
              businesses keeping their streets clean — one sorted bag at a time.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                className="w-full bg-white text-emerald-800 shadow-md hover:bg-emerald-50 sm:w-auto"
              >
                <Link href="/login">
                  <Truck className="mr-2 h-5 w-5" aria-hidden="true" />
                  Schedule a Pickup
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="w-full border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white sm:w-auto"
              >
                <Link href="/register">
                  Create an Account
                  <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default CtaBannerSection;
