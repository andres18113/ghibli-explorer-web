import { Flag, Trophy } from "lucide-react";
import { ALGORITHMS, type SortTrace } from "../domain";
import { ordinal } from "../ui/format";
import { ALGORITHM_ICON } from "./icons";
import { useLabPlayback } from "./useLabPlayback";
import { SortControls } from "./SortControls";
import { Shelf } from "./Shelf";

export function SortComparison({ traces, active, editing, artworkFor }: {
  traces: SortTrace[];
  active: boolean;
  editing: boolean;
  artworkFor: (id: string) => string | undefined;
}) {
  const length = Math.max(...traces.map(trace => trace.frames.length));
  const race = useLabPlayback(length, traces[0], active, editing);
  const { index, speed, atEnd: finished } = race;
  return (
    <>
      <SortControls playback={race} last={length - 1} race />
      <ol className="compare-lanes">
        {traces.map((trace) => {
          const info = ALGORITHMS[trace.algorithm];
          const last = trace.frames.length - 1;
          const step = Math.min(index, last);
          const frame = trace.frames[step];
          const done = step === last;
          const place = 1 + traces.filter((other) => other.totals.steps < trace.totals.steps).length;
          const Icon = ALGORITHM_ICON[trace.algorithm];
          return (
            <li key={trace.algorithm} className="compare-lane" data-algorithm={trace.algorithm} data-done={done || undefined}>
              <div className="compare-lane-head">
                <span className="algo-badge" aria-hidden="true"><Icon size={16} /></span>
                <h3>{info.name}</h3>
                <span className="tabular compare-lane-counts">{frame.counts.comparisons} comparisons / {frame.counts.writes} writes</span>
                <span className="compare-lane-status">
                  {done ? (place === 1 ? <Trophy size={15} aria-hidden="true" /> : <Flag size={15} aria-hidden="true" />) : null}
                  {done ? `Finished ${ordinal(place)}` : `Step ${step} of ${last}`}
                </span>
              </div>
              <Shelf compact dataset={trace.dataset} frame={frame} stepSeconds={1 / speed} artworkFor={artworkFor}
                label={`${info.name} shelf`} />
              <progress className="compare-lane-progress" aria-label={`${info.name} progress`} value={step} max={last} />
            </li>
          );
        })}
      </ol>
      {finished && <ComparisonResults traces={traces} />}
    </>
  );
}

function ComparisonResults({ traces }: { traces: SortTrace[] }) {
  const fewest = Math.min(...traces.map((trace) => trace.totals.steps));
  const winners = traces.filter((trace) => trace.totals.steps === fewest);
  const [winner] = winners;
  const names = winners.map((trace) => ALGORITHMS[trace.algorithm].name);
  const list = new Intl.ListFormat("en", { type: "conjunction" });
  return (
    <div className="compare-results">
      <p role="status">
        <Trophy size={18} aria-hidden="true" />
        {list.format(names)} {winners.length === 1 ? "won" : "tied for first"} with {fewest} steps.
      </p>
      <table>
        <caption>Total work for n = {winner.dataset.items.length}</caption>
        <thead>
          <tr><th scope="col">Algorithm</th><th scope="col">Comparisons</th><th scope="col">Swaps</th><th scope="col">Writes</th><th scope="col">Steps</th></tr>
        </thead>
        <tbody>
          {traces.map(({ algorithm, totals }) => (
            <tr key={algorithm} data-algorithm={algorithm}>
              <th scope="row">{ALGORITHMS[algorithm].name}</th>
              <td data-label="Checks">{totals.comparisons}</td>
              <td data-label="Swaps">{totals.swaps}</td>
              <td data-label="Writes">{totals.writes}</td>
              <td data-label="Steps">{totals.steps}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
