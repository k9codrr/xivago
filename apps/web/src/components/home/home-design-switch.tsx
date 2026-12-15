"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useHomeDesign, writeHomeDesignCookie, type HomeDesign } from "@/lib/home-design";
import { BazaarHome, type StorefrontHomeProps } from "@/components/home/bazaar-home";
import { AisleHome } from "@/components/home/aisle-home";
import { DuskHome } from "@/components/home/dusk-home";

type Props = StorefrontHomeProps & {
  initial: HomeDesign;
};

/** Renders the home design picked in Settings → Home design (Dusk unless changed). */
export function HomeDesignSwitch({ initial, storefront, ...rest }: Props) {
  const design = useHomeDesign(initial);
  const router = useRouter();
  const onHome = usePathname() === "/";
  // Dusk also needs the personal rows, which the server loads only for Dusk.
  const needsData = design === "dusk" && !rest.personal;

  // Switched to Dusk on this device after the server rendered another design: fetch its personal rows.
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

  if (design === "bazaar") return <BazaarHome {...rest} storefront={storefront} />;
  if (design === "aisle") return <AisleHome {...rest} storefront={storefront} />;
  return <DuskHome {...rest} storefront={storefront} />;
}
