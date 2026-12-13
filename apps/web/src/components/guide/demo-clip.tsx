"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BadgeCheck,
  Lock,
  MapPin,
  Pause,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DEMO_VIDEOS, type DemoId } from "@/lib/guide";

/**
 * A short looping demo of one feature, played like a video (scrubber, pause).
 * Uses a real recording from DEMO_VIDEOS when there is one; otherwise plays an
 * animated mock of the screen, drawn with the app's own components' look.
 */
export function DemoClip({
  id,
  className,
  autoPlay = true,
}: {
  id: DemoId;
  className?: string;
  autoPlay?: boolean;
}) {
  const video = DEMO_VIDEOS[id];
  return (
    <div
      className={cn(
        "relative mx-auto aspect-[9/14] w-full max-w-[240px] overflow-hidden rounded-[28px] bg-neutral-950 ring-1 ring-white/10 light:bg-neutral-50 light:ring-black/10",
        className,
      )}
    >
      {video ? (
        <VideoClip src={video} autoPlay={autoPlay} />
      ) : (
        <MockClip frames={FRAMES[id]} autoPlay={autoPlay} />
      )}
    </div>
  );
}

function VideoClip({ src, autoPlay }: { src: string; autoPlay: boolean }) {
  return (
    <video
      src={src}
      className="h-full w-full object-cover"
      autoPlay={autoPlay}
      muted
      loop
      playsInline
      controls={false}
      aria-label="Feature demo"
    />
  );
}

const FRAME_MS = 1700;

function MockClip({
  frames,
  autoPlay,
}: {
  frames: Frame[];
  autoPlay: boolean;
}) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (reduced.current) setPlaying(false);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(
      () => setI((n) => (n + 1) % frames.length),
      frames[i]!.ms ?? FRAME_MS,
    );
    return () => clearTimeout(t);
  }, [i, playing, frames]);

  const frame = frames[i]!;

  return (
    <>
      <div className="absolute inset-0 flex flex-col px-3.5 pb-9 pt-4">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative flex flex-1 flex-col"
          >
            {frame.node}
            {frame.tap && <TapDot x={frame.tap[0]} y={frame.tap[1]} />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Scrubber: one segment per frame, like a story / short video */}
      <div className="absolute inset-x-3 bottom-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pause demo" : "Play demo"}
          className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-white light:bg-black/[0.06] light:text-neutral-900"
        >
          {playing ? (
            <Pause className="h-3 w-3" fill="currentColor" />
          ) : (
            <Play className="h-3 w-3" fill="currentColor" />
          )}
        </button>
        <div className="flex flex-1 gap-1">
          {frames.map((f, n) => (
            <button
              key={n}
              type="button"
              aria-label={`Step ${n + 1}`}
              onClick={() => setI(n)}
              className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-white/15 light:bg-black/[0.09]"
            >
              {n < i && <span className="absolute inset-0 bg-white/80 light:bg-neutral-900/80" />}
              {n === i && (
                <motion.span
                  key={`${i}-${playing}`}
                  className="absolute inset-y-0 left-0 bg-white/80 light:bg-neutral-900/80"
                  initial={{ width: playing ? "0%" : "100%" }}
                  animate={{ width: "100%" }}
                  transition={{
                    duration: playing ? (f.ms ?? FRAME_MS) / 1000 : 0,
                    ease: "linear",
                  }}
                />
              )}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/** A finger tap: ring that pulses once at x%, y% of the screen. */
function TapDot({ x, y }: { x: number; y: number }) {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/30 ring-2 ring-white/70 light:bg-black/[0.18] light:ring-black/20"
      style={{ left: `${x}%`, top: `${y}%` }}
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: [0.4, 1, 0.85], opacity: [0, 1, 0] }}
      transition={{ duration: 0.9, delay: 0.7, times: [0, 0.4, 1] }}
    />
  );
}

// ── Mock screen pieces ───────────────────────────────────────────────────

interface Frame {
  node: ReactNode;
  /** Tap position in % of the screen, shown near the end of the frame. */
  tap?: [number, number];
  ms?: number;
}

