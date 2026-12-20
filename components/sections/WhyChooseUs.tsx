import Button from "@/components/ui/Button";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import SiteIcon from "@/components/ui/SiteIcon";
import { applyCta, whySbsFranchise } from "@/lib/site";

export default function WhyChooseUs() {
  return (
    <section
      id="why-sbs"
      className="section-padding relative isolate overflow-hidden bg-surface"
    >
      {/* Background decoration */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-32 top-10 size-80 rounded-full bg-royal-200/50 blur-3xl sm:size-96" />
        <div className="absolute -right-24 bottom-0 size-80 rounded-full bg-gold-300/25 blur-3xl sm:size-96" />
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgb(35 88 214 / 0.12) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
            maskImage: "linear-gradient(to bottom, black, transparent 85%)",
            WebkitMaskImage: "linear-gradient(to bottom, black, transparent 85%)",
          }}
        />
      </div>

      <div className="container-page">
        <SectionHeading
          eyebrow={whySbsFranchise.eyebrow}
          title={whySbsFranchise.title}
          highlight={whySbsFranchise.highlight}
          description={whySbsFranchise.description}
        />

        <ul className="mt-10 grid gap-3.5 sm:mt-14 sm:grid-cols-2 sm:gap-5">
          {whySbsFranchise.points.map((point, index) => (
            <li key={point.text}>
              <Reveal delay={index * 0.04} className="h-full">
                <article className="group relative flex h-full items-center gap-3.5 overflow-hidden rounded-card border border-line bg-white p-4 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-royal-200 hover:shadow-card-hover sm:gap-4 sm:p-6">
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-1 origin-top scale-y-0 bg-linear-to-b from-gold-400 to-royal-600 transition-transform duration-300 group-hover:scale-y-100"
                  />

                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-royal-50 text-royal-600 ring-1 ring-royal-100 transition-all duration-300 group-hover:bg-navy-900 group-hover:text-gold-400 group-hover:ring-navy-900 sm:size-12 sm:rounded-2xl">
                    <SiteIcon
                      name={point.icon}
                      className="size-5 sm:size-6"
                      strokeWidth={1.8}
                    />
                  </span>

                  <p className="text-[0.92rem] font-medium leading-snug text-navy-900 sm:text-[0.98rem] sm:leading-relaxed">
                    {point.text}
                  </p>
                </article>
              </Reveal>
            </li>
          ))}
        </ul>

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
