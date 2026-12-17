import { useEffect, useRef } from "react";
import { Gauge, Pause, Play, Rabbit, RotateCcw, SkipForward, Snail, StepBack, StepForward } from "lucide-react";
import { Segmented } from "../ui/Segmented";
import type { Playback } from "./player/types";
import { LAB_SPEEDS } from "./useLabPlayback";

/** Colour category of an operation kind on the timeline strip. */
export type TickKind = "compare" | "write" | "pivot" | "structure";

const TICK_COLORS: Record<TickKind, string> = {
  compare: "#e9a92a",
  write: "#d4574a",
  pivot: "#3f9a63",
  structure: "#cfe0e4",
};

function Timeline({ ticks }: { ticks: TickKind[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const draw = () => {
      const ratio = window.devicePixelRatio || 1;
      const width = node.clientWidth;
      const height = node.clientHeight;
      node.width = Math.round(width * ratio);
      node.height = Math.round(height * ratio);
      const context = node.getContext("2d");
      if (!context || !ticks.length) return;
      context.scale(ratio, ratio);
      context.clearRect(0, 0, width, height);
      // One column per pixel; the most significant operation in the column wins (write > pivot > compare > structure).
      const rank: Record<TickKind, number> = { structure: 0, compare: 1, pivot: 2, write: 3 };
      const columns = Math.max(1, Math.floor(width));
      for (let column = 0; column < columns; column++) {
        const from = Math.floor((column / columns) * ticks.length);
        const to = Math.max(from + 1, Math.floor(((column + 1) / columns) * ticks.length));
        let best: TickKind = "structure";
        for (let i = from; i < to && i < ticks.length; i++) if (rank[ticks[i]] > rank[best]) best = ticks[i];
        context.fillStyle = TICK_COLORS[best];
        const tall = best === "write" ? 1 : best === "compare" ? 0.62 : best === "pivot" ? 0.85 : 0.3;
        context.fillRect(column, height * (1 - tall), 1, height * tall);
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ticks]);
  return <canvas ref={canvas} className="timeline-canvas" aria-hidden="true" />;
}

const SPEED_ICON: Record<string, React.ReactNode> = {
  "1": <Snail size={15} aria-hidden="true" />,
  "32": <Rabbit size={15} aria-hidden="true" />,
};

export function Transport({ playback, ticks, label = "Operation", pivotLabel = "pivot" }: {
  playback: Playback; ticks: TickKind[]; label?: string; pivotLabel?: string;
}) {
  const last = Math.max(0, ticks.length - 1);
  const playLabel = playback.playing ? "Pause" : playback.atEnd ? "Replay from the start" : "Play";
  return (
    <div className="transport">
      <div className="transport-buttons">
        <button type="button" className="icon-button" onClick={playback.reset} aria-label="Back to the start" title="Back to the start (Home)" disabled={playback.index === 0 && !playback.playing}>
          <RotateCcw size={18} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button" onClick={playback.stepBack} aria-label="Previous step" title="Previous step (←)" disabled={playback.index === 0}>
          <StepBack size={18} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button is-primary transport-play" onClick={playback.toggle}
          aria-label={playLabel} title={playLabel + " (Space)"}>
          {playback.playing ? <Pause size={24} fill="currentColor" aria-hidden="true" /> : <Play size={24} fill="currentColor" aria-hidden="true" />}
        </button>
        <button type="button" className="icon-button" onClick={playback.stepForward} aria-label="Next step" title="Next step (→)" disabled={playback.atEnd}>
          <StepForward size={18} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button" onClick={() => playback.seek(last)} aria-label="Jump to the end" title="Jump to the end (End)" disabled={playback.atEnd}>
          <SkipForward size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="transport-timeline">
        <div className="timeline-track">
          <Timeline ticks={ticks} />
          <div className="timeline-progress" style={{ width: `${last ? (playback.index / last) * 100 : 0}%` }} />
          <input type="range" className="timeline-input" min={0} max={last} value={playback.index}
            aria-label={`${label} timeline`} aria-valuetext={`${label} ${playback.index} of ${last}`}
            onChange={(event) => playback.seek(Number(event.target.value))} />
        </div>
        <div className="timeline-legend" aria-hidden="true">
          <span><i style={{ background: TICK_COLORS.compare }} />compare</span>
          {ticks.includes("write") && <span><i style={{ background: TICK_COLORS.write }} />move</span>}
          {ticks.includes("pivot") && <span><i style={{ background: TICK_COLORS.pivot }} />{pivotLabel}</span>}
          <span className="tabular timeline-count">{playback.index} / {last}</span>
        </div>
        <div className="transport-speed">
          <Segmented label="Speed" value={String(playback.speed)} hideLabel={false} labelIcon={<Gauge size={14} aria-hidden="true" />}
            options={LAB_SPEEDS.map((option) => ({ ...option, icon: SPEED_ICON[option.value] }))}
            onChange={(value) => playback.setSpeed(Number(value))} />
        </div>
      </div>
    </div>
  );
}
