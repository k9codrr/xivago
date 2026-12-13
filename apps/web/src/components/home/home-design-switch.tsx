"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useHomeDesign, writeHomeDesignCookie, type HomeDesign } from "@/lib/home-design";
import { BazaarHome, type StorefrontHomeProps } from "@/components/home/bazaar-home";
import { AisleHome } from "@/components/home/aisle-home";
import { DuskHome } from "@/components/home/dusk-home";
import type { Storefront } from "@/lib/home-storefront";

type Props = Omit<StorefrontHomeProps, "storefront"> & {
  initial: HomeDesign;
  classic: React.ReactNode;
  /** Null when the server rendered the classic design and skipped the extra queries. */
  storefront: Storefront | null;
};

/**
 * Renders the home design picked in Settings → Home design. `classic` is the
 * original home page, passed in already rendered by the server.
 */
export function HomeDesignSwitch({ initial, classic, storefront, ...rest }: Props) {
  const design = useHomeDesign(initial);
  const router = useRouter();
  const onHome = usePathname() === "/";
  // Dusk also needs the personal rows, which the server loads only for Dusk.
  const needsData = design !== "classic" && (!storefront || (design === "dusk" && !rest.personal));

  // Switched on this device after the server rendered classic: fetch the storefront data.
  // Runs again when the home tab comes back into view, since a refresh made from
  // another page can be overwritten by the router's cached copy of "/".
  React.useEffect(() => {
    if (!needsData) return;
    writeHomeDesignCookie(design); // the device value may predate the cookie
    router.refresh();
  }, [needsData, design, router, onHome]);

  // Each design starts at the top of the page.
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
  }, [design]);

  if (storefront && design === "bazaar") return <BazaarHome {...rest} storefront={storefront} />;
  if (storefront && design === "aisle") return <AisleHome {...rest} storefront={storefront} />;
  if (storefront && design === "dusk") return <DuskHome {...rest} storefront={storefront} />;
  return <>{classic}</>;
}
