import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
} from "lucide-react";
import { jsPDF } from "jspdf";
import { BRUNDAM_RECIPIENT, SHARED_RECIPIENT, titleCase, type Note } from "@/config";
import { cn } from "@/lib/cn";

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

async function downloadCard(note: Note, user: string, index: number) {
  const W = 1080;
  const H = 1350;
  const letterhead = new Image();
  letterhead.src = "/letterhead.png";
  await new Promise<void>((resolve) => {
    letterhead.onload = () => resolve();
    letterhead.onerror = () => resolve();
  });

  const words = note.message.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  const tempCanvas = document.createElement("canvas");
  const tempContext = tempCanvas.getContext("2d");
  if (!tempContext) return;
  tempContext.font = "46px Caveat, cursive";
  words.forEach((w) => {
    const test = line ? `${line} ${w}` : w;
    if (tempContext.measureText(test).width > W - 240 && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);

  const firstPageLines = 12;
  const continuationLines = 16;
  const pageLineGroups: string[][] = [];
  if (lines.length === 0) {
    pageLineGroups.push([]);
  } else {
    pageLineGroups.push(lines.slice(0, firstPageLines));
    let offset = firstPageLines;
    while (offset < lines.length) {
      pageLineGroups.push(lines.slice(offset, offset + continuationLines));
      offset += continuationLines;
    }
  }

  const dateStr = new Intl.DateTimeFormat(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(note.createdAt));
  const displayName =
    note.recipientName === SHARED_RECIPIENT
      ? "Yappers — Group Letter"
      : note.recipientName === BRUNDAM_RECIPIENT
        ? "Brundam — Group Letter"
        : titleCase(user);

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "px",
    format: [W, H],
  });

  pageLineGroups.forEach((pageLines, pageIndex) => {
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    if (letterhead.complete && letterhead.naturalWidth) {
      ctx.drawImage(letterhead, 0, 0, W, H);
    } else {
      ctx.fillStyle = "#FFFDF7";
      ctx.fillRect(0, 0, W, H);
    }

    ctx.textAlign = "left";
    ctx.fillStyle = "#7A1E2B";
    ctx.font = "700 54px Caveat, cursive";
    if (pageIndex === 0) {
      ctx.fillText(`Dear ${displayName},`, 120, 470);
    } else {
      ctx.fillText("Dear " + displayName + ",", 120, 360);
    }

    ctx.font = "46px Caveat, cursive";
    ctx.fillStyle = "#211A17";
    const startY = pageIndex === 0 ? 550 : 430;
    pageLines.forEach((text, lineIndex) => {
      ctx.fillText(text, 120, startY + lineIndex * 58);
    });

    if (pageIndex === pageLineGroups.length - 1) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#7C7468";
      ctx.font = "700 38px Caveat, cursive";
      ctx.fillText("— Anonymous", 120, 1190);
      ctx.font = "700 22px Inter, sans-serif";
      ctx.fillText(dateStr.toUpperCase(), 120, 1235);
    }

    if (pageIndex > 0) {
      pdf.addPage([W, H], "portrait");
    }
    pdf.addImage(cv.toDataURL("image/png"), "PNG", 0, 0, W, H);
  });

  pdf.save(`chaotic-thanksgiving-letter-${index + 1}.pdf`);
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
            <div className="letterhead-page letter-in">
              <div className="letterhead-content">
                {(note.recipientName === SHARED_RECIPIENT ||
                  note.recipientName === BRUNDAM_RECIPIENT) && (
                  <div className="mb-2 inline-flex rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-accent">
                    To: {note.recipientName === SHARED_RECIPIENT
                      ? "Yappers"
                      : "Brundam"} (Group Letter)
                  </div>
                )}
                <div className="font-hand text-[28px] font-bold leading-tight text-accent">
                  Dear {displayName},
                </div>
                <p className="font-hand mt-2 max-h-[270px] overflow-y-auto whitespace-pre-wrap break-words text-[22px] leading-[29px] text-ink">
                  {note.message}
                </p>
                <div className="font-hand mt-3 text-[17px] leading-snug text-muted">
                  — Anonymous
                  <br />
                  <span className="text-[13px]">{dateStr}</span>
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
                  void downloadCard(note, user, index);
                  onSaved();
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-white/90 px-3 py-3 text-sm font-semibold text-ink shadow"
              >
                <Download size={16} /> Download / Save PDF
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
