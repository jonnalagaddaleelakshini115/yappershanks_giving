import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Feather,
  Inbox,
  KeyRound,
  Lock,
  LockOpen,
  LogOut,
  Mail,
  MailOpen,
  PenLine,
  Search,
  ShieldCheck,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  ADMIN_CODE,
  YAPPER_ADMIN_NAME,
  YAPPER_ADMIN_PASSWORD,
  MAX_CHARS,
  MIN_WORDS,
  MAX_WORDS,
  MIN_REQUIRED,
  YAPPERS,
  onNoteSubmitted,
  titleCase,
  type Note,
  type UserState,
} from "@/config";
import {
  emptyUserState,
  fetchNotesFromCloud,
  fetchUserStatesFromCloud,
  loadCurrentUser,
  loadNotes,
  loadUserStates,
  deleteUserStateFromCloud,
  clearAllAppDataFromCloud,
  saveNotes,
  saveUserStates,
  upsertNoteToCloud,
  upsertUserStateToCloud,
  USER_KEY,
} from "@/store";
import { cn } from "@/lib/cn";
import { SoftSpotlightBackground } from "@/components/background-gradient/soft-spotlight-background";
import { SlideToConfirmButton } from "@/components/buttons/slide-to-confirm-button";
import Mailbox from "@/components/Mailbox";
import EnvelopeCard from "@/components/EnvelopeCard";
import LetterViewer from "@/components/LetterViewer";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const AVATAR_SOFT = "#F6E7E9";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

interface ConfettiPiece {
  left: number;
  size: number;
  color: string;
  duration: number;
  delay: number;
  round: boolean;
}
const CONFETTI_COLORS = ["#7A1E2B", "#FB923C", "#FACC15", "#F43F5E", "#F59E0B", "#FFF1CF"];

const PENDING_PASSWORD_PREFIX = "pending:";
const REMOVED_PASSWORD = "__removed__";

const isPendingAccount = (password?: string | null) =>
  Boolean(password?.startsWith(PENDING_PASSWORD_PREFIX));
const isRemovedAccount = (password?: string | null) => password === REMOVED_PASSWORD;

type Screen = "welcome" | "rules" | "main" | "adminGate" | "admin";
type MainView = "write" | "inbox";
type WritePane = "list" | "compose" | "sent";

