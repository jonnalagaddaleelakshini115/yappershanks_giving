/* ============================================================
   CONFIG — edit these to make the app yours
   ============================================================ */

/** Your friend group. Names are matched exactly (case-insensitive). */
export const YAPPERS = [
  "VARUN",
  "MADHAN",
  "DEEPIKA",
  "SAI ABHIJEET",
  "LOUKYA",
  "PRASANTH",
  "BHUVANA",
  "LEELA",
  "ABHINAY",
  "NAGASAI",
  "VISHNU",
];

/** "SAI ABHIJEET" -> "Sai Abhijeet" for letters/envelopes. */
export function titleCase(name: string): string {
  return name
    .toLowerCase()
    .split(" ")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

/** The Yapper Tax: notes you must SEND before your inbox unlocks. */
export const MIN_REQUIRED = 3;
export const MAX_CHARS = 280;

/**
 * Secret-code gate. ONE shared code for the whole group —
 * nobody gets in under a name without it.
 * Optional: give specific people their OWN personal code too —
 * either their personal code OR the group code is accepted for them.
 */
export const GROUP_SECRET_CODE = "yap777";
export const ACCESS_CODES: Record<string, string> = {
  // ABHIJEET: "personal-code-1",
  // RAHUL: "personal-code-2",
};

/** Admin moderation code — opens /admin to approve/reject pending notes. Change me! */
export const ADMIN_CODE = "admin777";

export function acceptedCodesFor(user: string | null): string[] {
  if (!user) return [];
  const list = [GROUP_SECRET_CODE];
  if (ACCESS_CODES[user]) list.push(ACCESS_CODES[user]);
  return list.map((c) => String(c).trim().toLowerCase()).filter(Boolean);
}

/**
 * Admin backup hook. Paste a webhook URL (Formspree / EmailJS /
 * Google Apps Script / your endpoint) and every note is ALSO
 * POSTed there as JSON for your email/Sheet backup.
 * The payload deliberately contains NO sender — anonymous stays anonymous.
 */
export const WEBHOOK_URL = "";

export async function onNoteSubmitted(note: Note): Promise<void> {
  if (!WEBHOOK_URL) return;
  try {
    await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(note),
    });
  } catch (e) {
    console.warn("Backup webhook failed (note still saved locally):", e);
  }
}

/* ---------- types ---------- */

/**
 * A submitted note. NOTE: no sender field — by design, forever.
 * `status` gates visibility: new notes are "pending" and only
 * become readable in the inbox once an admin approves them.
 * Legacy notes without a status are treated as approved.
 */
export interface Note {
  id: string;
  recipientName: string;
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
