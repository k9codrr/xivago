import { redirect } from "next/navigation";

/** Old address: the Terms now live in the policies hub. */
export default function TermsRedirect() {
  redirect("/legal/terms");
}
