import type { Note, UserState } from "@/config";

/**
 * Storage layer. Ships with localStorage (same keys as the static
 * build, so existing data carries over). To go multi-device, swap
 * these three functions for Firebase/Supabase calls — everything
 * else in the app stays the same. See README.
 */
export const NOTES_KEY = "chaotic_yappers_notes_v2";
export const STATE_KEY = "chaotic_yappers_userState_v2";
export const USER_KEY = "chaotic_yappers_currentUser_v1";

export const emptyUserState = (): UserState => ({
  sentCount: 0,
  sentToList: [],
  readIds: [],
});

export function loadNotes(): Note[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    return raw ? (JSON.parse(raw) as Note[]) : [];
  } catch {
    return [];
  }
}

export function saveNotes(notes: Note[]): void {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  } catch {
    /* storage full/blocked — notes still live in memory for this session */
  }
}

export function loadUserStates(): Record<string, UserState> {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, UserState>) : {};
  } catch {
    return {};
  }
}

export function saveUserStates(states: Record<string, UserState>): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(states));
  } catch {
    /* ignore */
  }
}

export function loadCurrentUser(): string | null {
  try {
    return localStorage.getItem(USER_KEY);
  } catch {
    return null;
  }
}
