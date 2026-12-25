import type { Note, UserState } from "@/config";
import { supabase } from "@/supabaseClient";

export const NOTES_KEY = "chaotic_yappers_notes_v2";
export const STATE_KEY = "chaotic_yappers_userState_v2";
export const USER_KEY = "chaotic_yappers_currentUser_v1";

export function normalizeName(name: string): string {
  const normalized = name.trim().replace(/\s+/g, " ").toUpperCase();
  const aliases: Record<string, string> = {
    "CHAOTIC CUTIE": "CHANDRIKA PRIYA",
    "CHANDRIKA PRIYA [CHAOTIC CUTIE]": "CHANDRIKA PRIYA",
    "SANTHOSHI": "UNIVERSAL AKKA(SANTHOSHI)",
    "SANTHOSHINI": "UNIVERSAL AKKA(SANTHOSHI)",
    "UNIVERSAL AKKA(SANTOSHI)": "UNIVERSAL AKKA(SANTHOSHI)",
    "CHILDCHAPTHII": "CHILDCHAPATI",
    "YASHASWINI [CO-ADMIN]": "YASHASWINI",
    "UNIVERSAL AKKA(SANTHOSHI)": "UNIVERSAL AKKA(SANTHOSHI)",
  };
  if (aliases[normalized]) return aliases[normalized];
  if (
    normalized === "VISHNU" ||
    normalized === "VISHNU [TEGA]" ||
    normalized === "VISHNU [THEGA]" ||
    normalized === "VISHNU THEEGA" ||
    normalized === "VISHNU THEGA" ||
    normalized === "VISHNU [MERUPU THEEGA]" ||
    normalized === "VISHNU [MERUPU THEGA]"
  ) {
    return "VISHNU THEEGA";
  }
  return normalized;
}

export function mergeUserStates(
  states: Record<string, UserState>,
): Record<string, UserState> {
  const merged: Record<string, UserState> = {};
  for (const [rawName, state] of Object.entries(states)) {
    const name = normalizeName(rawName);
    const previous = merged[name] ?? emptyUserState();
    merged[name] = {
      ...previous,
      ...state,
      sentCount:
        name === "VISHNU THEEGA"
          ? Math.max(3, previous.sentCount, state.sentCount)
          : previous.sentCount + state.sentCount,
      sentToList: Array.from(
        new Set([...(previous.sentToList ?? []), ...(state.sentToList ?? [])]),
      ),
      readIds: Array.from(
        new Set([...(previous.readIds ?? []), ...(state.readIds ?? [])]),
      ),
      password: previous.password ?? state.password,
    };
  }
  return merged;
}

export const emptyUserState = (): UserState => ({
  sentCount: 0,
  sentToList: [],
  readIds: [],
  password: null,
});

export function loadCurrentUser(): string | null {
  try {
    const name = localStorage.getItem(USER_KEY);
    return name ? normalizeName(name) : null;
  } catch {
    return null;
  }
}

