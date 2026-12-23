import { useEffect, useRef, useState } from "react";
import { KeyRound, Mail, Moon } from "lucide-react";
import { cn } from "@/lib/cn";

interface MailboxProps {
  unlocked: boolean;
  user: string;
  letterCount: number;
  onTap: () => void;
}

/** The Chaotic Post Box — burgundy mailbox, chain + padlock when locked. */
export default function Mailbox({ unlocked, user, letterCount, onTap }: MailboxProps) {
  const [wobbling, setWobbling] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [flagPop, setFlagPop] = useState(false);
  const prevUnlocked = useRef(unlocked);
  const hasMail = letterCount > 0;

  useEffect(() => {
    if (unlocked && !prevUnlocked.current) {
      setFlagPop(true);
      const t = setTimeout(() => setFlagPop(false), 700);
      return () => clearTimeout(t);
    }
    prevUnlocked.current = unlocked;
  }, [unlocked]);

  const handleTap = () => {
    if (!unlocked) {
      setWobbling(false);
      setShaking(false);
      requestAnimationFrame(() => {
        setWobbling(true);
        setShaking(true);
      });
    }
    onTap();
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Your post box"
      className={cn("mailbox-wrap cursor-pointer", wobbling && "wobbling")}
      onClick={handleTap}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleTap();
        }
      }}
    >
      {unlocked && hasMail && (
        <div className="mb-count">
          You've got {letterCount} letter{letterCount === 1 ? "" : "s"} in your box!
        </div>
      )}

      <div className={cn("mb-flag", unlocked && hasMail && "up")}>
        <div className="pole" />
        <div
          className={cn("flag-panel", flagPop && hasMail && "animate-bounce")}
        >
          <Mail size={17} strokeWidth={2.4} />
        </div>
      </div>

      <div className="mb-body">
        <div className="mb-interior">
          <Moon size={30} strokeWidth={1.6} />
        </div>
        <div className={cn("mb-door", unlocked && "open")}>
          <div className="mb-slot" />
          <div className="mb-plate" style={{ marginTop: 44 }}>
            <small>FOR</small>
            {user}
          </div>
          <div
            className="text-[11px] font-bold tracking-[0.2em]"
            style={{ color: "rgba(255,240,211,0.8)" }}
          >
            CHAOTIC DELIVERY CO.
          </div>
        </div>
      </div>

      {!unlocked && (
        <>
          <div className="mb-chain">
            <div className="chain-bar c1" />
            <div className="chain-bar c2" />
          </div>
          <div className={cn("padlock", shaking && "shaking")}>
            <div className="shackle" />
            <div className="lbody">
              <KeyRound size={24} strokeWidth={2.2} />
            </div>
          </div>
        </>
      )}

      <div className="mb-post" />
      <div className="mb-base" />
    </div>
  );
}
