import { Anton, Inter } from "next/font/google";

/** Body face for the Dusk home: a clean grotesque, tighter than Geist. */
export const duskSans = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-dusk" });

/** Poster face for the Dusk promo banner: tall, condensed, heavy. */
export const duskPoster = Anton({ subsets: ["latin"], weight: "400", variable: "--font-dusk-poster" });
