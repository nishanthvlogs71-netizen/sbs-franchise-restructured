import { Check } from "lucide-react";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import SiteIcon from "@/components/ui/SiteIcon";
import { supportPillars } from "@/lib/site";

export default function SupportSection() {
  return (
    <section id="support" className="section-padding bg-white">
      <div className="container-page">
        <SectionHeading
          eyebrow={supportPillars.eyebrow}
          title={supportPillars.title}
          highlight={supportPillars.highlight}
          description={supportPillars.description}
        />

        <div className="mt-10 grid gap-4 sm:mt-14 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
          {supportPillars.categories.map((category, index) => (
            <Reveal key={category.title} delay={index * 0.06} className="h-full">
              <article className="group flex h-full flex-col rounded-card border border-line bg-surface p-5 shadow-card transition-all duration-300 hover:-translate-y-1.5 hover:border-royal-300 hover:bg-white hover:shadow-card-hover sm:p-6">
                <div className="flex items-center gap-3.5 sm:block">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-royal-600 text-white shadow-sm transition-all duration-300 group-hover:bg-navy-900 group-hover:text-gold-400 sm:size-12 sm:rounded-2xl">
                    <SiteIcon
                      name={category.icon}
                      className="size-5 sm:size-6"
                      strokeWidth={1.8}
                    />
                  </span>

                  <h3 className="text-lg font-bold text-navy-900 sm:mt-5 sm:text-xl">
                    {category.title}
                  </h3>
                </div>

                <ul className="mt-4 space-y-2 border-t border-line pt-4 sm:mt-5 sm:space-y-2.5">
                  {category.items.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-sm leading-snug text-muted sm:text-[0.94rem]"
                    >
                      <Check className="mt-0.5 size-4 shrink-0 text-royal-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
