import { useEffect, useState } from "react";
import {
  CakeSlice,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Download,
  Feather,
  Leaf,
  Mail,
  Stamp,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { STAMPS, titleCase, type Note } from "@/config";
import { cn } from "@/lib/cn";

const STAMP_ICONS: LucideIcon[] = [Feather, CakeSlice, Coffee, Leaf, Tag, Stamp];

interface LetterViewerProps {
  note: Note;
  user: string;
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onSaved: () => void;
}

function downloadCard(note: Note, user: string, index: number, stampEmoji: string) {
  const W = 1080;
  const H = 1350;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const stamp = STAMPS[note.stamp % STAMPS.length];

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#FFFDF7");
  grad.addColorStop(1, "#F7ECD4");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#7A1E2B";
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.strokeStyle = "rgba(122,30,43,.45)";
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.strokeRect(58, 58, W - 116, H - 116);
  ctx.setLineDash([]);

  /* stamp */
  ctx.save();
  ctx.translate(W - 180, 150);
  ctx.rotate(0.09);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(-62, -72, 124, 144);
  ctx.strokeStyle = "#C9A86A";
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(-62, -72, 124, 144);
  ctx.setLineDash([]);
  ctx.font = "76px serif";
  ctx.textAlign = "center";
  ctx.fillText(stampEmoji, 0, 18);
  ctx.font = "800 19px Inter, sans-serif";
  ctx.fillStyle = "#7C7468";
  ctx.fillText(stamp.label, 0, 52);
  ctx.restore();

  /* postmark */
  ctx.save();
  ctx.translate(185, 165);
  ctx.rotate(-0.14);
  ctx.strokeStyle = "rgba(122,30,43,.75)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(122,30,43,.85)";
  ctx.font = "800 20px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("FROM: UNKNOWN", 0, -12);
  ctx.fillText("YAPPER", 0, 14);
  ctx.font = "800 16px Inter, sans-serif";
  ctx.fillText("• THANKSGIVING •", 0, 40);
  ctx.restore();

  const displayName = titleCase(user);
  ctx.textAlign = "left";
  ctx.fillStyle = "#7A1E2B";
  ctx.font = "700 74px Caveat, cursive";
  ctx.fillText(`Dear ${displayName},`, 110, 330);

  ctx.font = "64px Caveat, cursive";
  ctx.fillStyle = "#211A17";
  const words = note.message.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  words.forEach((w) => {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > W - 220 && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);
  lines.slice(0, 11).forEach((l, i) => ctx.fillText(l, 110, 430 + i * 78));

  const footY = H - 210;
  /* wax seal */
  ctx.save();
  ctx.translate(W - 215, footY - 30);
  ctx.rotate(-0.14);
  ctx.fillStyle = "#7A1E2B";
  ctx.beginPath();
  ctx.arc(0, 0, 66, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.22)";
  ctx.beginPath();
  ctx.arc(-20, -22, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = "48px serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(stampEmoji, 0, 18);
  ctx.restore();

  ctx.textAlign = "left";
  ctx.fillStyle = "#7C7468";
  ctx.font = "700 52px Caveat, cursive";
  ctx.fillText("— an anonymous Chaotic Yapper", 110, footY - 60);
  ctx.font = "700 28px Inter, sans-serif";
  const dateStr = new Intl.DateTimeFormat(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(note.createdAt));
  ctx.fillText(
    `THE CHAOTIC THANKSGIVING • FT: CHAOTIC YAPPERS • ${dateStr.toUpperCase()}`,
    110,
    footY + 6,
  );

  const a = document.createElement("a");
  a.download = `chaotic-thanksgiving-letter-${index + 1}.png`;
  a.href = cv.toDataURL("image/png");
  a.click();
}

export default function LetterViewer({
  note,
  user,
  index,
  total,
  onPrev,
  onNext,
  onClose,
  onSaved,
}: LetterViewerProps) {
  const [stage, setStage] = useState<"opening" | "open">("opening");
  const StampIcon = STAMP_ICONS[note.stamp % STAMP_ICONS.length];
  const stampEmoji = ["🦃", "🥧", "☕", "🍂", "🏷️", "🍁"][note.stamp % STAMPS.length];
  const displayName = titleCase(user);
  const dateStr = new Intl.DateTimeFormat(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(note.createdAt));

  useEffect(() => {
    setStage("opening");
    const t = setTimeout(() => setStage("open"), 1150);
    return () => clearTimeout(t);
  }, [note.id]);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[430px] py-4">
        {stage === "opening" ? (
          <div>
            <div className="open-env" key={note.id}>
              <div className="obody" />
              <div className="oletter">Dear {displayName}…</div>
              <div className="oflap" />
            </div>
          </div>
        ) : (
          <div>
            <div className="stationery letter-in p-7">
              <div className="flex items-start justify-between gap-3">
                <div className="rotate-[-4deg] rounded-lg border-2 border-accent px-2.5 py-1.5 text-center text-[10px] font-extrabold leading-snug tracking-wide text-accent opacity-80">
                  FROM: UNKNOWN YAPPER
                  <br />• THANKSGIVING EDITION •
                </div>
                <div className="rotate-[4deg] border-2 border-dashed border-line bg-white p-1.5 text-accent">
                  <StampIcon size={30} strokeWidth={1.8} />
                </div>
              </div>

              <div className="font-hand mt-4 text-[32px] font-bold leading-tight text-accent">
                Dear {displayName},
              </div>
              <p className="font-hand min-h-[110px] whitespace-pre-wrap break-words text-[28px] leading-[36px] text-ink">
                {note.message}
              </p>

              <div className="mt-4 flex items-end justify-between gap-3">
                <div className="font-hand text-[22px] leading-snug text-muted">
                  — an anonymous Chaotic Yapper
                  <br />
                  <span className="text-[17px]">{dateStr}</span>
                </div>
                <div
                  className="flex h-[58px] w-[58px] flex-none rotate-[-8deg] items-center justify-center text-white shadow"
                  style={{
                    background: "#7A1E2B",
                    borderRadius: "46% 54% 52% 48% / 52% 46% 54% 48%",
                  }}
                >
                  <Mail size={26} strokeWidth={2} />
                </div>
              </div>
            </div>

            <p className="mt-3 text-center text-[13px] font-bold text-white/85">
              Letter {index + 1} of {total}
            </p>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={onPrev}
                disabled={index <= 0}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1 rounded-xl bg-white px-3 py-3 text-sm font-semibold text-accent shadow",
                  index <= 0 && "opacity-45",
                )}
              >
                <ChevronLeft size={16} /> Prev Letter
              </button>
              <button
                type="button"
                onClick={onNext}
                disabled={index >= total - 1}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1 rounded-xl bg-white px-3 py-3 text-sm font-semibold text-accent shadow",
                  index >= total - 1 && "opacity-45",
                )}
              >
                Next Letter <ChevronRight size={16} />
              </button>
            </div>

            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl bg-accent px-3 py-3 text-sm font-semibold text-white shadow"
              >
                Close &amp; Put Back in Box
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadCard(note, user, index, stampEmoji);
                  onSaved();
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-white/90 px-3 py-3 text-sm font-semibold text-ink shadow"
              >
                <Download size={16} /> Download / Save Card
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
