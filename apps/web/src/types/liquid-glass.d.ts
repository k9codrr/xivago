import type { DetailedHTMLProps, HTMLAttributes } from "react";

type LiquidGlassAttributes = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
  /** "page", "page-scroll" or an image URL. */
  backdrop?: string;
  dim?: string | number;
  sheen?: string | number;
  /** Blur radius, in CSS px, of the view through the glass (default 0: clear). */
  frost?: string | number;
  /** Extra canvas around the element for the shadow, in px (default 24). */
  bleed?: string | number;
  class?: string;
};

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- must match React's own type parameter
  interface HTMLAttributes<T> {
    /** Marks a slab of glass inside <liquid-glass>. */
    glass?: string;
  }
  namespace JSX {
    interface IntrinsicElements {
      "liquid-glass": LiquidGlassAttributes;
    }
  }
}
