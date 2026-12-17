import { useEffect } from "react";
import { SPEEDS, type Playback } from "./types";

const descendingSpeeds = [...SPEEDS].reverse();

export function useKeyboardShortcuts(playback: Playback, { enabled }: { enabled: boolean }): void {
  const { toggle, stepBack, stepForward, reset, seek, setSpeed, speed } = playback;

  useEffect(() => {
    if (!enabled) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : document.activeElement;
      if (target?.closest("input, select, textarea") || (target instanceof HTMLElement && target.isContentEditable)) return;

      switch (event.key) {
        case " ":
          if (target?.closest("button, [role='button']")) return;
          toggle();
          break;
        case "ArrowLeft": stepBack(); break;
        case "ArrowRight": stepForward(); break;
        case "Home": reset(); break;
        case "End": seek(Infinity); break;
        case "+":
        case "=":
          setSpeed(SPEEDS.find((preset) => preset > speed) ?? SPEEDS[SPEEDS.length - 1]);
          break;
        case "-":
          setSpeed(descendingSpeeds.find((preset) => preset < speed) ?? SPEEDS[0]);
          break;
        default: return;
      }
      event.preventDefault();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, toggle, stepBack, stepForward, reset, seek, setSpeed, speed]);
}
