"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import type { ConsentState } from "@/lib/consent-client";
import { CONSENT_PURPOSES } from "@/lib/consent-purposes";

/**
 * The two consent boxes every user must tick, unticked by default (DPDP Act
 * s.6: a clear affirmative action):
 *  1. "I confirm I am 18 years or older"
 *  2. "I agree to the Terms of Use and have read the Privacy Policy"
 * Every tick / untick is logged by useConsentCheckbox(). The links open in a
 * new tab so the form the user is filling in is not lost.
 */
export function ConsentCheckbox({
  consent,
  onChange,
  className,
  linkClassName,
}: {
  consent: ConsentState;
  /** Called after either box changes, with the new state of both. */
  onChange?: (state: { terms: boolean; age: boolean }) => void;
  className?: string;
  linkClassName?: string;
}) {
  const box = "mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-emerald-500";
  const row = "flex cursor-pointer items-start gap-2.5 text-left text-[13px] leading-snug";
  const link = cn("font-semibold underline underline-offset-2", linkClassName);

  return (
    <div className={cn("space-y-2.5", className)}>
      <label className={row}>
        <input
          type="checkbox"
          checked={consent.ageChecked}
          onChange={(e) => {
            consent.toggleAge(e.target.checked);
            onChange?.({ terms: consent.termsChecked, age: e.target.checked });
          }}
          className={box}
          aria-describedby="age-consent-text"
        />
        <span id="age-consent-text">
          I confirm that I am <b>18 years of age or older</b> and legally able to use xivago.
        </span>
      </label>

      <label className={row}>
        <input
          type="checkbox"
          checked={consent.termsChecked}
          onChange={(e) => {
            consent.toggle(e.target.checked);
            onChange?.({ terms: e.target.checked, age: consent.ageChecked });
          }}
          className={box}
          aria-describedby="consent-text"
        />
        <span id="consent-text">
          I agree to the{" "}
          <Link href="/legal/terms" target="_blank" className={link}>
            Terms of Use
          </Link>{" "}
          and{" "}
          <Link href="/legal/community-guidelines" target="_blank" className={link}>
            Community Guidelines
          </Link>
          , and I have read the{" "}
          <Link href="/legal/privacy" target="_blank" className={link}>
            Privacy Policy
          </Link>
          .
        </span>
      </label>
    </div>
  );
}

/** Optional, separate, unticked marketing consent (DPDP s.6, Privacy Policy s.6). */
export function MarketingCheckbox({
  checked,
  onChange,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  className?: string;
}) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-2.5 text-left text-[13px] leading-snug", className)}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-emerald-500"
      />
      <span>
        {CONSENT_PURPOSES.MARKETING.checkbox} <span className="opacity-70">(optional)</span>
      </span>
    </label>
  );
}

/** Short itemised notice shown with the sign-up checkboxes (DPDP Rules, Rule 3). */
export function SignupPrivacyNotice({ className, linkClassName }: { className?: string; linkClassName?: string }) {
  const link = cn("font-semibold underline underline-offset-2", linkClassName);
  return (
    <p className={cn("text-left text-[12px] leading-relaxed", className)}>
      We use your name, email or phone to create and secure your account, and what you post to run xivago. You can
      download or delete your data, withdraw consent, or complain to our{" "}
      <Link href="/legal/grievance" target="_blank" className={link}>
        Grievance Officer
      </Link>{" "}
      or the Data Protection Board of India at any time.
    </p>
  );
}

/**
 * @deprecated Consent must be given with unticked checkboxes now. Kept only so
 * any old import still compiles; it renders the same links as the checkboxes.
 */
export function ContinueConsentNotice({ className, linkClassName }: { className?: string; linkClassName?: string }) {
  const link = cn("font-semibold underline underline-offset-2", linkClassName);
  return (
    <p className={cn("text-center text-[12px] leading-relaxed", className)}>
      Read our{" "}
      <Link href="/legal/terms" target="_blank" className={link}>
        Terms of Use
      </Link>{" "}
      and{" "}
      <Link href="/legal/privacy" target="_blank" className={link}>
        Privacy Policy
      </Link>
      .
    </p>
  );
}
