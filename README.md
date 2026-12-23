# 🦃 The Chaotic Thanksgiving Ft: Chaotic Yappers 📬

A fun, chaotic, mobile-first **anonymous Thanksgiving note-exchange** app for a close friend group —
now built with **React + TypeScript + Vite + Tailwind CSS**, `clsx` + `tailwind-merge`, and
**Lucide icons** throughout.

## 🚀 Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build into dist/
npm run preview    # preview the production build
```

## ✨ What's inside

| Screen | What happens |
|---|---|
| **Welcome** | `SoftSpotlightBackground` soft-light backdrop, your logo on top, and a single centered login card — type-your-name + **secret-code gate** (no chips — names are validated against the group list, and nobody gets in without the code) |
| **Rules of Chaos** | Punchy 4-rule card → *Start Writing* |
| **Write & Send** | Recipient list with sent badges. Tapping a Yapper opens a parchment stationery letter — write, hit **Seal & Send**, watch it fold → wax-seal → drop into their mini post box → confetti *"Sent into the void!"* |
| **My Post Box (Inbox)** | Burgundy mailbox, chained + padlocked while locked (tap = wobble). Pay the Yapper Tax → padlock-pop unlock, flag flips up, *"You've got N letters in your box!"*, sealed envelopes with Lucide-icon stamps (feather / pie / coffee / leaf), postmarks and wax seals. Unread mail is highlighted |
| **Opening a letter** | Envelope flap flips, letter slides out onto cream stationery with a wax-seal footer. Prev / Next, *Close & Put Back in Box*, and **Download/Save Card** (PNG keepsake for your story). Floating **Write Another** included |

## ⚙️ Config (`src/config.ts`)

```ts
export const YAPPERS = [
  "VARUN", "MADHAN", "DEEPIKA", "SAI ABHIJEET", "LOUKYA", "PRASANTH",
  "BHUVANA", "LEELA", "ABHINAY", "NAGASAI", "VISHNU",
];
export const MIN_REQUIRED = 3;                 // the Yapper Tax 🔑
export const GROUP_SECRET_CODE = "yap777"; // 🔐 shared code everyone needs to log in
export const ADMIN_CODE = "admin777";        // 🛡️ opens /admin moderation (change me!)
export const ACCESS_CODES = { /* optional per-person codes */ };
export const WEBHOOK_URL = "";                 // optional admin backup endpoint
```

**Admin moderation:** new notes are saved as `status: "pending"` and are **invisible to the
recipient** until approved. Open `/admin` (or tap **Admin** under the login card), enter
`ADMIN_CODE`, and Approve/Reject each message from the queue. Approved notes then appear in the
recipient's post box; rejected ones never do.

Every submitted note calls `onNoteSubmitted(note)` — paste a **Formspree / EmailJS / Google Apps
Script** URL into `WEBHOOK_URL` and a copy of every note (recipient, message, timestamp —
deliberately **no sender**) is POSTed there for your email/Sheet backup.

## 🗂️ Project structure

```
src/
  config.ts          YAPPERS, MIN_REQUIRED, secret codes, webhook hook, types
  store.ts           localStorage layer (swap for Firebase/Supabase here)
  lib/cn.ts          clsx + tailwind-merge helper
  components/
    background-gradient/soft-spotlight-background.tsx the soft spotlight page backdrop
    Mailbox.tsx      the Chaotic Post Box (locked/unlocked states)
    EnvelopeCard.tsx sealed envelope with stamp + postmark + wax seal
    LetterViewer.tsx envelope-opening animation + stationery + PNG download
    buttons/slide-to-confirm-button.tsx  drag-to-confirm send control (compose screen)
  App.tsx            screens & flows (gate → rules → write → inbox)
public/assets/       your logo artwork
static-legacy.html   the original single-file build, kept as a backup
```

## 💾 Storage — honest note

Notes and per-user progress (`sentCount`, `sentToList`, `readIds`) persist in **localStorage on
that device** (same keys as the static build, so existing data carries over). For the *whole
group on their own phones* to exchange letters, swap the three functions in `src/store.ts` for
**Firebase Firestore / Supabase** (fields: `id`, `recipientName`, `message`, `createdAt`,
`stamp`, `wax`) and deploy `dist/` anywhere static. **Never store a sender on a note** — the
whole point is anonymous.