const Label = ({ children }: { children: ReactNode }) => (
  <p className="text-[9px] font-medium uppercase tracking-[0.06em] text-neutral-500">
    {children}
  </p>
);
const Title = ({ children }: { children: ReactNode }) => (
  <p className="text-[15px] font-semibold leading-tight tracking-[-0.01em] text-white light:text-neutral-900">
    {children}
  </p>
);
const Card = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      "rounded-2xl bg-neutral-900 p-2.5 ring-1 ring-white/[0.06] light:bg-white light:ring-black/[0.06]",
      className,
    )}
  >
    {children}
  </div>
);
const Btn = ({ children, ghost }: { children: ReactNode; ghost?: boolean }) => (
  <div
    className={cn(
      "mt-auto rounded-xl py-2 text-center text-[11px] font-semibold",
      ghost
        ? "bg-neutral-900 text-white ring-1 ring-white/10 light:bg-white light:text-neutral-900 light:ring-black/10"
        : "bg-brand-600 text-white",
    )}
  >
    {children}
  </div>
);
const Chip = ({ children, on }: { children: ReactNode; on?: boolean }) => (
  <span
    className={cn(
      "rounded-full px-2 py-1 text-[9.5px] font-medium",
      on
        ? "bg-white text-black light:bg-neutral-900 light:text-white"
        : "bg-neutral-900 text-neutral-300 ring-1 ring-white/10 light:bg-white light:text-neutral-700 light:ring-black/10",
    )}
  >
    {children}
  </span>
);
const Steps = ({ n, of }: { n: number; of: number }) => (
  <div className="mb-2 flex gap-1">
    {Array.from({ length: of }, (_, k) => (
      <span
        key={k}
        className={cn(
          "h-[3px] flex-1 rounded-full",
          k < n ? "bg-white light:bg-neutral-900" : "bg-white/15 light:bg-black/[0.09]",
        )}
      />
    ))}
  </div>
);
const Typing = ({ text }: { text: string }) => (
  <motion.span
    className="inline-block overflow-hidden whitespace-nowrap align-bottom"
    initial={{ width: 0 }}
    animate={{ width: "100%" }}
    transition={{ duration: 1, ease: "linear" }}
  >
    {text}
  </motion.span>
);
const Bubble = ({ children, me }: { children: ReactNode; me?: boolean }) => (
  <motion.div
    initial={{ opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    className={cn(
      "max-w-[85%] rounded-2xl px-2.5 py-1.5 text-[10.5px] leading-snug",
      me
        ? "ml-auto bg-brand-600 text-white"
        : "bg-neutral-900 text-neutral-100 light:bg-white light:text-neutral-900",
    )}
  >
    {children}
  </motion.div>
);
const Fine = ({ children }: { children: ReactNode }) => (
  <p className="mt-1.5 px-1 text-[8.5px] leading-snug text-neutral-500">
    {children}
  </p>
);

const FRAMES: Record<DemoId, Frame[]> = {
  post: [
    {
      tap: [50, 46],
      node: (
        <>
          <Steps n={1} of={4} />
          <Title>What do you need?</Title>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Chip>Legal</Chip>
            <Chip on>Education</Chip>
            <Chip>Health</Chip>
            <Chip>Beauty</Chip>
            <Chip>Travel</Chip>
          </div>
        </>
      ),
    },
    {
      node: (
        <>
          <Steps n={2} of={4} />
          <Title>Describe it</Title>
          <Card className="mt-3 text-[11px] text-neutral-200 light:text-neutral-800">
            <Typing text="Home tutor, Class 10 Maths" />
          </Card>
          <Label>
            <span className="mt-3 block">Budget</span>
          </Label>
          <Card className="mt-1 text-[13px] font-semibold text-white light:text-neutral-900">
            ₹8,000
          </Card>
        </>
      ),
    },
    {
      tap: [70, 52],
      node: (
        <>
          <Steps n={3} of={4} />
          <Title>Response spots</Title>
          <p className="mt-1 text-[10px] text-neutral-400 light:text-neutral-500">
            How many providers can reply
          </p>
          <div className="mt-3 flex gap-1.5">
            <Chip>1</Chip>
            <Chip>2</Chip>
            <Chip on>3</Chip>
            <Chip>5</Chip>
          </div>
        </>
      ),
    },
    {
      tap: [50, 88],
      node: (
        <>
          <Steps n={4} of={4} />
          <Title>Review and post</Title>
          <Card className="mt-3">
            <p className="text-[11px] text-white light:text-neutral-900">Home tutor, Class 10 Maths</p>
            <p className="mt-1 text-[10px] font-semibold text-white light:text-neutral-900">
              ₹8,000 · 3 spots
            </p>
          </Card>
          <Card className="mt-2 flex items-center justify-between">
            <span className="text-[10.5px] text-white light:text-neutral-900">Post anonymously</span>
            <span className="h-3.5 w-6 rounded-full bg-emerald-500" />
          </Card>
          <Fine>Your name is shown only to providers who take a spot.</Fine>
          <Btn>Post request · 10 credits</Btn>
        </>
      ),
    },
  ],
  respond: [
    {
      tap: [50, 30],
      node: (
        <>
          <Label>Near you</Label>
          <Card className="mt-2">
            <p className="text-[11px] font-medium text-white light:text-neutral-900">
              Home tutor, Class 10 Maths
            </p>
            <p className="mt-1 text-[9.5px] text-neutral-400 light:text-neutral-500">
              ₹8,000 · Noida · 0 of 3 spots
            </p>
          </Card>
          <Card className="mt-2 opacity-60">
            <p className="text-[11px] font-medium text-white light:text-neutral-900">
              Logo for a bakery
            </p>
            <p className="mt-1 text-[9.5px] text-neutral-400 light:text-neutral-500">
              ₹2,500 · Online · 1 of 5 spots
            </p>
          </Card>
        </>
      ),
    },
    {
      tap: [50, 88],
      node: (
        <>
          <Title>Home tutor, Class 10 Maths</Title>
          <p className="mt-1 text-[10px] text-neutral-400 light:text-neutral-500">
            ₹8,000 · Noida · 4d left
          </p>
          <Card className="mt-3 flex items-center gap-2">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-neutral-800 text-[9px] text-white light:bg-neutral-100 light:text-neutral-900">
              A
            </span>
            <span className="text-[10.5px] text-white light:text-neutral-900">Anonymous</span>
            <span className="ml-auto text-[9px] text-neutral-400 light:text-neutral-500">0 of 3</span>
          </Card>
          <Fine>Verify providers yourself before you hire.</Fine>
          <Btn>Take a response spot · 40 credits</Btn>
        </>
      ),
    },
    {
      node: (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <motion.span
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-400"
          >
            <BadgeCheck className="h-6 w-6" />
          </motion.span>
          <Title>
            <span className="mt-3 block">Spot taken</span>
          </Title>
          <p className="mt-1 text-[10px] text-neutral-400 light:text-neutral-500">
            1 of 3 spots · chat opened
          </p>
        </div>
      ),
    },
  ],
  concierge: [
    {
      node: (
        <>
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-brand-400" />
            <Title>Ask xivago</Title>
          </div>
          <Card className="mt-3 text-[11px] text-neutral-200 light:text-neutral-800">
            <Typing text="mujhe Noida mein maths tutor chahiye" />
          </Card>
        </>
      ),
    },
    {
      ms: 2200,
      node: (
        <>
          <Bubble me>mujhe Noida mein maths tutor chahiye</Bubble>
          <div className="mt-2 space-y-1.5">
            <Bubble>Found 3 tutors near Noida:</Bubble>
            {["Priya S. · 4.9 ★ · 2 km", "Rahul M. · 4.7 ★ · 5 km"].map(
              (t, k) => (
                <motion.div
                  key={t}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + k * 0.25 }}
                >
                  <Card className="py-2 text-[10px] text-white light:text-neutral-900">{t}</Card>
                </motion.div>
              ),
            )}
          </div>
        </>
      ),
    },
    {
      tap: [50, 88],
      node: (
        <>
          <Bubble>Or I can post a request for you:</Bubble>
          <Card className="mt-2">
            <Label>Draft request</Label>
            <p className="mt-1 text-[11px] text-white light:text-neutral-900">
              Maths tutor for Class 10, Noida
            </p>
            <p className="mt-1 text-[10px] font-semibold text-white light:text-neutral-900">
              ₹8,000 · 3 spots
            </p>
          </Card>
          <Btn>Looks good, post it</Btn>
        </>
      ),
    },
  ],
  chat: [
    {
      node: (
        <>
          <div className="flex items-center gap-2 border-b border-white/[0.06] pb-2 light:border-black/[0.06]">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-900 text-[9px] text-emerald-300">
              PS
            </span>
            <span className="text-[11px] font-medium text-white light:text-neutral-900">
              Priya Sharma
            </span>
          </div>
          <Fine>Never pay advance fees outside xivago or share OTPs.</Fine>
          <div className="mt-2 space-y-1.5">
            <Bubble>Hi! I&apos;ve taken a spot on your request.</Bubble>
          </div>
        </>
      ),
    },
    {
      node: (
        <>
          <div className="flex items-center gap-2 border-b border-white/[0.06] pb-2 light:border-black/[0.06]">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-900 text-[9px] text-emerald-300">
              PS
            </span>
            <span className="text-[11px] font-medium text-white light:text-neutral-900">
              Priya Sharma
            </span>
          </div>
          <div className="mt-3 space-y-1.5">
            <Bubble>Hi! I&apos;ve taken a spot on your request.</Bubble>
            <Bubble me>Great. Weekday evenings work?</Bubble>
            <Bubble>Yes, 6–7 pm, ₹8,000 a month.</Bubble>
          </div>
          <div className="mt-auto flex items-center gap-1.5">
            <div className="flex-1 rounded-full bg-neutral-900 px-2.5 py-1.5 text-[10px] text-neutral-500 light:bg-white">
              Message
            </div>
            <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-600 text-white">
              <Send className="h-3 w-3" />
            </span>
          </div>
        </>
      ),
    },
  ],
  verify: [
    {
      tap: [50, 88],
      node: (
        <>
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <Title>
            <span className="mt-2 block">Verify with DigiLocker</span>
          </Title>
          <Card className="mt-3 space-y-1.5 text-[10px] text-neutral-300 light:text-neutral-700">
            <p>1 · Sign in with your Aadhaar-linked mobile</p>
            <p>2 · Allow xivago to confirm name and age</p>
            <p>3 · Come back verified</p>
          </Card>
          <Fine>We never store your ID documents.</Fine>
          <Btn>Continue to DigiLocker</Btn>
        </>
      ),
    },
    {
      node: (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-indigo-900 text-[13px] font-semibold text-white">
            AT
          </span>
          <div className="mt-2 flex items-center gap-1">
            <Title>Ashish Tyagi</Title>
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.4, type: "spring" }}
            >
              <BadgeCheck className="h-4 w-4 text-brand-400" />
            </motion.span>
          </div>
          <p className="mt-1 text-[10px] text-neutral-400 light:text-neutral-500">ID verified</p>
        </div>
      ),
    },
  ],
  credits: [
    {
      tap: [74, 40],
      node: (
        <>
          <Title>Add credits</Title>
          <p className="mt-1 text-[10px] text-neutral-400 light:text-neutral-500">1 credit = ₹1</p>
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {["50", "100", "250", "500"].map((c) => (
              <Card
                key={c}
                className={cn("py-2", c === "100" && "ring-brand-400")}
              >
                <p className="text-[11px] font-semibold text-white light:text-neutral-900">{c}</p>
                <p className="text-[9px] text-neutral-400 light:text-neutral-500">₹{c}</p>
              </Card>
            ))}
          </div>
          <Btn>Pay ₹100</Btn>
        </>
      ),
    },
    {
      node: (
        <>
          <Title>Ways to use credits</Title>
          <Card className="mt-3 space-y-2 text-[10.5px] text-neutral-200 light:text-neutral-800">
            <p className="flex justify-between">
              <span>Post a request</span>
              <span className="text-neutral-400 light:text-neutral-500">10</span>
            </p>
            <p className="flex justify-between">
              <span>Take a response spot</span>
              <span className="text-neutral-400 light:text-neutral-500">40</span>
            </p>
            <p className="flex justify-between">
              <span>Boost a post</span>
              <span className="text-neutral-400 light:text-neutral-500">varies</span>
            </p>
          </Card>
          <Label>
            <span className="mt-3 block">Free credits</span>
          </Label>
          <Card className="mt-1 space-y-2 text-[10.5px] text-neutral-200 light:text-neutral-800">
            <p className="flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-amber-400" />
              Spin & Win every 2 weeks
            </p>
            <p className="flex items-center gap-1.5">
              <Lock className="h-3 w-3 text-neutral-400 light:text-neutral-500" />
              Refer a friend: 300 for you
            </p>
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3 w-3 text-neutral-400 light:text-neutral-500" />
              Welcome bonus
            </p>
          </Card>
        </>
      ),
    },
  ],
};
