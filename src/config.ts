/* ============================================================
   CONFIG — edit these to make the app yours
   ============================================================ */

/** Friend names are populated only by approved registrations or added recipients. */
export const YAPPERS: string[] = [
  "VICKY",
  "YASHASWINI",
  "ATHREYA",
  "CHANDRIKA PRIYA",
  "VISHNU THEEGA",
  "NANEY",
  "UNIVERSAL AKKA(SANTHOSHI)",
  "RUSHI",
  "LEELA",
  "CHILDCHAPATI",
];

/** "SAI ABHIJEET" -> "Sai Abhijeet" for letters/envelopes. */
export function titleCase(name: string): string {
  return name
    .toLowerCase()
    .split(" ")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

/** Minimum number of letters a Yapper must send before opening their post box. */
export const MIN_REQUIRED = 3;

/** Special recipient whose approved letters are visible to every Yapper. */
export const SHARED_RECIPIENT = "YAPPERS";

/** Separate shared recipient that is available to every sender. */
export const BRUNDAM_RECIPIENT = "BRUNDAM";

/** People who can view approved letters sent to Brundam. */
export const BRUNDAM_MEMBERS: string[] = [
  "VICKY",
  "YASHASWINI",
  "ATHREYA",
  "CHANDRIKA PRIYA",
  "VISHNU THEEGA",
  "NANEY",
  "UNIVERSAL AKKA(SANTHOSHI)",
  "RUSHI",
  "LEELA",
  "CHILDCHAPATI",
];

export function isBrundamMember(name: string): boolean {
  return BRUNDAM_MEMBERS.includes(name.trim().toUpperCase());
}

export function isGroupRecipient(name: string): boolean {
  return name === SHARED_RECIPIENT || name === BRUNDAM_RECIPIENT;
}

/** Letter limit: 5,000 words (with a 35,000 character safety cap). */
export const MAX_WORDS = 5000;
export const MAX_CHARS = 35000;

/** Admin moderation code — opens /admin to approve/reject pending notes. */
export const ADMIN_CODE = "admin777";

/**
 * Admin backup hook. Paste a webhook URL (Formspree / EmailJS /
 * Google Apps Script / your endpoint) and approved notes are
 * POSTed there as JSON for your email/Sheet or Google Drive backup.
 */
export const WEBHOOK_URL =
  "https://script.google.com/macros/s/AKfycbz2XS3Jx1TuMZMAO-WxithRhxtGI_BCW6cer8o4s6apSM7fvs6EKnr4PEwZwSBOA50p/exec";

export async function onNoteSubmitted(note: Note): Promise<void> {
  if (!WEBHOOK_URL) return;
  try {
    await fetch(WEBHOOK_URL, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify(note),
    });
  } catch (e) {
    console.warn("Backup webhook failed (note still saved locally):", e);
  }
}

/* ---------- types ---------- */

export interface Note {
  id: string;
  recipientName: string;
  senderName?: string | null;
  message: string;
  createdAt: string;
  stamp: number;
  wax: number;
  status?: "pending" | "approved" | "rejected";
}

export interface UserState {
  sentCount: number;
  sentToList: string[];
  readIds: string[];
  password?: string | null;
}

/** Envelope stamp designs (icon chosen by index in the UI). */
export const STAMPS = [
  { label: "TURKEY POST" },
  { label: "PIE MAIL" },
  { label: "COFFEE POST" },
  { label: "AUTUMN AIR" },
  { label: "YAPPER BADGE" },
  { label: "HARVEST POST" },
];