import { redirect } from "next/navigation";

/** Old address: the Privacy Policy now lives in the policies hub. */
export default function PrivacyRedirect() {
  redirect("/legal/privacy");
}
