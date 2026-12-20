import { ArrowRight, Sparkles } from "lucide-react";
import Button from "@/components/ui/Button";
import Reveal from "@/components/ui/Reveal";
import OfficeIllustration from "@/components/illustrations/OfficeIllustration";
import { hero } from "@/lib/site";

export default function Hero() {
  return (
    <section
      id="home"
      className="relative isolate overflow-hidden bg-brand-gradient py-12 text-white sm:py-16 lg:py-24"
    >
      {/* Background decoration */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-0 bg-grid-pattern"
          style={{
            maskImage:
              "radial-gradient(ellipse at 50% 35%, black 25%, transparent 75%)",
            WebkitMaskImage:
              "radial-gradient(ellipse at 50% 35%, black 25%, transparent 75%)",
          }}
        />
        <div className="absolute -left-24 top-10 size-80 rounded-full bg-royal-500/30 blur-3xl sm:size-96" />
        <div className="absolute -right-24 bottom-0 size-80 rounded-full bg-gold-400/20 blur-3xl sm:size-96" />
      </div>

      <div className="container-page grid items-center gap-10 lg:grid-cols-12 lg:gap-10">
        {/* Left copy */}
        <div className="lg:col-span-7">
          <Reveal>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[0.68rem] font-semibold uppercase tracking-wider text-gold-300 backdrop-blur-md sm:px-4 sm:text-xs sm:tracking-widest">
                <Sparkles className="size-3.5 shrink-0 text-gold-400" />
                <span>{hero.brandBadge}</span>
              </span>
              <span className="inline-flex items-center rounded-full border border-gold-400/30 bg-gold-400/10 px-3 py-1 text-[0.68rem] font-semibold text-gold-300 sm:text-xs">
                {hero.tagline}
              </span>
            </div>

            <h1 className="mt-5 text-white sm:mt-6">
              {hero.title}{" "}
              <span className="text-gradient-gold">{hero.titleHighlight}</span>
            </h1>

            <div className="mt-5 space-y-3.5 text-[0.95rem] leading-relaxed text-royal-100/85 sm:mt-6 sm:space-y-4 sm:text-lg">
              {hero.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>

            <p className="mt-5 border-l-4 border-gold-400 pl-3.5 font-display text-[0.95rem] font-semibold tracking-wide text-gold-300 sm:mt-6 sm:pl-4 sm:text-lg">
              {hero.slogan}
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
              <Button
                href={hero.primaryCta.href}
                size="lg"
                withArrow
                className="w-full sm:w-auto"
              >
                {hero.primaryCta.label}
              </Button>
              <Button
                href={hero.secondaryCta.href}
                variant="outline"
                size="lg"
                className="w-full sm:w-auto"
              >
                {hero.secondaryCta.label}
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </Reveal>
        </div>

        {/* Right visual card */}
        <div className="lg:col-span-5">
          <Reveal delay={0.15} direction="left">
            <div className="glass relative rounded-card p-4 shadow-card-hover sm:p-6">
              <div className="overflow-hidden rounded-2xl">
                <OfficeIllustration />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3">
                {hero.highlights.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-white/10 bg-navy-950/60 p-3 sm:p-3.5"
                  >
                    <p className="text-[0.65rem] font-medium uppercase tracking-wider text-royal-200/75 sm:text-xs">
                      {item.label}
                    </p>
                    <p className="mt-1 font-display text-xs font-bold text-gold-300 sm:text-base">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