export default function App() {
  /* ---------- identity & persisted state ---------- */
  const [user, setUser] = useState<string | null>(() => {
    const u = loadCurrentUser();
    return u && sessionStorage.getItem(`ct_access_${u}`) === "granted" ? u : null;
  });
  const [screen, setScreen] = useState<Screen>(() => {
    if (typeof window !== "undefined" && window.location.pathname === "/yapper") {
      return sessionStorage.getItem("ct_yapper") === "granted" ? "admin" : "adminGate";
    }
    if (typeof window !== "undefined" && window.location.pathname === "/admin") {
      return sessionStorage.getItem("ct_admin") === "granted" ? "admin" : "adminGate";
    }
    return user ? "main" : "welcome";
  });
  const [adminCode, setAdminCode] = useState("");
  const [adminError, setAdminError] = useState(false);
  const [yapperName, setYapperName] = useState("");
  const [yapperPassword, setYapperPassword] = useState("");
  const [yapperError, setYapperError] = useState(false);
  const [notes, setNotes] = useState<Note[]>(() => loadNotes());
  const [states, setStates] = useState<Record<string, UserState>>(() => loadUserStates());

  /* ---------- combine preset YAPPERS + anyone registered in Supabase ---------- */
  const allMembers = useMemo(() => {
    const set = new Set(
      YAPPERS
        .map((n) => n.trim().toUpperCase())
        .filter((name) => !isRemovedAccount(states[name]?.password)),
    );
    for (const key of Object.keys(states)) {
      const clean = key.trim().toUpperCase();
      if (clean && !isRemovedAccount(states[key]?.password)) set.add(clean);
    }
    return Array.from(set);
  }, [states]);

  /* ---------- welcome gate (Log In / Register Yapper) ---------- */
  const [nameInput, setNameInput] = useState(() => loadCurrentUser() ?? "");
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [codeError, setCodeError] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const typedName = nameInput.trim().toUpperCase();
  const isExistingMember = allMembers.includes(typedName);
  const selectedName =
    authTab === "register"
      ? typedName.length >= 2
        ? typedName
        : null
      : isExistingMember
        ? typedName
        : null;

  /* ---------- main app state ---------- */
  const [view, setView] = useState<MainView>("write");
  const [pane, setPane] = useState<WritePane>("list");
  const [recipientQuery, setRecipientQuery] = useState("");
  const [newRecipientName, setNewRecipientName] = useState("");
  const [composeRecipient, setComposeRecipient] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [senderNameInput, setSenderNameInput] = useState("");
  const [sentRecipient, setSentRecipient] = useState<string | null>(null);
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [pendingUnlock, setPendingUnlock] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [sealStage, setSealStage] = useState<number | null>(null);
  const [letterIdx, setLetterIdx] = useState<number | null>(null);
  const [editingMember, setEditingMember] = useState<string | null>(null);
  const [editingMemberName, setEditingMemberName] = useState("");
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);
  const [burst, setBurst] = useState(0);
  const [muted, setMuted] = useState(
    () => localStorage.getItem("ct_music_muted") === "true",
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const wordCount = useMemo(() => countWords(message), [message]);
  const myState: UserState = user ? (states[user] ?? emptyUserState()) : emptyUserState();
  const unlocked = myState.sentCount >= MIN_REQUIRED;
  const letters = useMemo(
    () =>
      user
        ? notes
            .filter(
              (n) =>
                n.recipientName === user &&
                (n.status ?? "approved") === "approved",
            )
            .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
        : [],
    [notes, user],
  );
  const unread = letters.filter((n) => !myState.readIds.includes(n.id)).length;

  /* ---------- persistence ---------- */
  useEffect(() => saveNotes(notes), [notes]);
  useEffect(() => saveUserStates(states), [states]);

  /* ---------- initial Supabase hydrate ---------- */
  useEffect(() => {
    let active = true;
    void (async () => {
      const [cloudNotes, cloudStates] = await Promise.all([
        fetchNotesFromCloud(),
        fetchUserStatesFromCloud(),
      ]);
      if (!active) return;
      if (cloudNotes) {
        setNotes(cloudNotes);
      }
      if (cloudStates) {
        setStates(cloudStates);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!burst) return;
    const t = setTimeout(() => setBurst(0), 3200);
    return () => clearTimeout(t);
  }, [burst]);

  useEffect(() => {
    const audio = new Audio("/mare-kalale.mp3");
    audio.loop = true;
    audio.volume = 0.35;
    audio.muted = muted;
    audioRef.current = audio;

    const startOnInteraction = () => {
      if (!audio.muted) {
        void audio.play().catch(() => undefined);
      }
    };

    window.addEventListener("pointerdown", startOnInteraction);
    window.addEventListener("keydown", startOnInteraction);
    startOnInteraction();

    return () => {
      window.removeEventListener("pointerdown", startOnInteraction);
      window.removeEventListener("keydown", startOnInteraction);
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("ct_music_muted", String(muted));
    if (audioRef.current) {
      audioRef.current.muted = muted;
      if (!muted) {
        void audioRef.current.play().catch(() => undefined);
      }
    }
  }, [muted]);

  const showToast = (msg: string) => setToast({ id: Date.now(), msg });
  const celebrate = (n = 1) => setBurst((b) => b + n);

  const confettiPieces: ConfettiPiece[] = useMemo(() => {
    if (!burst) return [];
    return Array.from({ length: 60 }, (_, i) => ({
      left: Math.random() * 100,
      size: 7 + Math.random() * 8,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      duration: 1.6 + Math.random() * 1.5,
      delay: Math.random() * 0.35,
      round: Math.random() > 0.6,
    }));
  }, [burst]);

  /* ---------- unlock celebration when entering the inbox ---------- */
  useEffect(() => {
    if (view === "inbox" && pendingUnlock && unlocked) {
      setUnlocking(true);
      celebrate(2);
      const t = setTimeout(() => {
        setUnlocking(false);
        setPendingUnlock(false);
      }, 1600);
      return () => clearTimeout(t);
    }
  }, [view, pendingUnlock, unlocked]);

  /* ---------- handlers ---------- */
  const handleNameChange = (v: string) => {
    setNameInput(v);
    const upper = v.trim().toUpperCase();
    setCodeError(false);
    if (allMembers.includes(upper) && states[upper]?.password) {
      setAuthTab("login");
    }
  };

  const enterAsUser = (memberName: string) => {
    setUser(memberName);
    setSenderNameInput(titleCase(memberName));
    localStorage.setItem(USER_KEY, memberName);
    sessionStorage.setItem(`ct_access_${memberName}`, "granted");
    setScreen("rules");
  };

  const handleAuthSubmit = () => {
    const cleanName = nameInput.trim().toUpperCase();
    if (cleanName.length < 2) {
      showToast("Enter your name (at least 2 characters).");
      return;
    }
    const cleanPass = code.trim();
    if (cleanPass.length < 4) {
      setCodeError(true);
      showToast("Password must be at least 4 characters.");
      return;
    }

    const existingPass = states[cleanName]?.password;

    if (authTab === "register") {
      if (existingPass && !isPendingAccount(existingPass) && existingPass !== REMOVED_PASSWORD) {
        setCodeError(true);
        showToast("That name already has a password — switch to Log In.");
        return;
      }
      const nextState: UserState = {
        ...(states[cleanName] ?? emptyUserState()),
        password: `${PENDING_PASSWORD_PREFIX}${cleanPass}`,
      };
      setStates((prev) => ({ ...prev, [cleanName]: nextState }));
      void upsertUserStateToCloud(cleanName, nextState);
      showToast("Registration sent — wait for admin approval.");
    } else {
      if (!allMembers.includes(cleanName)) {
        setCodeError(true);
        showToast("Name not found — tap 'Register Yapper' to join!");
        return;
      }
      if (isPendingAccount(existingPass)) {
        setCodeError(true);
        showToast("Your registration is waiting for admin approval.");
        return;
      }
      if (isRemovedAccount(existingPass)) {
        setCodeError(true);
        showToast("This name is no longer active.");
        return;
      }
      if (!existingPass) {
        setCodeError(true);
        showToast("No password set yet — tap 'Register Yapper' first!");
        return;
      }
      if (cleanPass !== existingPass) {
        setCodeError(true);
        showToast("Wrong password.");
        return;
      }
      enterAsUser(cleanName);
    }
  };

  const attemptAdmin = () => {
    if (adminCode.trim().toLowerCase() === ADMIN_CODE.toLowerCase()) {
      sessionStorage.setItem("ct_admin", "granted");
      setAdminError(false);
      setScreen("admin");
    } else {
      setAdminError(true);
      showToast("Wrong admin code.");
    }
  };

  const isYapperRoute =
    typeof window !== "undefined" && window.location.pathname === "/yapper";

  const attemptYapperLogin = () => {
    if (
      yapperName.trim().toLowerCase() === YAPPER_ADMIN_NAME.toLowerCase() &&
      yapperPassword === YAPPER_ADMIN_PASSWORD
    ) {
      sessionStorage.setItem("ct_yapper", "granted");
      setYapperError(false);
      setScreen("admin");
    } else {
      setYapperError(true);
      showToast("Wrong Yapper login.");
    }
  };

  const logoutAdmin = () => {
    sessionStorage.removeItem("ct_admin");
    sessionStorage.removeItem("ct_yapper");
    setAdminCode("");
    setAdminError(false);
    window.history.replaceState({}, "", "/");
    setScreen(user ? "main" : "welcome");
  };

  const resetEverything = async () => {
    const confirmed = window.confirm(
      "RESET EVERYTHING?\n\nThis will permanently delete all letters and Yapper accounts from the database and this device.",
    );
    if (!confirmed) return;

    const cleared = await clearAllAppDataFromCloud();
    if (!cleared) {
      showToast("Reset failed — database permissions or connection error.");
      return;
    }

    localStorage.removeItem("chaotic_yappers_notes_v2");
    localStorage.removeItem("chaotic_yappers_userState_v2");
    localStorage.removeItem("chaotic_yappers_currentUser_v1");
    localStorage.removeItem("ct_music_muted");
    sessionStorage.clear();

    setNotes([]);
    setStates({});
    setUser(null);
    setNameInput("");
    setCode("");
    setAdminCode("");
    setMessage("");
    setSenderNameInput("");
    setRecipientQuery("");
    setNewRecipientName("");
    setView("write");
    setPane("list");
    setEditingMember(null);
    setEditingMemberName("");
    window.history.replaceState({}, "", "/");
    setScreen("welcome");
    showToast("Everything has been reset.");
  };

  const reviewNote = (id: string, status: "approved" | "rejected") => {
    const target = notes.find((n) => n.id === id);
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, status } : n)));
    if (target) {
      const reviewedNote = { ...target, status };
      void upsertNoteToCloud(reviewedNote);
      if (status === "approved") {
        void onNoteSubmitted(reviewedNote);
      }
    }
    showToast(status === "approved" ? "Approved" : "Rejected");
  };

  const approveUser = (name: string) => {
    const state = states[name];
    if (!state || !isPendingAccount(state.password)) return;
    const approvedState: UserState = {
      ...state,
      password: state.password!.slice(PENDING_PASSWORD_PREFIX.length),
    };
    setStates((prev) => ({ ...prev, [name]: approvedState }));
    void upsertUserStateToCloud(name, approvedState);
    showToast(`${titleCase(name)} approved.`);
  };

  const rejectUser = (name: string) => {
    setStates((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
    void deleteUserStateFromCloud(name);
    showToast(`${titleCase(name)} registration rejected.`);
  };

  const removeMember = (name: string) => {
    if (!window.confirm(`Remove ${titleCase(name)} from the Yapper list?`)) return;
    const state = states[name] ?? emptyUserState();
    const removedState: UserState = { ...state, password: REMOVED_PASSWORD };
    setStates((prev) => ({ ...prev, [name]: removedState }));
    void upsertUserStateToCloud(name, removedState);
    showToast(`${titleCase(name)} removed.`);
  };

  const restoreMember = (name: string) => {
    const state = states[name] ?? emptyUserState();
    const restoredState: UserState = { ...state, password: null };
    setStates((prev) => ({ ...prev, [name]: restoredState }));
    void upsertUserStateToCloud(name, restoredState);
    showToast(`${titleCase(name)} restored.`);
  };

  const renameMember = (oldName: string) => {
    const newName = editingMemberName.trim().toUpperCase();
    if (newName.length < 2) {
      showToast("Enter a name with at least 2 characters.");
      return;
    }
    if (newName !== oldName && (allMembers.includes(newName) || states[newName])) {
      showToast("That name is already in use.");
      return;
    }

    const state = states[oldName] ?? emptyUserState();
    setStates((prev) => {
      const next = { ...prev };
      delete next[oldName];
      if (newName !== oldName) next[newName] = state;
      else next[oldName] = state;
      return next;
    });
    void deleteUserStateFromCloud(oldName);
    void upsertUserStateToCloud(newName, state);

    if (newName !== oldName) {
      setNotes((prev) =>
        prev.map((note) => ({
          ...note,
          recipientName: note.recipientName === oldName ? newName : note.recipientName,
          senderName: note.senderName === titleCase(oldName) ? titleCase(newName) : note.senderName,
        })),
      );
      notes.forEach((note) => {
        if (note.recipientName === oldName || note.senderName === titleCase(oldName)) {
          void upsertNoteToCloud({
            ...note,
            recipientName: note.recipientName === oldName ? newName : note.recipientName,
            senderName: note.senderName === titleCase(oldName) ? titleCase(newName) : note.senderName,
          });
        }
      });
    }
    setEditingMember(null);
    setEditingMemberName("");
    showToast(`${titleCase(oldName)} renamed to ${titleCase(newName)}.`);
  };

  const switchUser = () => {
    if (user) sessionStorage.removeItem(`ct_access_${user}`);
    setUser(null);
    setCode("");
    setCodeError(false);
    setScreen("welcome");
  };

  const updateMyState = (updater: (s: UserState) => UserState) => {
    if (!user) return;
    setStates((prev) => {
      const cur = prev[user] ?? emptyUserState();
      const next = updater(cur);
      void upsertUserStateToCloud(user, next);
      return { ...prev, [user]: next };
    });
  };

  const openCompose = (name: string) => {
    setComposeRecipient(name);
    setMessage("");
    setSenderNameInput((current) => current || (user ? titleCase(user) : ""));
    setPane("compose");
    setTimeout(() => textareaRef.current?.focus({ preventScroll: true }), 250);
  };

  const addRecipient = () => {
    const name = newRecipientName.trim().toUpperCase();
    if (name.length < 2) {
      showToast("Enter a recipient name (at least 2 characters).");
      return;
    }
    if (name === user) {
      showToast("You cannot send a letter to yourself.");
      return;
    }
    if (allMembers.includes(name)) {
      setRecipientQuery(name);
      setNewRecipientName("");
      showToast(`${titleCase(name)} is already in the list.`);
      return;
    }

    const nextState = emptyUserState();
    setStates((prev) => ({ ...prev, [name]: nextState }));
    void upsertUserStateToCloud(name, nextState);
    setRecipientQuery(name);
    setNewRecipientName("");
    showToast(`${titleCase(name)} added.`);
  };

  const insertPrompt = (text: string) => {
    setMessage((m) => {
      if (!m.trim()) return text;
      return m.endsWith(" ") ? m + text : `${m} ${text}`;
    });
    textareaRef.current?.focus();
  };

  const handleMessageChange = (val: string) => {
    const words = val.trim() ? val.trim().split(/\s+/) : [];
    if (words.length > MAX_WORDS) {
      showToast(`Maximum limit is ${MAX_WORDS.toLocaleString()} words.`);
      return;
    }
    setMessage(val);
  };

  const sendNote = async () => {
    if (sealStage !== null || !composeRecipient || !user) return;
    const text = message.trim();
    if (!senderNameInput.trim()) {
      showToast("Enter your name before sending.");
      return;
    }
    if (text.length < 2) {
      showToast("Write at least a sentence first!");
      textareaRef.current?.focus();
      return;
    }
    if (countWords(text) < MIN_WORDS) {
      showToast(`Write at least ${MIN_WORDS} words before sending.`);
      textareaRef.current?.focus();
      return;
    }
    if (countWords(text) > MAX_WORDS) {
      showToast(`Please keep your letter within ${MAX_WORDS.toLocaleString()} words.`);
      return;
    }
    const recipient = composeRecipient;
    const wasUnlocked = unlocked;

    setSealStage(0);
    await sleep(600);
    setSealStage(1);
    await sleep(500);
    setSealStage(2);
    await sleep(500);
    setSealStage(3);
    await sleep(500);
    setSealStage(4);

    const note: Note = {
      id: `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      recipientName: recipient,
      senderName: senderNameInput.trim() || null,
      message: text,
      createdAt: new Date().toISOString(),
      stamp: Math.floor(Math.random() * 6),
      wax: 0,
      status: "pending",
    };
    setNotes((prev) => [...prev, note]);
    void upsertNoteToCloud(note);

    const newCount = myState.sentCount + 1;
    updateMyState((s) => ({
      ...s,
      sentCount: s.sentCount + 1,
      sentToList: s.sentToList.includes(recipient) ? s.sentToList : [...s.sentToList, recipient],
    }));
    const just = !wasUnlocked && newCount >= MIN_REQUIRED;
    if (just) setPendingUnlock(true);
    setJustUnlocked(just);

    await sleep(450);
    setSealStage(null);
    setSentRecipient(recipient);
    setPane("sent");
    celebrate(just ? 2 : 1);
  };

  const mailboxTap = () => {
    if (!unlocked) {
      const remaining = MIN_REQUIRED - myState.sentCount;
      showToast(`Chained shut! Write ${remaining} more letter${remaining === 1 ? "" : "s"} to get your key.`);
    } else if (letters.length) {
      showToast(`You've got ${letters.length} letter${letters.length === 1 ? "" : "s"} — tap one below!`);
      celebrate(1);
    } else {
      showToast("Empty for now — write letters, get letters!");
    }
  };

  const openLetter = (idx: number) => {
    if (!unlocked) {
      const remaining = MIN_REQUIRED - myState.sentCount;
      showToast(`Chained shut! Write ${remaining} more letter${remaining === 1 ? "" : "s"} to get your key.`);
      return;
    }
    const note = letters[idx];
    if (!note) return;
    setLetterIdx(idx);
    if (!myState.readIds.includes(note.id)) {
      updateMyState((s) => ({ ...s, readIds: [...s.readIds, note.id] }));
    }
  };

  const pendingNotes = notes
    .filter((n) => n.status === "pending")
    .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  const approvedNotes = notes
    .filter((n) => (n.status ?? "approved") === "approved")
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const rejectedNotes = notes
    .filter((n) => n.status === "rejected")
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const pendingUsers = Object.keys(states).filter((name) =>
    isPendingAccount(states[name]?.password),
  );
  const managedMembers = Array.from(
    new Set([
      ...YAPPERS.map((name) => name.trim().toUpperCase()),
      ...Object.keys(states).filter((name) => name.trim()),
    ]),
  ).sort();

  const recipients = allMembers.filter(
    (n) =>
      n !== user &&
      !isPendingAccount(states[n]?.password) &&
      !isRemovedAccount(states[n]?.password) &&
      (!recipientQuery.trim() || n.includes(recipientQuery.trim().toUpperCase())),
  );

  /* ---------- shared bits ---------- */
  const btnPrimary =
    "flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3.5 text-[15px] font-semibold text-white shadow-sm transition hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-40";
  const btnOutline =
    "flex items-center justify-center gap-2 rounded-xl border border-line bg-white/80 px-6 py-3.5 text-[15px] font-semibold text-ink shadow-sm transition hover:border-accent/40";

  return (
    <SoftSpotlightBackground className="min-h-screen">
      <div className="flex min-h-screen flex-col">
        {/* ---------- header ---------- */}
        <header className="border-b border-white/60">
          <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-3.5">
            <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-accent text-white shadow-sm">
              <Sun size={20} strokeWidth={2} />
            </span>
            <span className="text-[17px] font-bold leading-tight tracking-tight text-ink">
              Chaotic Yappers
            </span>
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => setMuted((value) => !value)}
              className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-white/70 bg-white/70 text-accent shadow-sm transition hover:bg-white"
              aria-label={muted ? "Unmute music" : "Mute music"}
              title={muted ? "Unmute music" : "Mute music"}
            >
              {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-24 pt-6">
          {/* ================= WELCOME (No Logo) ================= */}
          {screen === "welcome" && (
            <section className="grid min-h-[calc(100dvh-230px)] place-items-center py-4">
              <div className="w-full max-w-md">
                <p className="text-center text-[11px] font-bold uppercase tracking-[0.24em] text-ink/70">
                  Thanksgiving Ft: Chaotic Yappers
                </p>

                <div className="glass mt-4 rounded-3xl p-6 sm:p-7">
                  {/* Top Segmented Toggle: Log In / Register Yapper */}
                  <div className="flex rounded-2xl bg-black/[0.05] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab("login");
                        setCodeError(false);
                      }}
                      className={cn(
                        "flex-1 rounded-xl py-2.5 text-sm font-bold transition",
                        authTab === "login"
                          ? "bg-accent text-white shadow-sm"
                          : "text-muted hover:text-ink",
                      )}
                    >
                      Log In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab("register");
                        setCodeError(false);
                      }}
                      className={cn(
                        "flex-1 rounded-xl py-2.5 text-sm font-bold transition",
                        authTab === "register"
                          ? "bg-accent text-white shadow-sm"
                          : "text-muted hover:text-ink",
                      )}
                    >
                      Register Yapper
                    </button>
                  </div>

                  {/* Username Field */}
                  <label className="mt-4 block text-xs font-bold text-muted">
                    Username
                  </label>
                  <div className="relative mt-1.5">
                    <Search
                      size={16}
                      className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      value={nameInput}
                      onChange={(e) => handleNameChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && selectedName) {
                          document.getElementById("codeInput")?.focus();
                        }
                      }}
                      placeholder={
                        authTab === "register"
                          ? "Type your name to register…"
                          : "Select or type your name…"
                      }
                      autoComplete="off"
                      maxLength={24}
                      className="w-full rounded-xl border border-line bg-white/90 py-3 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent-soft"
                      aria-label="Username"
                    />
                  </div>
                  {authTab === "login" &&
                    typedName &&
                    !isExistingMember &&
                    !allMembers.some((y) => y.startsWith(typedName)) && (
                      <p className="mt-1.5 text-[12px] font-semibold text-accent">
                        Name not found — switch to &ldquo;Register Yapper&rdquo; to join!
                      </p>
                    )}

                  {/* Password Field */}
                  <label className="mt-3.5 block text-xs font-bold text-muted">
                    {authTab === "register" ? "Create Your Password" : "Password"}
                  </label>
                  <div className={cn("relative mt-1.5", codeError && "shake-x")}>
                    <KeyRound
                      size={16}
                      className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      id="codeInput"
                      type={showCode ? "text" : "password"}
                      value={code}
                      disabled={!selectedName}
                      onChange={(e) => {
                        setCode(e.target.value);
                        setCodeError(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleAuthSubmit();
                      }}
                      placeholder={
                        authTab === "register"
                          ? "Choose a new password (min 4 chars)"
                          : "Enter your password"
                      }
                      autoComplete="off"
                      className="w-full rounded-xl border border-line bg-white/90 py-3 pl-11 pr-12 text-[15px] font-medium text-ink outline-none transition placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent-soft disabled:bg-white/40 disabled:opacity-60"
                      aria-label="Password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCode((s) => !s)}
                      className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-muted transition hover:bg-accent-soft hover:text-accent"
                      aria-label={showCode ? "Hide password" : "Show password"}
                    >
                      {showCode ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={!selectedName || code.trim().length < 4}
                    onClick={handleAuthSubmit}
                    className={cn(btnPrimary, "mt-5 w-full")}
                  >
                    {authTab === "register" ? "Set Password & Enter" : "Log In"}
                  </button>

                  {/* Quick Yapper Name Pills */}
                  <div className="mt-5 border-t border-line pt-4">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
                      Quick Select Yapper
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          window.history.pushState({}, "", "/admin");
                          setScreen("adminGate");
                        }}
                        className="rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-bold text-accent transition hover:bg-accent hover:text-white"
                      >
                        Admin
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          window.history.pushState({}, "", "/yapper");
                          setScreen("adminGate");
                        }}
                        className="rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-bold text-accent transition hover:bg-accent hover:text-white"
                      >
                        Yapper
                      </button>
                      {allMembers.map((y) => {
                        const isRegistered = Boolean(states[y]?.password);
                        return (
                          <button
                            key={y}
                            type="button"
                            onClick={() => {
                              setNameInput(y);
                              setCode("");
                              setCodeError(false);
                              setAuthTab(isRegistered ? "login" : "register");
                              setTimeout(() => document.getElementById("codeInput")?.focus(), 50);
                            }}
                            className={cn(
                              "rounded-full border px-3 py-1 text-xs font-semibold transition",
                              selectedName === y
                                ? "border-accent bg-accent text-white"
                                : "border-line bg-white/80 text-ink hover:border-accent/40",
                            )}
                          >
                            {titleCase(y)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ================= RULES ================= */}
          {screen === "rules" && (
            <section>
              <button
                type="button"
                onClick={() => setScreen("welcome")}
                className="mx-auto flex max-w-2xl items-center gap-1.5 text-sm font-semibold text-accent"
              >
                <ArrowLeft size={16} /> Back
              </button>
              <div className="glass mx-auto mt-4 max-w-2xl rounded-3xl p-7 text-center sm:p-9">
                <span className="mx-auto grid h-[72px] w-[72px] place-items-center rounded-full border border-line bg-accent-soft text-accent">
                  <Feather size={32} strokeWidth={1.8} />
                </span>
                <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ink">
                  The Rules of Chaos
                </h2>
                <div className="mt-6 space-y-3 text-left">
                  {[
                    <>
                      Pick a Yapper. Write {MIN_WORDS}–{MAX_WORDS.toLocaleString()} words and add your name.
                    </>,
                    <>Keep it real. No snitching.</>,
                    <>
                      Write at least <b className="font-semibold text-accent">{MIN_REQUIRED} letters</b> to unlock and open your post box.
                    </>,
                    <>
                      Come back anytime.{" "}
                      <b className="font-semibold text-accent">Write another!</b>
                    </>,
                  ].map((content, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-3 rounded-2xl border border-line bg-white/60 p-4"
                    >
                      <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-accent text-sm font-bold text-white">
                        {i + 1}
                      </span>
                      <p className="pt-1 text-[15px] font-medium leading-relaxed text-muted">
                        {content}
                      </p>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setScreen("main");
                    celebrate(1);
                  }}
                  className={cn(btnPrimary, "mt-7 w-full")}
                >
                  <PenLine size={17} /> Start Writing
                </button>
              </div>
            </section>
          )}

          {/* ================= ADMIN GATE ================= */}
          {screen === "adminGate" && (
            <section className="grid min-h-[calc(100dvh-230px)] place-items-center py-4">
              <div className="glass w-full max-w-md rounded-3xl p-6 text-center sm:p-7">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-accent">
                  <ShieldCheck size={26} strokeWidth={2} />
                </span>
                <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-ink">
                  {isYapperRoute ? "Yapper Admin" : "Admin"}
                </h1>
                {isYapperRoute ? (
                  <>
                    <div className={cn("mt-5", yapperError && "shake-x")}>
                      <input
                        type="text"
                        value={yapperName}
                        autoFocus
                        onChange={(e) => {
                          setYapperName(e.target.value);
                          setYapperError(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") attemptYapperLogin();
                        }}
                        placeholder="Yapper"
                        autoComplete="username"
                        className="w-full rounded-xl border border-line bg-white/90 px-4 py-3.5 text-[15px] font-medium text-ink outline-none transition placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent-soft"
                        aria-label="Yapper name"
                      />
                      <input
                        type="password"
                        value={yapperPassword}
                        onChange={(e) => {
                          setYapperPassword(e.target.value);
                          setYapperError(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") attemptYapperLogin();
                        }}
                        placeholder="Password"
                        autoComplete="current-password"
                        className="mt-3 w-full rounded-xl border border-line bg-white/90 px-4 py-3.5 text-[15px] font-medium text-ink outline-none transition placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent-soft"
                        aria-label="Yapper password"
                      />
                    </div>
                    {yapperError && (
                      <p className="mt-2 text-[13px] font-semibold text-accent">
                        Wrong Yapper login
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={attemptYapperLogin}
                      className={cn(btnPrimary, "mt-4 w-full")}
                    >
                      Enter
                    </button>
                  </>
                ) : (
                  <>
                    <div className={cn("relative mt-5", adminError && "shake-x")}>
                      <KeyRound
                        size={16}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
                      />
                      <input
                        type="password"
                        value={adminCode}
                        autoFocus
                        onChange={(e) => {
                          setAdminCode(e.target.value);
                          setAdminError(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") attemptAdmin();
                        }}
                        placeholder="Admin code"
                        autoComplete="off"
                        className="w-full rounded-xl border border-line bg-white/90 py-3.5 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent-soft"
                        aria-label="Admin code"
                      />
                    </div>
                    {adminError && (
                      <p className="mt-2 text-[13px] font-semibold text-accent">Wrong code</p>
                    )}
                    <button
                      type="button"
                      onClick={attemptAdmin}
                      className={cn(btnPrimary, "mt-4 w-full")}
                    >
                      Enter
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    window.history.replaceState({}, "", "/");
                    setScreen("welcome");
                  }}
                  className="mt-4 text-xs font-semibold text-muted transition hover:text-accent"
                >
                  Back
                </button>
              </div>
            </section>
          )}

          {/* ================= ADMIN ================= */}
          {screen === "admin" && (
            <section className="mx-auto w-full max-w-3xl">
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-extrabold tracking-tight text-ink">Admin</h1>
                <span className="flex-1" />
                <button
                  type="button"
                  onClick={() => void resetEverything()}
                  className="flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent-soft px-3.5 py-2.5 text-xs font-bold text-accent transition hover:bg-accent hover:text-white"
                >
                  Reset Everything
                </button>
                <button
                  type="button"
                  onClick={logoutAdmin}
                  className="flex items-center gap-1.5 rounded-xl border border-line bg-white/70 px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:border-accent/40"
                >
                  <LogOut size={14} /> Exit
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-full border border-accent/25 bg-accent-soft px-3.5 py-1.5 text-xs font-bold text-accent">
                  Pending {pendingNotes.length}
                </span>
                <span className="rounded-full border border-line bg-white/70 px-3.5 py-1.5 text-xs font-bold text-muted">
                  Approved {approvedNotes.length}
                </span>
                <span className="rounded-full border border-line bg-white/70 px-3.5 py-1.5 text-xs font-bold text-muted">
                  Rejected {rejectedNotes.length}
                </span>
              </div>

              <h2 className="mt-8 text-lg font-extrabold tracking-tight text-ink">
                New User Approvals
              </h2>
              {pendingUsers.length === 0 ? (
                <p className="mt-3 text-sm font-medium text-muted">No registrations waiting.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {pendingUsers.map((name) => (
                    <div key={name} className="glass flex items-center gap-2 rounded-2xl p-3">
                      <span className="min-w-0 flex-1 font-bold text-ink">{titleCase(name)}</span>
                      <button
                        type="button"
                        onClick={() => approveUser(name)}
                        className="rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => rejectUser(name)}
                        className="rounded-xl border border-line bg-white/80 px-4 py-2 text-xs font-bold text-ink"
                      >
                        Reject
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <h2 className="mt-8 text-lg font-extrabold tracking-tight text-ink">
                Yappers
              </h2>
              <div className="mt-3 space-y-2">
                {managedMembers.map((name) => {
                  const removed = isRemovedAccount(states[name]?.password);
                  const editing = editingMember === name;
                  return (
                    <div key={name} className="glass rounded-2xl p-3">
                      {editing ? (
                        <div className="flex gap-2">
                          <input
                            value={editingMemberName}
                            onChange={(e) => setEditingMemberName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") renameMember(name);
                            }}
                            maxLength={40}
                            className="min-w-0 flex-1 rounded-xl border border-line bg-white/90 px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-accent"
                            aria-label={`Edit ${titleCase(name)}`}
                          />
                          <button
                            type="button"
                            onClick={() => renameMember(name)}
                            className="rounded-xl bg-accent px-3 py-2 text-xs font-bold text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMember(null);
                              setEditingMemberName("");
                            }}
                            className="rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className={`min-w-0 flex-1 font-bold ${removed ? "text-muted line-through" : "text-ink"}`}>
                            {titleCase(name)}
                          </span>
                          {removed ? (
                            <button
                              type="button"
                              onClick={() => restoreMember(name)}
                              className="rounded-xl border border-line bg-white/80 px-3 py-2 text-xs font-bold text-accent"
                            >
                              Restore
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMember(name);
                                  setEditingMemberName(titleCase(name));
                                }}
                                className="rounded-xl border border-line bg-white/80 px-3 py-2 text-xs font-bold text-ink"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => removeMember(name)}
                                className="rounded-xl border border-accent/30 bg-accent-soft px-3 py-2 text-xs font-bold text-accent"
                              >
                                Remove
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <h2 className="mt-8 text-lg font-extrabold tracking-tight text-ink">Pending</h2>
              {pendingNotes.length === 0 ? (
                <div className="glass mt-3 rounded-2xl p-8 text-center">
                  <Check size={28} className="mx-auto text-accent" strokeWidth={2.2} />
                  <p className="mt-2 text-sm font-semibold text-muted">Nothing pending</p>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  {pendingNotes.map((note) => (
                    <article key={note.id} className="glass rounded-2xl p-5">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-bold text-ink">
                          From: {note.senderName || "Name not provided"} → To: {note.recipientName}
                        </span>
                        <span className="flex-none text-xs font-medium text-muted">
                          {new Intl.DateTimeFormat(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          }).format(new Date(note.createdAt))}
                        </span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-ink/90">
                        {note.message}
                      </p>
                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => reviewNote(note.id, "approved")}
                          className="flex items-center gap-1.5 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-dark"
                        >
                          <Check size={16} strokeWidth={2.5} /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => reviewNote(note.id, "rejected")}
                          className="flex items-center gap-1.5 rounded-xl border border-line bg-white/80 px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-accent/40"
                        >
                          <X size={16} strokeWidth={2.5} /> Reject
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {approvedNotes.length > 0 && (
                <>
                  <h2 className="mt-10 text-lg font-extrabold tracking-tight text-ink">
                    Approved
                  </h2>
                  <div className="mt-3 space-y-3">
                    {approvedNotes.map((note) => (
                      <article
                        key={note.id}
                        className="glass flex items-start gap-3 rounded-2xl p-4"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="text-sm font-bold text-ink">
                            From: {note.senderName || "Name not provided"} → To: {note.recipientName}
                          </span>
                          <span className="ml-2 text-xs font-medium text-muted">
                            {new Intl.DateTimeFormat(undefined, {
                              month: "short",
                              day: "numeric",
                            }).format(new Date(note.createdAt))}
                          </span>
                          <p className="mt-1 line-clamp-3 text-sm font-medium leading-relaxed text-muted">
                            {note.message}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => reviewNote(note.id, "rejected")}
                          aria-label="Reject"
                          className="flex-none rounded-lg border border-line bg-white/70 p-2 text-muted transition hover:border-accent/40 hover:text-accent"
                        >
                          <X size={15} />
                        </button>
                      </article>
                    ))}
                  </div>
                </>
              )}

              {rejectedNotes.length > 0 && (
                <>
                  <h2 className="mt-10 text-lg font-extrabold tracking-tight text-ink">
                    Rejected
                  </h2>
                  <div className="mt-3 space-y-3">
                    {rejectedNotes.map((note) => (
                      <article
                        key={note.id}
                        className="glass flex items-start gap-3 rounded-2xl p-4 opacity-70"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="text-sm font-bold text-ink">
                            From: {note.senderName || "Name not provided"} → To: {note.recipientName}
                          </span>
                          <span className="ml-2 text-xs font-medium text-muted">
                            {new Intl.DateTimeFormat(undefined, {
                              month: "short",
                              day: "numeric",
                            }).format(new Date(note.createdAt))}
                          </span>
                          <p className="mt-1 line-clamp-3 text-sm font-medium leading-relaxed text-muted">
                            {note.message}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => reviewNote(note.id, "approved")}
                          aria-label="Approve"
                          className="flex-none rounded-lg border border-line bg-white/70 p-2 text-muted transition hover:border-accent/40 hover:text-accent"
                        >
                          <Check size={15} />
                        </button>
                      </article>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}

          {/* ================= MAIN ================= */}
          {screen === "main" && user && (
            <section>
              <div className="flex items-center gap-3">
                <span className="grid h-[50px] w-[50px] flex-none place-items-center rounded-full bg-accent text-lg font-bold text-white shadow-sm">
                  {initials(user)}
                </span>
                <span className="flex-1" />
                <button
                  type="button"
                  onClick={switchUser}
                  className="flex items-center gap-1.5 rounded-xl border border-line bg-white/70 px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:border-accent/40"
                >
                  <ArrowLeftRight size={14} /> Switch user
                </button>
              </div>

              <h1 className="mt-7 leading-[0.95] tracking-tight">
                <span className="block text-[13px] font-bold uppercase tracking-[0.34em] text-accent">
                  Hello
                </span>
                <span className="mt-1 block break-words text-5xl font-black text-ink sm:text-6xl">
                  CHAOTIC <span className="text-accent">{user}</span>
                </span>
              </h1>

              {/* segmented tabs */}
              <div className="glass-soft mt-5 flex max-w-md gap-1 rounded-2xl p-1">
                <button
                  type="button"
                  onClick={() => setView("write")}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                    view === "write"
                      ? "bg-white text-accent shadow-sm"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <PenLine size={16} /> Write &amp; Send
                </button>
                <button
                  type="button"
                  onClick={() => setView("inbox")}
                  className={cn(
                    "relative flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                    view === "inbox"
                      ? "bg-white text-accent shadow-sm"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <Inbox size={16} /> My Post Box
                  <span
                    className={cn(
                      "absolute -right-1 -top-2 grid h-6 min-w-6 place-items-center rounded-full border-2 border-white bg-accent px-1 text-[11px] font-bold text-white",
                      unlocked && unread === 0 && letters.length === 0 && "hidden",
                    )}
                  >
                    {unlocked ? unread || letters.length : <Lock size={11} strokeWidth={3} />}
                  </span>
                </button>
              </div>

              {/* ---------- WRITE VIEW ---------- */}
              {view === "write" && (
                <div className="mt-6">
                  {pane === "list" && (
                    <>
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-xl font-extrabold tracking-tight text-ink">
                          Drop a letter to…
                        </h3>
                        <span className="text-xs font-semibold text-muted">
                          {recipients.length} yapper{recipients.length === 1 ? "" : "s"}
                        </span>
                      </div>
                      <label className="mt-3 block text-xs font-bold text-muted">
                        Your name <span className="font-medium">(required)</span>
                      </label>
                      <input
                        value={senderNameInput}
                        onChange={(e) => setSenderNameInput(e.target.value)}
                        maxLength={40}
                        placeholder="Enter your name"
                        autoComplete="name"
                        className="mt-1.5 w-full max-w-md rounded-xl border border-line bg-white/90 px-4 py-3 text-[15px] font-medium text-ink outline-none transition placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent-soft"
                        aria-label="Your name, optional"
                      />
                      <div className="relative mt-3 max-w-md">
                        <Search
                          size={16}
                          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
                        />
                        <input
                          value={recipientQuery}
                          onChange={(e) => setRecipientQuery(e.target.value)}
                          placeholder="Search a yapper…"
                          autoComplete="off"
                          className="w-full rounded-xl border border-line bg-white/85 py-3 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent-soft"
                          aria-label="Search a yapper"
                        />
                      </div>

                      <div className="mt-3 flex max-w-md gap-2">
                        <input
                          value={newRecipientName}
                          onChange={(e) => setNewRecipientName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") addRecipient();
                          }}
                          maxLength={40}
                          placeholder="Add another recipient name…"
                          autoComplete="off"
                          className="min-w-0 flex-1 rounded-xl border border-line bg-white/90 px-4 py-3 text-[15px] font-medium text-ink outline-none transition placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent-soft"
                          aria-label="New recipient name"
                        />
                        <button
                          type="button"
                          onClick={addRecipient}
                          disabled={newRecipientName.trim().length < 2}
                          className="rounded-xl bg-accent px-4 py-3 text-sm font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Add
                        </button>
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {recipients.map((name) => {
                          const sent = myState.sentToList.includes(name);
                          return (
                            <button
                              key={name}
                              type="button"
                              onClick={() => openCompose(name)}
                              className="glass-soft flex items-center gap-3 rounded-2xl p-3.5 text-left transition hover:border-accent/40 active:scale-[0.98]"
                            >
                              <span
                                className="grid h-12 w-12 flex-none place-items-center rounded-full text-base font-bold"
                                style={{ background: AVATAR_SOFT, color: "#7A1E2B" }}
                              >
                                {initials(name)}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[15.5px] font-bold text-ink">
                                  {name}
                                </span>
                              </span>
                              {sent ? (
                                <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-accent text-white">
                                  <Check size={15} strokeWidth={3} />
                                </span>
                              ) : (
                                <ChevronRight size={19} className="flex-none text-muted" />
                              )}
                            </button>
                          );
                        })}
                        {recipients.length === 0 && (
                          <div className="glass rounded-2xl p-6 text-center text-sm font-medium text-muted sm:col-span-2">
                            No yappers match that search.
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {pane === "compose" && composeRecipient && (
                    <div className="mx-auto w-full max-w-[700px]">
                      <button
                        type="button"
                        onClick={() => setPane("list")}
                        className="flex items-center gap-1.5 text-sm font-semibold text-accent"
                      >
                        <ArrowLeft size={16} /> Back to all Yappers
                      </button>
                      <div className="mt-3">
                        <div className="letterhead-page letterhead-compose">
                          <div className="letterhead-compose-content">
                            <textarea
                              ref={textareaRef}
                              value={message}
                              onChange={(e) => handleMessageChange(e.target.value)}
                              maxLength={MAX_CHARS}
                              placeholder={`Dear ${titleCase(composeRecipient)},`}
                              className="font-hand min-h-[230px] w-full resize-none bg-transparent px-1 text-[24px] leading-[32px] text-ink outline-none placeholder:text-accent/65"
                              aria-label="Your letter message"
                            />
                            <div
                              className={cn(
                                "text-right text-xs font-semibold",
                                wordCount > MAX_WORDS - 100 ? "text-accent" : "text-muted",
                              )}
                            >
                              {wordCount.toLocaleString()} / {MAX_WORDS.toLocaleString()} words
                              {wordCount < MIN_WORDS && (
                                <span className="ml-2 text-accent">
                                  · {MIN_WORDS - wordCount} more needed
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {[
                            { label: "Grateful for…", text: "I'm grateful for you because " },
                            { label: "You always…", text: "You always make me laugh when " },
                            { label: "Confession…", text: "Chaotic confession: " },
                            { label: "Happy Thanksgiving…", text: "Happy Thanksgiving! Just wanted to say " },
                          ].map((p) => (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => insertPrompt(p.text)}
                              className="rounded-full border border-dashed border-accent/40 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent transition active:scale-95"
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                        {wordCount >= MIN_WORDS && senderNameInput.trim() ? (
                          <div className="mt-4 w-full">
                            <SlideToConfirmButton
                              key={composeRecipient}
                              label="Slide to seal & send"
                              confirmedLabel="Sealing…"
                              onConfirm={() => void sendNote()}
                              className="w-full"
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className={cn(btnPrimary, "mt-4 w-full")}
                          >
                            {!senderNameInput.trim()
                              ? "Enter your name to slide & send"
                              : `Write ${MIN_WORDS - wordCount} more word${MIN_WORDS - wordCount === 1 ? "" : "s"} to slide & send`}
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {pane === "sent" && (
                    <div className="mx-auto max-w-md pt-6 text-center">
                      <span className="mx-auto grid h-[84px] w-[84px] place-items-center rounded-full border border-line bg-accent-soft text-accent">
                        <MailOpen size={36} strokeWidth={1.8} />
                      </span>
                      <h3 className="mt-4 text-[27px] font-extrabold tracking-tight text-ink">
                        Sent into the void!
                      </h3>
                      {justUnlocked && (
                        <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-accent/25 bg-accent-soft px-4 py-3 text-sm font-semibold text-accent">
                          <LockOpen size={17} /> Yapper Tax paid — your post box just unlocked!
                        </div>
                      )}
                      <div className="mt-5 space-y-2.5">
                        <button
                          type="button"
                          onClick={() => setPane("list")}
                          className={cn(btnPrimary, "w-full")}
                        >
                          <PenLine size={17} /> Write Another
                        </button>
                        <button
                          type="button"
                          onClick={() => setView("inbox")}
                          className={cn(btnOutline, "w-full")}
                        >
                          <Inbox size={17} className="text-accent" /> Check My Post Box
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ---------- INBOX VIEW ---------- */}
              {view === "inbox" && (
                <div className="mt-8 grid items-start gap-8 lg:grid-cols-[400px_1fr]">
                  <div className="text-center lg:sticky lg:top-6">
                    <h2 className="text-[27px] font-extrabold tracking-tight text-ink">
                      Your Chaotic Post Box
                    </h2>
                    <Mailbox
                      unlocked={unlocked}
                      user={user}
                      letterCount={letters.length}
                      onTap={mailboxTap}
                    />
                  </div>

                  <div>
                    {!unlocked ? (
                      <div className="glass mt-5 rounded-3xl p-7 text-center">
                        <Lock size={40} className="mx-auto text-accent" strokeWidth={1.8} />
                        <h3 className="mt-3 text-xl font-extrabold tracking-tight text-ink">
                          Your post box is chained shut
                        </h3>
                        <p className="mt-2 text-sm font-medium text-muted">
                          Send {MIN_REQUIRED - myState.sentCount} more letter
                          {MIN_REQUIRED - myState.sentCount === 1 ? "" : "s"} to unlock it.
                        </p>
                        <p className="mt-3 text-xs font-bold uppercase tracking-[0.18em] text-accent">
                          {myState.sentCount} / {MIN_REQUIRED} letters sent
                        </p>
                      </div>
                    ) : (
                      <div>
                      <span className="inline-block rounded-full border border-accent/25 bg-accent-soft px-5 py-2.5 text-sm font-bold text-accent">
                        You've got {letters.length} letter
                        {letters.length === 1 ? "" : "s"} in your box
                      </span>
                      {unread > 0 ? (
                        <p className="mt-2.5 text-sm font-semibold text-accent">
                          {unread} unread — tap an envelope to pop the seal
                        </p>
                      ) : letters.length > 0 ? (
                        <p className="mt-2.5 text-sm font-medium text-muted">
                          All caught up — every seal popped.
                        </p>
                      ) : null}

                      {letters.length > 0 ? (
                        <div className="mt-5 grid gap-4 sm:grid-cols-2 sm:gap-5">
                          {letters.map((note, i) => (
                            <EnvelopeCard
                              key={note.id}
                              note={note}
                              user={user}
                              index={i}
                              unread={!myState.readIds.includes(note.id)}
                              onOpen={() => openLetter(i)}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="glass mt-5 rounded-3xl p-7 text-center">
                          <Inbox size={40} className="mx-auto text-muted" strokeWidth={1.6} />
                          <h3 className="mt-3 text-xl font-extrabold tracking-tight text-ink">
                            Your box is empty… yet.
                          </h3>
                          <p className="mt-1 text-sm font-medium text-muted">
                            Approved letters sent to you will appear here.
                          </p>
                        </div>
                      )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* ---------- floating write another (inbox, unlocked) ---------- */}
      {screen === "main" && view === "inbox" && unlocked && (
        <button
          type="button"
          onClick={() => {
            setPane("list");
            setView("write");
          }}
          className="fixed bottom-5 left-1/2 z-40 flex w-[min(440px,calc(100%-2rem))] -translate-x-1/2 items-center justify-center gap-2 rounded-2xl bg-accent px-6 py-4 text-[15px] font-semibold text-white shadow-xl transition hover:bg-accent-dark sm:left-auto sm:right-6 sm:w-auto sm:translate-x-0"
        >
          <PenLine size={17} /> Write Another
        </button>
      )}

      {/* ---------- sealing overlay ---------- */}
      {sealStage !== null && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-[430px] text-center">
            <div className="seal-stage">
              {sealStage === 0 ? (
                <div className={cn("seal-paper", sealStage >= 0 && "folding")}>
                  <div className="lines" />
                </div>
              ) : (
                <div
                  className={cn(
                    "seal-env",
                    sealStage >= 2 && "flapclosed",
                    sealStage >= 4 && "dropping",
                  )}
                >
                  <div className="sflap" />
                  <div className={cn("sseal", sealStage >= 3 && "stamp")}>
                    <Mail size={24} strokeWidth={2.2} />
                  </div>
                </div>
              )}
              <div className="seal-mini-box">
                <Inbox size={30} strokeWidth={1.8} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- unlock overlay ---------- */}
      {unlocking && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="text-center">
            <span className="mx-auto grid h-24 w-24 animate-bounce place-items-center rounded-full bg-accent text-white shadow-2xl">
              <LockOpen size={44} strokeWidth={1.8} />
            </span>
            <div className="mt-5 text-[28px] font-extrabold tracking-tight text-white">
              KEY UNLOCKED!
            </div>
          </div>
        </div>
      )}

      {/* ---------- letter viewer ---------- */}
      {letterIdx !== null && letters[letterIdx] && (
        <LetterViewer
          key={letters[letterIdx].id}
          note={letters[letterIdx]}
          user={user ?? ""}
          index={letterIdx}
          total={letters.length}
          onPrev={() => openLetter(letterIdx - 1)}
          onNext={() => openLetter(letterIdx + 1)}
          onClose={() => setLetterIdx(null)}
          onSaved={() => {
            showToast("Letter card saved — post it to your story!");
            celebrate(1);
          }}
        />
      )}

      {/* ---------- toast ---------- */}
      {toast && (
        <div
          key={toast.id}
          className="fixed bottom-24 left-1/2 z-[120] max-w-[88vw] -translate-x-1/2 rounded-2xl bg-[#211A17] px-5 py-3 text-center text-sm font-semibold text-white shadow-2xl"
        >
          {toast.msg}
        </div>
      )}

      {/* ---------- confetti ---------- */}
      {burst > 0 && (
        <div className="pointer-events-none fixed inset-0 z-[110] overflow-hidden">
          {confettiPieces.map((p, i) => (
            <span
              key={i}
              className="confetti-piece"
              style={{
                left: `${p.left}vw`,
                width: `${p.size}px`,
                height: `${p.size * (p.round ? 1 : 0.45)}px`,
                background: p.color,
                borderRadius: p.round ? "50%" : "3px",
                animationDuration: `${p.duration}s`,
                animationDelay: `${p.delay}s`,
              }}
            />
          ))}
        </div>
      )}
    </SoftSpotlightBackground>
  );
}