import { useEffect, useState } from "preact/hooks";
import { COPY, type Lang } from "./copy.ts";
import {
  createCountdown,
  formatClock,
  pauseCountdown,
  remainingAt,
  resetCountdown,
  startCountdown,
  tickCountdown,
  type Countdown,
} from "./countdown.ts";

interface Props {
  /** Length of this step in minutes (from the recipe). */
  minutes: number;
  /** Shown above the clock, for example "Cook timer". */
  label: string;
  lang: Lang;
}

/** One countdown with start / pause / reset. Tells the cook when time is up (text + vibration). */
export function RecipeTimer({ minutes, label, lang }: Props) {
  const t = COPY[lang];
  const [countdown, setCountdown] = useState<Countdown>(() => createCountdown(minutes));
  const [now, setNow] = useState(() => Date.now());

  // A new recipe (or a new time) means a fresh timer.
  useEffect(() => setCountdown(createCountdown(minutes)), [minutes]);

  // Check the clock 4 times a second while running. Time comes from Date.now(), so a sleeping tab catches up.
  const running = countdown.status === "running";
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const at = Date.now();
      setNow(at);
      setCountdown((c) => tickCountdown(c, at));
    }, 250);
    return () => clearInterval(id);
  }, [running]);

  const done = countdown.status === "done";
  useEffect(() => {
    if (done && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([200, 100, 200]);
    }
  }, [done]);

  if (countdown.totalMs <= 0) return null;

  const toggleLabel = running ? t.timerPause : countdown.status === "paused" ? t.timerResume : t.timerStart;
  const onToggle = () => {
    const at = Date.now();
    setNow(at);
    setCountdown((c) => (c.status === "running" ? pauseCountdown(c, at) : startCountdown(c, at)));
  };

  return (
    <div class="timer" data-status={countdown.status}>
      <span class="timer-label">{label}</span>
      <span class="timer-clock" role="timer" aria-label={label}>
        {formatClock(remainingAt(countdown, now))}
      </span>
      <div class="actions">
        {!done && (
          <button type="button" class="btn ghost" onClick={onToggle}>
            {toggleLabel}
          </button>
        )}
        <button
          type="button"
          class="btn ghost"
          disabled={countdown.status === "idle"}
          onClick={() => setCountdown((c) => resetCountdown(c))}
        >
          {t.timerReset}
        </button>
      </div>
      <p class="timer-done" role="status">
        {done ? t.timerDone : ""}
      </p>
    </div>
  );
}
