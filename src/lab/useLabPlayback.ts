import { useEffect, useState } from "react";
import { usePlayback } from "./player";

export const LAB_SPEEDS = [
  { value: "1", label: "Slow", title: "1 step per second" },
  { value: "2", label: "Normal", title: "2 steps per second" },
  { value: "8", label: "Fast", title: "8 steps per second" },
  { value: "32", label: "Very fast", title: "32 steps per second" },
] as const;

/** Each view owns a clock. Only the visible view responds to keyboard shortcuts. */
export function useLabPlayback(length: number, run: string | object, active = true, editing = false, initialSpeed = 2) {
  const clock = usePlayback(length, { initialSpeed });
  const [previous, setPrevious] = useState(run);
  if (previous !== run) {
    setPrevious(run);
    clock.reset();
  }

  const { pause } = clock;
  useEffect(() => {
    if (!active || editing) pause();
  }, [active, editing, pause]);

  const { toggle, stepBack, stepForward, seek, reset, setSpeed, speed } = clock;
  useEffect(() => {
    if (!active || length < 2) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.shiftKey && event.key !== "+") return;
      const target = event.target instanceof Element ? event.target : document.activeElement;
      if (target?.closest("input, textarea, select, #lab-settings") || (target instanceof HTMLElement && target.isContentEditable)) return;

      switch (event.key) {
        case " ":
          if (target?.closest("button, [role='button'], a[href]")) return;
          toggle();
          break;
        case "ArrowLeft": stepBack(); break;
        case "ArrowRight": stepForward(); break;
        case "Home": reset(); break;
        case "End": seek(Infinity); break;
        case "+":
        case "=":
        case "-": {
          const index = LAB_SPEEDS.findIndex(({ value }) => Number(value) === speed);
          const next = Math.max(0, Math.min(LAB_SPEEDS.length - 1, index + (event.key === "-" ? -1 : 1)));
          setSpeed(Number(LAB_SPEEDS[next].value));
          break;
        }
        default: return;
      }
      event.preventDefault();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, length, toggle, stepBack, stepForward, seek, reset, setSpeed, speed]);

  return clock;
}
