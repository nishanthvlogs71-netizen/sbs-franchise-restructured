"use client";

import { CheckCircle2, Info, Sparkles } from "lucide-react";
import Button from "@/components/ui/Button";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import { investmentPlans, type FranchisePlan } from "@/lib/site";
import { cn } from "@/lib/cn";

function PlanCard({
  plan,
  index,
  onSelect,
}: {
  plan: FranchisePlan;
  index: number;
  onSelect: (label: string) => void;
}) {
  const isFeatured = Boolean(plan.featured);
  const planOptionLabel = `${plan.name} – ${plan.price}`;

  return (
    <Reveal delay={index * 0.05} className="h-full">
      <article
        id={`plan-${plan.id}`}
        className={cn(
          "relative flex h-full flex-col justify-between overflow-hidden rounded-card p-5 transition-all duration-300 hover:-translate-y-1.5 sm:p-7",
          isFeatured
            ? "border-2 border-gold-400 bg-brand-gradient text-white shadow-card-hover"
            : "border border-line bg-white text-ink shadow-card hover:border-royal-300 hover:shadow-card-hover"
        )}
      >
        <div>
          {plan.badge && (
            <span
              className={cn(
                "inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-[0.68rem] font-bold uppercase tracking-wider sm:px-3.5 sm:text-xs",
                isFeatured
                  ? "bg-gold-400 text-navy-900"
                  : "bg-royal-50 text-royal-700 ring-1 ring-royal-200"
              )}
            >
              {isFeatured && <Sparkles className="size-3.5" />}
              {plan.badge}
            </span>
          )}

          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 sm:mt-5 sm:block">
            <h3
              className={cn(
                "text-lg font-bold tracking-tight sm:text-xl",
                isFeatured ? "text-white" : "text-navy-900"
              )}
            >
              {plan.name}
            </h3>

            <div className="sm:mt-3">
              <span
                className={cn(
                  "font-display text-2xl font-extrabold sm:text-4xl",
                  isFeatured ? "text-gradient-gold" : "text-royal-600"
                )}
              >
                {plan.price}
              </span>
            </div>
          </div>
        </div>

        <ul
          className={cn(
            "mt-5 flex-1 space-y-2.5 border-t pt-5 sm:mt-6 sm:space-y-3 sm:pt-6",
            isFeatured ? "border-white/15" : "border-line"
          )}
        >
          {plan.benefits.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2.5">
              <CheckCircle2
                className={cn(
                  "mt-0.5 size-4 shrink-0 sm:size-5",
                  isFeatured ? "text-gold-400" : "text-royal-600"
                )}
              />
              <span
                className={cn(
                  "text-sm leading-snug sm:text-[0.95rem]",
                  isFeatured ? "text-royal-100/90" : "text-muted"
                )}
              >
                {benefit}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-6 sm:mt-8">
          <Button
            variant={isFeatured ? "primary" : "secondary"}
            fullWidth
            withArrow
            onClick={() => onSelect(planOptionLabel)}
          >
            Apply for {plan.name}
          </Button>
        </div>
      </article>
    </Reveal>
  );
}

export default function InvestmentPlans() {
  const handleSelectPlan = (planLabel: string) => {
    window.dispatchEvent(
      new CustomEvent("sbs:select-plan", { detail: planLabel })
    );
    const applyEl = document.getElementById("apply");
    if (applyEl) {
      applyEl.scrollIntoView({ behavior: "smooth" });
    }
  };

  const topPlans = investmentPlans.plans.slice(0, 3);
  const premiumPlans = investmentPlans.plans.slice(3);

  return (
    <section id="plans" className="section-padding bg-surface">
      <div className="container-page">
        <SectionHeading
          eyebrow={investmentPlans.eyebrow}
          title={investmentPlans.title}
          highlight={investmentPlans.highlight}
          description={investmentPlans.description}
        />

        {/* Quick-jump tier pills on mobile/tablet */}
        <div
          aria-label="Jump to franchise tier"
          className="mt-8 flex gap-2 overflow-x-auto pb-2 lg:hidden"
        >
          {investmentPlans.plans.map((plan) => (
            <a
              key={plan.id}
              href={`#plan-${plan.id}`}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition",
                plan.featured
                  ? "border-gold-400 bg-navy-900 text-gold-300"
                  : "border-line bg-white text-navy-900 hover:border-royal-300"
              )}
            >
              <span>{plan.name.replace(" PARTNER", "").replace(" FRANCHISE", "")}</span>
              <span className={plan.featured ? "text-white" : "text-royal-600"}>
                {plan.price}
              </span>
            </a>
          ))}
        </div>

        {/* Top 3 Plans */}
        <div className="mt-6 grid gap-5 sm:mt-10 md:grid-cols-2 lg:mt-14 lg:grid-cols-3 lg:gap-6">
          {topPlans.map((plan, index) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              index={index}
              onSelect={handleSelectPlan}
            />
          ))}
        </div>

        {/* Bottom 2 Plans centered symmetrically on desktop */}
        <div className="mx-auto mt-5 grid gap-5 md:grid-cols-2 lg:mt-6 lg:max-w-4xl lg:gap-6">
          {premiumPlans.map((plan, index) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              index={index + 3}
              onSelect={handleSelectPlan}
            />
          ))}
        </div>

        {/* Official Disclaimer */}
        <Reveal className="mt-8 sm:mt-10">
          <div className="mx-auto flex max-w-4xl items-start gap-3 rounded-2xl border border-royal-200 bg-white p-4 shadow-sm sm:p-5">
            <Info className="mt-0.5 size-5 shrink-0 text-royal-600" />
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              {investmentPlans.disclaimer}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
