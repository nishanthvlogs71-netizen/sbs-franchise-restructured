import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import SiteIcon from "@/components/ui/SiteIcon";
import { businessOpportunities } from "@/lib/site";

export default function BusinessOpportunities() {
  return (
    <section id="opportunities" className="section-padding bg-white">
      <div className="container-page">
        <SectionHeading
          eyebrow={businessOpportunities.eyebrow}
          title={businessOpportunities.title}
          highlight={businessOpportunities.highlight}
          description={businessOpportunities.description}
        />

        <ol className="mt-10 grid grid-cols-2 gap-3 sm:mt-14 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {businessOpportunities.items.map((item, index) => (
            <li key={item.number}>
              <Reveal delay={index * 0.03} className="h-full">
                <article className="group relative flex h-full flex-col justify-between overflow-hidden rounded-card border border-line bg-white p-4 shadow-card transition-all duration-300 hover:-translate-y-1.5 hover:border-royal-300 hover:shadow-card-hover sm:p-6">
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-linear-to-r from-gold-400 to-royal-500 transition-transform duration-300 group-hover:scale-x-100"
                  />

                  <div className="flex items-start justify-between gap-2">
                    <span className="grid size-10 place-items-center rounded-xl bg-royal-50 text-royal-600 ring-1 ring-royal-100 transition-all duration-300 group-hover:bg-navy-900 group-hover:text-gold-400 group-hover:ring-navy-900 sm:size-12 sm:rounded-2xl">
                      <SiteIcon
                        name={item.icon}
                        className="size-5 sm:size-6"
                        strokeWidth={1.8}
                      />
                    </span>

                    <span className="font-display text-lg font-extrabold text-royal-200 transition-colors group-hover:text-gold-500 sm:text-2xl">
                      {String(item.number).padStart(2, "0")}
                    </span>
                  </div>

                  <h3 className="mt-3.5 text-sm font-semibold leading-snug text-navy-900 sm:mt-5 sm:text-lg">
                    {item.title}
                  </h3>
                </article>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
