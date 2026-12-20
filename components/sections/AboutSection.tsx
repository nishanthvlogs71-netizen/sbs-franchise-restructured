import { Compass, Eye, Target } from "lucide-react";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import { about } from "@/lib/site";

export default function AboutSection() {
  return (
    <section id="about" className="section-padding bg-white">
      <div className="container-page">
        <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left column */}
          <div className="lg:col-span-7">
            <SectionHeading
              align="left"
              eyebrow={about.eyebrow}
              title={about.title}
              highlight={about.highlight}
            />

            <Reveal delay={0.1}>
              <div className="mt-5 space-y-3.5 text-[0.95rem] leading-relaxed text-muted sm:mt-6 sm:space-y-4 sm:text-lg">
                {about.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap gap-2 sm:mt-8 sm:gap-2.5">
                {about.solutionTags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full border border-royal-200 bg-royal-50 px-3 py-1.5 text-xs font-semibold text-royal-700"
                  >
                    <Compass className="size-3.5 shrink-0 text-royal-600" />
                    {tag}
                  </span>
                ))}
              </div>
            </Reveal>
          </div>

          {/* Right column: Mission & Vision */}
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1 lg:gap-6">
            <Reveal delay={0.12} direction="left" className="h-full">
              <article className="relative flex h-full flex-col overflow-hidden rounded-card bg-brand-gradient p-6 text-white shadow-card-hover sm:p-8">
                <div
                  aria-hidden="true"
                  className="absolute -right-12 -top-12 size-40 rounded-full bg-gold-400/20 blur-2xl"
                />
                <div className="relative flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gold-400 text-navy-900 shadow-gold sm:size-12">
                    <Target className="size-5 sm:size-6" />
                  </span>
                  <h3 className="text-lg font-bold text-white sm:text-xl">
                    {about.mission.label}
                  </h3>
                </div>
                <p className="relative mt-4 text-[0.95rem] leading-relaxed text-royal-100/90 sm:text-base">
                  {about.mission.text}
                </p>
              </article>
            </Reveal>

            <Reveal delay={0.2} direction="left" className="h-full">
              <article className="relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-royal-600 text-white shadow-sm sm:size-12">
                    <Eye className="size-5 sm:size-6" />
                  </span>
                  <h3 className="text-lg font-bold text-navy-900 sm:text-xl">
                    {about.vision.label}
                  </h3>
                </div>
                <p className="mt-4 text-[0.95rem] leading-relaxed text-muted sm:text-base">
                  {about.vision.text}
                </p>
              </article>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
