import { useEffect, useEffectEvent, useMemo, useReducer } from "react";
import { initialPlayback, playbackReducer } from "./playbackReducer";
import type { Playback, PlaybackControls } from "./types";

export { playbackReducer } from "./playbackReducer";

export function usePlayback(
  length: number,
  { initialSpeed, autoplay }: { initialSpeed?: number; autoplay?: boolean } = {},
): Playback {
  const frameCount = Number.isFinite(length) ? Math.max(0, Math.trunc(length)) : 0;
  const [state, dispatch] = useReducer(
    playbackReducer,
    frameCount,
    (count) => initialPlayback(count, initialSpeed, autoplay),
  );
  if (state.length !== frameCount) dispatch({ type: "setLength", length: frameCount });

  const { index, playing, speed } = state;
  const stepsForElapsedTime = useEffectEvent((elapsed: number) => elapsed * speed / 1000);
  useEffect(() => {
    function pauseWhenHidden() {
      if (document.hidden) dispatch({ type: "pause" });
    }

    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => document.removeEventListener("visibilitychange", pauseWhenHidden);
  }, []);

  useEffect(() => {
    if (!playing) return;
    if (document.hidden) {
      dispatch({ type: "pause" });
      return;
    }

    let previousTime = performance.now();
    let pendingSteps = 0;
    let requestId = requestAnimationFrame(tick);

    function tick(time: number) {
      const elapsed = Math.max(0, time - previousTime);
      pendingSteps += stepsForElapsedTime(elapsed);
      previousTime += elapsed;
      // Account for floating-point error when the elapsed time lands on an exact step.
      const steps = Math.floor(pendingSteps + 1e-9);
      if (steps > 0) {
        pendingSteps -= steps;
        dispatch({ type: "advance", steps });
      }
      requestId = requestAnimationFrame(tick);
    }

    return () => cancelAnimationFrame(requestId);
  }, [playing, frameCount]);

  const controls = useMemo<PlaybackControls>(() => ({
    play: () => dispatch({ type: "play" }),
    pause: () => dispatch({ type: "pause" }),
    toggle: () => dispatch({ type: "toggle" }),
    stepForward: () => dispatch({ type: "stepForward" }),
    stepBack: () => dispatch({ type: "stepBack" }),
    seek: (index) => dispatch({ type: "seek", index }),
    reset: () => dispatch({ type: "reset" }),
    setSpeed: (speed) => dispatch({ type: "setSpeed", speed }),
  }), []);

  return { index, playing, speed, atEnd: index === Math.max(0, frameCount - 1), ...controls };
}
