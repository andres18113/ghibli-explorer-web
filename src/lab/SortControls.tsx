import { useId, useState } from "react";
import { ChevronDown, Gauge, Pause, Play, RotateCcw, SkipForward, StepBack, StepForward } from "lucide-react";
import type { Playback } from "./player/types";
import { LAB_SPEEDS } from "./useLabPlayback";
import { Segmented } from "../ui/Segmented";

export function SortControls({ playback, last, race = false }: { playback: Playback; last: number; race?: boolean }) {
  const [open, setOpen] = useState(false);
  const controlsId = useId();
  const { index, playing, atEnd } = playback;
  const action = race
    ? playing ? "Pause race" : atEnd ? "Replay race" : index ? "Resume race" : "Start race"
    : playing ? "Pause" : atEnd ? "Replay" : "Play";
  const Icon = playing ? Pause : atEnd ? RotateCcw : Play;
  const step = `Step ${index} of ${last}`;

  return (
    <div className="sort-controls">
      <div className="play-row">
        <button type="button" className="button play-action" onClick={playback.toggle} title={action + " (Space)"}>
          <Icon size={17} aria-hidden="true" />{action}
        </button>
        <div className="step-buttons">
          <button type="button" className="icon-button" onClick={playback.stepBack} aria-label="Previous step"
            title="Previous step (←)" disabled={!index}><StepBack size={18} /></button>
          <button type="button" className="icon-button" onClick={playback.stepForward} aria-label="Next step"
            title="Next step (→)" disabled={atEnd}><StepForward size={18} /></button>
        </div>
        <label className="step-position">
          <input type="range" min={0} max={last} value={index} aria-label={race ? "Race timeline" : "Step timeline"}
            aria-valuetext={step} onChange={event => playback.seek(Number(event.target.value))} />
          <span className="tabular">{step}</span>
        </label>
        <button type="button" className="play-options" onClick={() => setOpen(!open)}
          aria-expanded={open} aria-controls={controlsId} aria-label="Playback options" title="Playback options">
          <Gauge size={18} aria-hidden="true" />{LAB_SPEEDS.find(option => Number(option.value) === playback.speed)?.label}
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      </div>
      <div className="play-extras" hidden={!open} id={controlsId}>
        <Segmented label="Speed" value={String(playback.speed)} hideLabel={false} options={[...LAB_SPEEDS]}
          onChange={value => playback.setSpeed(Number(value))} />
        <div>
          <button type="button" className="button is-small" onClick={playback.reset} disabled={!index && !playing}>
            <RotateCcw size={15} aria-hidden="true" />Back to the start
          </button>
          <button type="button" className="button is-small" onClick={() => playback.seek(last)} disabled={atEnd}>
            <SkipForward size={15} aria-hidden="true" />Jump to the end
          </button>
        </div>
      </div>
    </div>
  );
}
