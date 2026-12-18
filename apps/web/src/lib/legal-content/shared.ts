import { CONTACTS, GRIEVANCE_OFFICER, LEGAL_ENTITY, RESPONSE_TIMES } from "@/lib/legal";

/** "Xivago Private Limited (CIN …), registered office …": only the parts that are filled in. */
export function entityLine(): string {
  const parts = [`**${LEGAL_ENTITY.name}**`];
  if (LEGAL_ENTITY.cin) parts.push(`CIN ${LEGAL_ENTITY.cin}`);
  if (LEGAL_ENTITY.address) parts.push(`registered office at ${LEGAL_ENTITY.address}`);
  return parts.join(", ");
}

export function mail(email: string): string {
  return `[${email}](mailto:${email})`;
}

/** Grievance Officer details as a markdown list (only filled-in fields). */
export function officerList(): string {
  const o = GRIEVANCE_OFFICER;
  const rows = [
    o.name ? `- **Name:** ${o.name}` : null,
    `- **Designation:** ${o.designation}`,
    `- **Email:** ${mail(o.email)}`,
    o.phone ? `- **Phone:** [${o.phone}](tel:${o.phone.replace(/\s+/g, "")})` : null,
    LEGAL_ENTITY.address ? `- **Address:** ${LEGAL_ENTITY.name}, ${LEGAL_ENTITY.address}` : null,
    `- **Hours:** ${o.hours}. Complaints that arrive outside these hours are logged at once, and complaints about intimate images or a risk to someone's safety are checked every day, including weekends.`,
  ];
  return rows.filter(Boolean).join("\n");
}

export function contactsList(): string {
  return [
    `- **Support:** ${mail(CONTACTS.support)}`,
    `- **Grievance Officer:** ${mail(GRIEVANCE_OFFICER.email)}${GRIEVANCE_OFFICER.name ? ` (${GRIEVANCE_OFFICER.name})` : ""}`,
    `- **Privacy and data protection:** ${mail(CONTACTS.privacy)}`,
    LEGAL_ENTITY.address ? `- **Post:** ${LEGAL_ENTITY.name}, ${LEGAL_ENTITY.address}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

export function timelinesTable(): string {
  return `| Type of complaint | We act within |
| --- | --- |
| Content that shows a person's private areas, nudity or a sexual act, or impersonates someone in such images, including morphed or AI-made images | ${RESPONSE_TIMES.intimateImagery} |
| Other content that is unlawful under Rule 3(1)(b) of the IT Rules (see Terms of Use, section 16) | ${RESPONSE_TIMES.unlawfulContent} |
| Court orders and government directions | the time the order or the IT Rules set (3 hours where they apply) |
| All other complaints, including appeals against our moderation decisions | ${RESPONSE_TIMES.general} |
| Complaints about how we handle your personal data (DPDP Act) | ${RESPONSE_TIMES.dataProtection} |`;
}

export function courts(): string {
  return LEGAL_ENTITY.jurisdictionCity
    ? `the courts at ${LEGAL_ENTITY.jurisdictionCity}`
    : "the courts having jurisdiction over our registered office";
}
