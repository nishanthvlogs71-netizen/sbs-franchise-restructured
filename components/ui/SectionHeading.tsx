import { cn } from "@/lib/cn";
import Reveal from "@/components/ui/Reveal";

type SectionHeadingProps = {
  eyebrow?: string;
  title: string;
  highlight?: string;
  description?: string;
  align?: "center" | "left";
  theme?: "light" | "dark";
  className?: string;
};

export default function SectionHeading({
  eyebrow,
  title,
  highlight,
  description,
  align = "center",
  theme = "light",
  className,
}: SectionHeadingProps) {
  const dark = theme === "dark";

  return (
    <Reveal
      className={cn(
        "max-w-3xl",
        align === "center" && "mx-auto text-center",
        className
      )}
    >
      {eyebrow && (
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[0.7rem] font-semibold uppercase tracking-wider ring-1 sm:px-4 sm:text-xs sm:tracking-widest",
            dark
              ? "bg-white/10 text-gold-300 ring-white/15"
              : "bg-royal-50 text-royal-700 ring-royal-200"
          )}
        >
          <span className="size-1.5 shrink-0 rounded-full bg-gold-500" />
          {eyebrow}
        </span>
      )}

      <h2 className={cn("mt-3.5 sm:mt-4", dark && "text-white")}>
        {title}
        {highlight && (
          <>
            {" "}
            <span
              className={
                dark ? "text-gradient-gold" : "text-royal-600"
              }
            >
              {highlight}
            </span>
          </>
        )}
      </h2>

      {description && (
        <p
          className={cn(
            "mt-3.5 text-[0.95rem] leading-relaxed sm:mt-4 sm:text-lg",
            dark ? "text-royal-100/80" : "text-muted"
          )}
        >
          {description}
        </p>
      )}

      <div
        className={cn(
          "mt-5 flex sm:mt-6",
          align === "center" && "justify-center"
        )}
      >
        <span className="h-1 w-16 rounded-full bg-linear-to-r from-gold-400 to-royal-500" />
      </div>
    </Reveal>
  );
}