export function loadNotes(): Note[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    const notes = JSON.parse(raw) as Note[];
    return notes.map((note) => ({
      ...note,
      recipientName: normalizeName(note.recipientName),
    }));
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
    if (!raw) return {};
    const stored = JSON.parse(raw) as Record<string, UserState>;
    return mergeUserStates(stored);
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

export async function fetchNotesFromCloud(): Promise<Note[] | null> {
  const { data, error } = await supabase
    .from("notes")
    .select("id, recipient_name, sender_name, message, created_at, stamp, wax, status")
    .order("created_at", { ascending: false });

  if (error || !data) {
    if (error) console.warn("fetchNotesFromCloud failed:", error.message);
    return null;
  }

  return data.map((row) => ({
    id: row.id,
    recipientName: normalizeName(row.recipient_name),
    senderName: row.sender_name ?? null,
    message: row.message,
    createdAt: row.created_at,
    stamp: row.stamp ?? 0,
    wax: row.wax ?? 0,
    status: (row.status ?? "approved") as Note["status"],
  }));
}

export async function upsertNoteToCloud(note: Note): Promise<void> {
  const senderName = note.senderName ?? loadCurrentUser() ?? null;

  const { error } = await supabase.from("notes").upsert({
    id: note.id,
    recipient_name: normalizeName(note.recipientName),
    sender_name: senderName,
    message: note.message,
    created_at: note.createdAt,
    stamp: note.stamp ?? 0,
    wax: note.wax ?? 0,
    status: note.status ?? "pending",
  });
  if (error) console.warn("upsertNoteToCloud failed:", error.message);
}

export async function fetchUserStatesFromCloud(): Promise<Record<string, UserState> | null> {
  const { data, error } = await supabase
    .from("user_states")
    .select("user_name, sent_count, sent_to_list, read_ids, password");

  if (error || !data) {
    if (error) console.warn("fetchUserStatesFromCloud failed:", error.message);
    return null;
  }

  const map: Record<string, UserState> = {};
  for (const row of data) {
    map[normalizeName(row.user_name)] = {
      sentCount: row.sent_count ?? 0,
      sentToList: Array.isArray(row.sent_to_list) ? row.sent_to_list : [],
      readIds: Array.isArray(row.read_ids) ? row.read_ids : [],
      password: row.password ?? null,
    };
  }
  return mergeUserStates(map);
}

export async function upsertUserStateToCloud(userName: string, state: UserState): Promise<void> {
  const { error } = await supabase.from("user_states").upsert({
    user_name: normalizeName(userName),
    sent_count: state.sentCount,
    sent_to_list: state.sentToList,
    read_ids: state.readIds,
    password: state.password ?? null,
  });
  if (error) console.warn("upsertUserStateToCloud failed:", error.message);
}

export async function deleteUserStateFromCloud(userName: string): Promise<void> {
  const { error } = await supabase
    .from("user_states")
    .delete()
    .eq("user_name", userName);
  if (error) console.warn("deleteUserStateFromCloud failed:", error.message);
}

export async function clearAllAppDataFromCloud(): Promise<boolean> {
  const [notesResult, statesResult] = await Promise.all([
    supabase.from("notes").delete().neq("id", ""),
    supabase.from("user_states").delete().neq("user_name", ""),
  ]);

  if (notesResult.error || statesResult.error) {
    console.warn(
      "clearAllAppDataFromCloud failed:",
      notesResult.error?.message,
      statesResult.error?.message,
    );
    return false;
  }
  return true;
}

export async function mergeDuplicateAccountsInCloud(): Promise<boolean> {
  const [statesResult, notesResult] = await Promise.all([
    supabase
      .from("user_states")
      .select("user_name, sent_count, sent_to_list, read_ids, password"),
    supabase
      .from("notes")
      .select("id, recipient_name, sender_name, message, created_at, stamp, wax, status"),
  ]);

  if (statesResult.error || notesResult.error) {
    console.warn(
      "mergeDuplicateAccountsInCloud failed:",
      statesResult.error?.message,
      notesResult.error?.message,
    );
    return false;
  }

  const mergedStates: Record<string, UserState> = {};
  for (const row of statesResult.data ?? []) {
    const name = normalizeName(row.user_name);
    const state: UserState = {
      sentCount: row.sent_count ?? 0,
      sentToList: Array.isArray(row.sent_to_list) ? row.sent_to_list : [],
      readIds: Array.isArray(row.read_ids) ? row.read_ids : [],
      password: row.password ?? null,
    };
    const previous = mergedStates[name] ?? emptyUserState();
    const previousPassword = previous.password;
    const nextPassword =
      previousPassword &&
      previousPassword !== "__removed__" &&
      !previousPassword.startsWith("pending:")
        ? previousPassword
        : state.password &&
            state.password !== "__removed__" &&
            !state.password.startsWith("pending:")
          ? state.password
          : previousPassword ?? state.password;

    mergedStates[name] = {
      sentCount: previous.sentCount + state.sentCount,
      sentToList: Array.from(new Set([...previous.sentToList, ...state.sentToList].map(normalizeName))),
      readIds: Array.from(new Set([...previous.readIds, ...state.readIds])), 
      password: nextPassword,
    };
  }

  for (const [name, state] of Object.entries(mergedStates)) {
    await upsertUserStateToCloud(name, state);
  }

  for (const row of statesResult.data ?? []) {
    const rawName = row.user_name;
    const canonicalName = normalizeName(rawName);
    if (rawName !== canonicalName) {
      await deleteUserStateFromCloud(rawName);
    }
  }

  for (const row of notesResult.data ?? []) {
    const recipientName = normalizeName(row.recipient_name);
    if (recipientName !== row.recipient_name) {
      const { error } = await supabase.from("notes").upsert({
        id: row.id,
        recipient_name: recipientName,
        sender_name: row.sender_name ?? null,
        message: row.message,
        created_at: row.created_at,
        stamp: row.stamp ?? 0,
        wax: row.wax ?? 0,
        status: row.status ?? "pending",
      });
      if (error) console.warn("mergeDuplicateAccountsInCloud note update failed:", error.message);
    }
  }

  return true;
}