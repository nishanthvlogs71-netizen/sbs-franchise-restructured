import Image from "next/image";
import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/cn";

type LogoProps = {
  tone?: "light" | "dark";
  className?: string;
};

export default function Logo({
  tone = "light",
  className,
}: LogoProps) {
  const isLight = tone === "light";

  const restOfName = siteConfig.name
    .replace(siteConfig.shortName, "")
    .trim();

  return (
    <span className={cn("inline-flex items-center gap-2.5 sm:gap-3", className)}>
      <span
        className={cn(
          "relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-0.5 shadow-md sm:size-11",
          isLight ? "ring-1 ring-white/25" : "ring-1 ring-line"
        )}
      >
        <Image
          src="/images/sbs-logo.png"
          alt="SBS Technologies logo"
          width={44}
          height={44}
          priority
           unoptimized
          className="h-full w-full object-contain"
        />
      </span>

      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-lg font-bold tracking-tight sm:text-xl",
            isLight ? "text-white" : "text-navy-900"
          )}
        >
          {siteConfig.shortName}
        </span>

        <span
          className={cn(
            "mt-0.5 text-[0.58rem] font-semibold uppercase tracking-[0.22em] sm:mt-1 sm:text-[0.65rem] sm:tracking-[0.28em]",
            isLight ? "text-gold-400" : "text-gold-700"
          )}
        >
          {restOfName}
        </span>
      </span>
    </span>
  );
}
