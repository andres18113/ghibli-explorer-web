import { ArrowRight, Footprints, Scale } from "lucide-react";
import type { Dataset, SortFrame } from "../domain";
import { ForestSpirit } from "../ui/art";
import type { Playback } from "./player/types";
import { sortTick } from "./ticks";

interface GuideProps {
  frames: SortFrame[];
  dataset: Dataset;
  playback: Playback;
  onJump: () => void;
}

export function StepGuide({ frames, dataset, playback, onJump }: GuideProps) {
  const { index } = playback;
  function seek(step: number) {
    playback.seek(step);
    onJump();
  }
  const frame = frames[Math.min(index, frames.length - 1)];
  const op = frame.op;
  const display = (id?: string | null) => dataset.items.find(item => item.id === id)?.display;
  const comparison = op.kind === "compare" && (
    <div className="equation" key={index}>
      <span>{display(op.against === "held" ? frame.held : frame.order[op.a])}</span>
      <b>{op.result === 0 ? "=" : op.result < 0 ? "<" : ">"}</b>
      <span>{display(frame.order[op.b])}</span>
    </div>
  );
  const next = (kind: "compare" | "write") =>
    frames.findIndex((step, i) => i > index && sortTick(step) === kind);
  const compare = next("compare");
  const move = next("write");

  return (
    <section className="guide" aria-label="Step guide">
      <ForestSpirit mood={op.kind === "done" ? "happy" : "thinking"} />
      <div>
        <h3>{op.kind === "done" ? "In order!" : "Step guide"}</h3>
        {comparison || <p>{op.kind === "done"
          ? `${frame.counts.comparisons} comparisons and ${frame.counts.writes} writes. Try a different starting order.`
          : "Skip to the next comparison or move."}</p>}
      </div>
      <div className="guide-actions">
        <button disabled={compare < 0} onClick={() => seek(compare)}><Scale size={16} />Next comparison</button>
        <button disabled={move < 0} onClick={() => seek(move)}><Footprints size={16} />Next move</button>
        <button disabled={index >= frames.length - 1} onClick={() => seek(frames.length - 1)}>Result<ArrowRight size={16} /></button>
      </div>
    </section>
  );
}
