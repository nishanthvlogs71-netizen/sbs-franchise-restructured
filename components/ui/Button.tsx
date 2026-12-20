import type { ReactNode, MouseEventHandler } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "outline" | "outlineDark" | "ghost";
type Size = "sm" | "md" | "lg";

type Props = {
  children: ReactNode;
  href?: string;
  variant?: Variant;
  size?: Size;
  withArrow?: boolean;
  fullWidth?: boolean;
  className?: string;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  loading?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement | HTMLAnchorElement>;
};

export default function Button({
  children,
  href,
  variant = "primary",
  size = "md",
  withArrow = false,
  fullWidth = false,
  className,
  type = "button",
  disabled = false,
  loading = false,
  onClick,
}: Props) {
  const styles = {
    primary:
      "bg-gold-400 text-navy-900 hover:bg-gold-300 shadow-[0_10px_25px_-8px_rgb(247_181_0/0.45)]",
    secondary: "bg-royal-600 text-white hover:bg-royal-700",
    outline: "border-2 border-white/60 text-white hover:border-white hover:bg-white/10",
    outlineDark:
      "border-2 border-navy-900 text-navy-900 hover:bg-navy-900 hover:text-white",
    ghost: "text-white hover:bg-white/10",
  };

  const sizes = {
    sm: "px-5 py-2 text-sm",
    md: "px-7 py-3 text-base",
    lg: "px-8 py-4 text-base sm:text-lg",
  };

  const classes = cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed",
    styles[variant],
    sizes[size],
    fullWidth && "w-full",
    className
  );

  const content = (
    <>
      {children}
      {loading ? (
        <LoaderCircle className="size-4 animate-spin" />
      ) : withArrow ? (
        <ArrowRight className="size-4" />
      ) : null}
    </>
  );

  if (href) {
    return (
      <a href={href} onClick={onClick} className={classes}>
        {content}
      </a>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={classes}
    >
      {content}
    </button>
  );
}
