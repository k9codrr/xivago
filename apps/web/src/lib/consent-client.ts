"use client";

import { useCallback, useState } from "react";

/**
 * Client side of the consent flow. The checkbox records every tick / untick
 * with its time. On the login screen the user isn't signed in yet, so the
 * events wait in sessionStorage and <ConsentGate> sends them to
 * /api/consent right after sign-in.
 */
export type CheckboxEvent = {
  action: "checked" | "unchecked" | "age_checked" | "age_unchecked";
  at: string;
};

const PENDING_KEY = "xivago.pendingConsent";

/** Both boxes (Terms + Privacy, and "I am 18 or older") end up ticked in this event list. */
export function isFullConsent(events: CheckboxEvent[] | null | undefined): boolean {
  if (!events?.length) return false;
  const last = (kinds: CheckboxEvent["action"][]) => [...events].reverse().find((e) => kinds.includes(e.action))?.action;
  return last(["checked", "unchecked"]) === "checked" && last(["age_checked", "age_unchecked"]) === "age_checked";
}

export function useConsentCheckbox() {
  const [termsChecked, setTermsChecked] = useState(false);
  const [ageChecked, setAgeChecked] = useState(false);
  const [events, setEvents] = useState<CheckboxEvent[]>([]);

  const log = useCallback((action: CheckboxEvent["action"]) => {
    setEvents((prev) => [...prev, { action, at: new Date().toISOString() }].slice(-50));
  }, []);

  const toggle = useCallback(
    (next: boolean) => {
      setTermsChecked(next);
      log(next ? "checked" : "unchecked");
    },
    [log],
  );

  const toggleAge = useCallback(
    (next: boolean) => {
      setAgeChecked(next);
      log(next ? "age_checked" : "age_unchecked");
    },
    [log],
  );

  /** `checked` is true only when BOTH boxes are ticked. */
  return { checked: termsChecked && ageChecked, termsChecked, ageChecked, events, toggle, toggleAge };
}

export type ConsentState = ReturnType<typeof useConsentCheckbox>;

export function savePendingConsent(events: CheckboxEvent[]) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(events));
  } catch {
    /* storage blocked: the in-app consent screen will ask instead */
  }
}

export function takePendingConsent(): CheckboxEvent[] | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_KEY);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * @deprecated Consent is now given with unticked checkboxes (DPDP Act s.6),
 * so nothing calls this any more. Kept for old imports.
 * Consent given by continuing (login / signup show a "By continuing, you agree…"
 * notice instead of checkboxes). Produces the same events a full tick of both
 * boxes would, stamped with the moment they continued, so the ConsentLog audit
 * trail (/api/consent, recordConsent) is written exactly as before.
 */
export function consentByContinuing(): CheckboxEvent[] {
  const at = new Date().toISOString();
  return [
    { action: "age_checked", at },
    { action: "checked", at },
  ];
}

/** Stores consent-by-continuing for <ConsentGate> to log right after sign-in. */
export function saveContinueConsent() {
  savePendingConsent(consentByContinuing());
}

const PENDING_MARKETING_KEY = "xivago.pendingMarketing";

/** The optional marketing box from the login screen, sent by <ConsentGate> after sign-in. */
export function savePendingMarketing(optIn: boolean) {
  try {
    if (optIn) sessionStorage.setItem(PENDING_MARKETING_KEY, "1");
    else sessionStorage.removeItem(PENDING_MARKETING_KEY);
  } catch {
    /* storage blocked: the user can switch it on in Settings */
  }
}

export function takePendingMarketing(): boolean {
  try {
    const v = sessionStorage.getItem(PENDING_MARKETING_KEY) === "1";
    sessionStorage.removeItem(PENDING_MARKETING_KEY);
    return v;
  } catch {
    return false;
  }
}
