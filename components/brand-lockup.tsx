import Image from "next/image";
import { cn } from "@/lib/utils";

const sizes = {
  sm: { badge: "h-8", wordmark: "h-3.5", gap: "gap-2" },
  md: { badge: "h-10", wordmark: "h-[18px]", gap: "gap-2.5" },
  lg: { badge: "h-14", wordmark: "h-7", gap: "gap-3" },
  auth: { badge: "h-16", wordmark: "h-8", gap: "gap-2" },
  form: { badge: "h-11", wordmark: "h-6", gap: "gap-1.5" },
  xl: { badge: "h-20", wordmark: "h-10", gap: "gap-4" },
  "2xl": { badge: "h-28", wordmark: "h-14", gap: "gap-5" },
  hero: {
    badge: "h-20 lg:h-28 xl:h-44",
    wordmark: "h-10 lg:h-14 xl:h-[68px]",
    gap: "gap-3 lg:gap-4 xl:gap-8",
  },
  display: {
    badge: "h-20 lg:h-24 xl:h-44 2xl:h-52",
    wordmark: "h-10 lg:h-12 xl:h-[72px] 2xl:h-20",
    gap: "gap-2 lg:gap-3 xl:gap-4 2xl:gap-6",
  },
} as const;

type BrandLockupProps = {
  tone?: "light" | "dark" | "adaptive";
  size?: keyof typeof sizes;
  orientation?: "horizontal" | "vertical";
  className?: string;
};

export function BrandLockup({
  tone = "light",
  size = "md",
  orientation = "horizontal",
  className,
}: BrandLockupProps) {
  const scale = sizes[size];

  return (
    <span
      className={cn(
        "inline-flex",
        orientation === "vertical" ? "flex-col" : "items-center",
        scale.gap,
        className,
      )}
    >
      <Image
        src="/brand-emblem.png"
        alt=""
        aria-hidden
        width={1020}
        height={1038}
        priority
        className={cn(scale.badge, "w-auto shrink-0 object-contain")}
      />

      {tone === "light" && (
        <Image
          src="/brand-wordmark-v2.png"
          alt=""
          aria-hidden
          width={1176}
          height={246}
          priority
          className={cn(scale.wordmark, "w-auto shrink-0 object-contain")}
        />
      )}

      {tone === "dark" && (
        <Image
          src="/brand-wordmark-reverse-v2.png"
          alt=""
          aria-hidden
          width={1175}
          height={247}
          priority
          className={cn(scale.wordmark, "w-auto shrink-0 object-contain")}
        />
      )}

      {tone === "adaptive" && (
        <>
          <Image
            src="/brand-wordmark-v2.png"
            alt=""
            aria-hidden
            width={1176}
            height={246}
            priority
            className={cn(
              scale.wordmark,
              "w-auto shrink-0 object-contain dark:hidden",
            )}
          />
          <Image
            src="/brand-wordmark-reverse-v2.png"
            alt=""
            aria-hidden
            width={1175}
            height={247}
            priority
            className={cn(
              scale.wordmark,
              "hidden w-auto shrink-0 object-contain dark:block",
            )}
          />
        </>
      )}
    </span>
  );
}
