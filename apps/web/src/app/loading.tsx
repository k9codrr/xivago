import { PageSkeleton } from "@/components/skeletons";

/** Shown instantly while any page's server data loads, instead of a blank screen. */
export default function Loading() {
  return <PageSkeleton />;
}
