import Button from "@/components/ui/Button";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import SiteIcon from "@/components/ui/SiteIcon";
import { applyCta, howItWorks } from "@/lib/site";

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="section-padding relative isolate overflow-hidden bg-surface"
    >
      {/* Background decoration */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -right-24 top-20 size-80 rounded-full bg-gold-300/20 blur-3xl" />
        <div className="absolute -left-24 bottom-10 size-80 rounded-full bg-royal-200/40 blur-3xl" />
      </div>

      <div className="container-page">
        <SectionHeading
          eyebrow={howItWorks.eyebrow}
          title={howItWorks.title}
          highlight={howItWorks.highlight}
          description={howItWorks.description}
        />

        {/* Mobile: connected vertical timeline; Tablet/Desktop: grid */}
        <ol className="relative mt-10 space-y-4 sm:mt-14 sm:grid sm:grid-cols-2 sm:gap-5 sm:space-y-0 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4">
          {/* Vertical connecting line on mobile only */}
          <span
            aria-hidden="true"
            className="absolute bottom-6 left-5 top-6 w-0.5 bg-linear-to-b from-royal-300 via-gold-400 to-royal-300 sm:hidden"
          />

          {howItWorks.steps.map((step, index) => (
            <li
              key={step.stepNumber}
              className={
                index === 6 ? "sm:col-span-2 lg:col-span-1" : undefined
              }
            >
              <Reveal delay={index * 0.05} className="relative h-full pl-13 sm:pl-0">
                {/* Mobile timeline step marker */}
                <span className="absolute left-0 top-4 z-10 inline-flex size-10 items-center justify-center rounded-full bg-gold-400 font-display text-sm font-bold text-navy-900 ring-4 ring-surface sm:hidden">
                  {step.stepNumber}
                </span>

                <article className="group relative flex h-full flex-col rounded-card border border-line bg-white p-4 shadow-card transition-all duration-300 hover:-translate-y-1.5 hover:border-royal-300 hover:shadow-card-hover sm:p-6">
                  <div className="hidden items-center justify-between sm:flex">
                    <span className="grid size-12 place-items-center rounded-2xl bg-royal-50 text-royal-600 ring-1 ring-royal-100 transition-all duration-300 group-hover:bg-navy-900 group-hover:text-gold-400 group-hover:ring-navy-900">
                      <SiteIcon
                        name={step.icon}
                        className="size-6"
                        strokeWidth={1.8}
                      />
                    </span>

                    <span className="inline-flex size-8 items-center justify-center rounded-full bg-gold-400 font-display text-sm font-bold text-navy-900">
                      {step.stepNumber}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 sm:block">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-royal-50 text-royal-600 sm:hidden">
                      <SiteIcon
                        name={step.icon}
                        className="size-4"
                        strokeWidth={1.8}
                      />
                    </span>
                    <h3 className="text-base font-bold text-navy-900 sm:mt-5 sm:text-lg">
                      {step.title}
                    </h3>
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-muted sm:mt-2.5 sm:text-[0.95rem]">
                    {step.description}
                  </p>
                </article>
              </Reveal>
            </li>
          ))}
        </ol>

        <Reveal className="mt-10 flex justify-center sm:mt-12">
          <Button
            href={applyCta.href}
            size="lg"
            withArrow
            className="w-full sm:w-auto"
          >
            {applyCta.label}
          </Button>
        </Reveal>
      </div>
    </section>
  );
}
