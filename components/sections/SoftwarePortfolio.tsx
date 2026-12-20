import Button from "@/components/ui/Button";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import SiteIcon from "@/components/ui/SiteIcon";
import { applyCta, softwarePortfolio } from "@/lib/site";

export default function SoftwarePortfolio() {
  return (
    <section
      id="portfolio"
      className="section-padding relative isolate overflow-hidden bg-brand-gradient"
    >
      {/* Background decoration */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-0 bg-grid-pattern"
          style={{
            maskImage:
              "radial-gradient(ellipse at center, black 20%, transparent 75%)",
            WebkitMaskImage:
              "radial-gradient(ellipse at center, black 20%, transparent 75%)",
          }}
        />
        <div className="absolute -left-24 top-0 size-80 rounded-full bg-royal-500/25 blur-3xl sm:size-96" />
        <div className="absolute -right-24 bottom-0 size-80 rounded-full bg-gold-400/15 blur-3xl sm:size-96" />
      </div>

      <div className="container-page">
        <SectionHeading
          theme="dark"
          eyebrow={softwarePortfolio.eyebrow}
          title={softwarePortfolio.title}
          highlight={softwarePortfolio.highlight}
          description={softwarePortfolio.description}
        />

        <ul className="mt-10 grid gap-3.5 sm:mt-14 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {softwarePortfolio.products.map((product, index) => (
            <li key={product.name}>
              <Reveal delay={index * 0.03} className="h-full">
                <article className="group relative flex h-full items-center gap-3.5 overflow-hidden rounded-card border border-white/10 bg-white/5 p-4 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-gold-400/50 hover:bg-white/10 hover:shadow-[0_20px_50px_-15px_rgb(247_181_0/0.3)] sm:items-start sm:gap-4 sm:p-6">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold-400 text-navy-900 shadow-gold transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105 sm:size-12 sm:rounded-2xl">
                    <SiteIcon
                      name={product.icon}
                      className="size-5 sm:size-6"
                      strokeWidth={1.9}
                    />
                  </span>

                  <div className="min-w-0">
                    <span className="inline-block text-[0.66rem] font-semibold uppercase tracking-widest text-gold-300 sm:text-[0.7rem]">
                      {product.category}
                    </span>
                    <h3 className="mt-0.5 text-base font-semibold text-white sm:mt-1 sm:text-lg">
                      {product.name}
                    </h3>
                  </div>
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
