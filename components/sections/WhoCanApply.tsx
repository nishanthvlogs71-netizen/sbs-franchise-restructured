import { Info } from "lucide-react";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import SiteIcon from "@/components/ui/SiteIcon";
import { whoCanApply } from "@/lib/site";

export default function WhoCanApply() {
  return (
    <section id="who-can-apply" className="section-padding bg-white">
      <div className="container-page">
        <SectionHeading
          eyebrow={whoCanApply.eyebrow}
          title={whoCanApply.title}
          highlight={whoCanApply.highlight}
          description={whoCanApply.description}
        />

        <ul className="mt-10 grid gap-3 sm:mt-14 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {whoCanApply.profiles.map((profile, index) => (
            <li key={profile.label}>
              <Reveal delay={index * 0.03} className="h-full">
                <div className="group flex h-full items-center gap-3.5 rounded-card border border-line bg-surface p-4 transition-all duration-300 hover:-translate-y-1 hover:border-royal-300 hover:bg-white hover:shadow-card sm:gap-4 sm:p-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-royal-600 shadow-sm ring-1 ring-royal-100 transition-colors duration-300 group-hover:bg-navy-900 group-hover:text-gold-400 group-hover:ring-navy-900 sm:size-12">
                    <SiteIcon
                      name={profile.icon}
                      className="size-5"
                      strokeWidth={1.9}
                    />
                  </span>
                  <span className="font-display text-[0.95rem] font-semibold text-navy-900 sm:text-lg">
                    {profile.label}
                  </span>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>

        <Reveal className="mt-8 sm:mt-10">
          <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-2xl border border-royal-100 bg-royal-50 p-4 sm:p-5">
            <Info className="mt-0.5 size-5 shrink-0 text-royal-600" />
            <p className="text-xs leading-relaxed text-navy-900/80 sm:text-sm">
              {whoCanApply.note}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
