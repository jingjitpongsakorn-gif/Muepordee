import { useEffect, useState } from "preact/hooks";
import { COPY, type Lang } from "./copy.ts";
import { formatCountdown } from "./timer.ts";

type TimerPhase = "idle" | "running" | "paused" | "done";
type TimerKind = "prep" | "cook";

interface Props {
  prepMinutes: number;
  cookMinutes: number;
  lang: Lang;
}

/**
 * A countdown for the recipe's prep and cook times. Pure formatting logic
 * lives in timer.ts; this component only ticks and renders.
 */
export function RecipeTimer({ prepMinutes, cookMinutes, lang }: Props) {
  const t = COPY[lang];
  const [kind, setKind] = useState<TimerKind | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [phase, setPhase] = useState<TimerPhase>("idle");

  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === "running" && remaining === 0) {
      setPhase("done");
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(200);
    }
  }, [remaining, phase]);

  const start = (k: TimerKind) => {
    const mins = k === "prep" ? prepMinutes : cookMinutes;
    if (mins <= 0) return;
    setKind(k);
    setRemaining(Math.round(mins * 60));
    setPhase("running");
  };

  const reset = () => {
    setKind(null);
    setRemaining(0);
    setPhase("idle");
  };

  const kindLabel = kind === "prep" ? t.timerPrep : t.timerCook;

  return (
    <section class="timer">
      <h3>{t.timerTitle}</h3>
      {phase === "idle" ? (
        <div class="actions">
          {prepMinutes > 0 && (
            <button type="button" class="btn ghost" onClick={() => start("prep")}>
              {t.timerPrep} {prepMinutes} {t.minutesUnit}
            </button>
          )}
          {cookMinutes > 0 && (
            <button type="button" class="btn ghost" onClick={() => start("cook")}>
              {t.timerCook} {cookMinutes} {t.minutesUnit}
            </button>
          )}
        </div>
      ) : (
        <div class="timer-active">
          <div class="timer-top">
            <span class="timer-kind">{kindLabel}</span>
            <span class="timer-clock" role="timer" aria-live="polite">
              {formatCountdown(remaining)}
            </span>
          </div>
          {phase === "done" && <p class="timer-done">{t.timerDone}</p>}
          <div class="actions">
            {phase !== "done" && (
              <button type="button" class="btn ghost" onClick={() => setPhase(phase === "running" ? "paused" : "running")}>
                {phase === "running" ? t.timerPause : t.timerResume}
              </button>
            )}
            <button type="button" class="btn ghost" onClick={reset}>
              {t.timerReset}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
