import {
  CakeSlice,
  Coffee,
  Feather,
  Leaf,
  Mail,
  Stamp,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { BRUNDAM_RECIPIENT, SHARED_RECIPIENT, STAMPS, titleCase, type Note } from "@/config";
import { cn } from "@/lib/cn";

const STAMP_ICONS: LucideIcon[] = [Feather, CakeSlice, Coffee, Leaf, Tag, Stamp];
const TILTS = [-1.4, 1.1, -0.7, 1.5, -1.1, 0.6];

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

interface EnvelopeCardProps {
  note: Note;
  user: string;
  index: number;
  unread: boolean;
  onOpen: () => void;
}

export default function EnvelopeCard({ note, user, index, unread, onOpen }: EnvelopeCardProps) {
  const stampIdx = note.stamp ?? (hashStr(note.id) % STAMPS.length);
  const StampIcon = STAMP_ICONS[stampIdx % STAMP_ICONS.length];
  const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(
    new Date(note.createdAt),
  );
  const displayName = titleCase(user);

  return (
    <button
      type="button"
      className={cn("mail-env", unread && "unread")}
      style={{ transform: `rotate(${TILTS[index % TILTS.length]}deg)` }}
      onClick={onOpen}
      aria-label={`Open letter ${index + 1}`}
    >
      {unread && <span className="new-badge">NEW</span>}
      <span className="flap-line" />
      <span className="postmark">
        <span className="pm-ring block">
          FROM: {note.senderName ? note.senderName : "UNKNOWN"}
          <br />
          {note.recipientName === SHARED_RECIPIENT
            ? "YAPPERS — GROUP"
            : note.recipientName === BRUNDAM_RECIPIENT
              ? "BRUNDAM — GROUP"
              : "YAPPER"}
          <br />• THANKSGIVING •
        </span>
      </span>
      <span className="stamp">
        <StampIcon size={26} strokeWidth={1.8} />
        <span className="st">{STAMPS[stampIdx % STAMPS.length].label}</span>
      </span>
      <span className="to-line">
        <span className="to-sm">TO:</span>
        <br />
        <span className="to-name">{displayName}</span>
      </span>
      <span className="env-date">{date}</span>
      <span className="wax">
        <Mail size={18} strokeWidth={2.2} />
      </span>
      <span className="tap-hint">{unread ? "tap to open" : "opened ✓"}</span>
    </button>
  );
}
