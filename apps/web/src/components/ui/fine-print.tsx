import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Disclaimer } from "@/lib/disclaimers";

/**
 * A disclaimer that reads as part of the screen: a quiet footnote under the
 * section it explains (like an iOS grouped-list footer), not a coloured
 * alert box. Pass a `Disclaimer` from lib/disclaimers, or custom children.
 *
 *   <FinePrint d={DISCLAIMERS.ratings} />
 *   <FinePrint d={DISCLAIMERS.spin}><Link href="/legal/credits">Rules and odds</Link></FinePrint>
 */
export function FinePrint({
  d,
  strong,
  children,
  className,
  inset = true,
  onDark = false,
}: {
  d?: Disclaimer;
  /** Extra sentence shown with the lead's weight, e.g. the emergency numbers. */
  strong?: string;
  /** Rendered after the body: links such as "Refund Policy". */
  children?: ReactNode;
  className?: string;
  /** Match the horizontal padding of grouped cards (px-4). Off inside cards. */
  inset?: boolean;
  /** The surface is always dark (sheets, the post flow) whatever the theme. */
  onDark?: boolean;
}) {
  const em = onDark
    ? "font-medium text-neutral-300 light:text-neutral-700"
    : "font-medium text-neutral-700 dark:text-neutral-300";
  return (
    <p
      className={cn(
        "text-[12.5px] leading-[1.55] text-neutral-500 [&_a]:text-neutral-700 dark:[&_a]:text-neutral-300 [&_a]:underline [&_a]:decoration-neutral-400 dark:[&_a]:decoration-neutral-600 [&_a]:underline-offset-2",
        inset && "px-4",
        onDark && "[&_a]:text-neutral-300 [&_a]:decoration-neutral-600 light:[&_a]:text-neutral-700",
        className,
      )}
    >
      {d?.lead && <span className={em}>{d.lead} </span>}
      {d?.body}
      {strong && <span className={em}> {strong}</span>}
      {children && <> {children}</>}
    </p>
  );
}
