import { redirect } from "next/navigation";

/** Friendly address for the Saved page. */
export default function SavedRedirect() {
  redirect("/bookmarks");
}
