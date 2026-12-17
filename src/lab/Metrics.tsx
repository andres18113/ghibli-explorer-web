import { ArrowLeftRight, PenLine, Scale } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { useCatalog } from "../data/CatalogProvider";
import { ALGORITHMS, makeDataset, traceSort, type AlgorithmInfo, type OpCounts } from "../domain";
import { SORT_ALGORITHMS } from "./sortAlgorithms";
import { SIZES, type LabDataset } from "./useLabDataset";
import "./growth.css";

/** Live operation counters for the frame on screen, laid over the stage. */
export function Counters({ counts, total }: { counts: OpCounts; total: number }) {
  const rows = [
    { label: "Comparisons", value: counts.comparisons, icon: Scale, hint: "Times two values were checked against each other", tone: "compare" },
    { label: "Swaps", value: counts.swaps, icon: ArrowLeftRight, hint: "Times two items traded places", tone: "write" },
    { label: "Writes", value: counts.writes, icon: PenLine, hint: "Times a position in the list was overwritten", tone: "write" },
  ];
  return (
    <dl className="hud">
      {rows.map(({ label, value, icon: Icon, hint, tone }) => (
        <div key={label} className="hud-item" data-tone={tone} title={hint}>
          <Icon size={16} aria-hidden="true" />
          <dt>{label}</dt>
          <dd className="tabular" key={value}>{value}</dd>
        </div>
      ))}
      <div className="hud-item hud-step">
        <dt>Step</dt>
        <dd className="tabular">{counts.steps}<small> of {total}</small></dd>
      </div>
    </dl>
  );
}

const growth = {
  bubble: "Each pass checks neighboring films. In reverse order, every pair with different values must swap.",
  insertion: "Each new film may travel all the way back to the start. In an ordered list it only needs one check.",
  merge: "Each round combines sorted groups. Doubling the collection adds just one more round, but merging needs a temporary copy.",
  quick: "The last film is the pivot. If the list is ordered, each split can leave nearly all films on one side.",
};

export function ComplexityCard({ info, lab }: { info: AlgorithmInfo; lab: LabDataset }) {
  const films = useCatalog().status.catalog.films;
  const { key, shape, seed, size } = lab;
  const reduced = useReducedMotion();
  const [view, setView] = useState("Growth");
  const samples = useMemo(() => SIZES.filter(n => Number(n) <= films.length || n === size).map(n => {
    const data = makeDataset(films, { source: "films", key, shape, seed, size: Number(n) });
    return {
      size: n, count: data.items.length,
      runs: SORT_ALGORITHMS.map(id => ({ id, comparisons: traceSort(id, data).totals.comparisons })),
    };
  }), [films, key, shape, seed, size]);
  const current = samples.find(sample => sample.size === size)!;
  const values = samples.map(sample => sample.runs.find(run => run.id === info.id)!.comparisons);
  const scale = Math.max(1, ...samples.flatMap(sample => sample.runs.map(run => run.comparisons)));
  const x = (i: number) => samples.length === 1 ? 50 : 6 + 88 * (samples[i].count - samples[0].count) /
    Math.max(1, samples.at(-1)!.count - samples[0].count);
  const y = (value: number) => 89 - 72 * value / scale;
  const path = values.map((v, i) => `${i ? "L" : "M"} ${x(i)} ${y(v)}`).join(" ");
  const duration = reduced ? 0 : .55;
  const first = samples.findIndex(sample => sample.count === 8);
  const double = samples.findIndex(sample => sample.count === 16);
  return (
    <div className="growth" data-view={view}>
      <div className="growth-switch" role="group" aria-label="Complexity view">
        {["Growth", "Compare", "Why"].map(name => (
          <button key={name} aria-pressed={view === name} onClick={() => setView(name)}>{name}</button>
        ))}
      </div>
      <section className="growth-plot">
        <h2>{info.name}</h2>
        <p>Comparisons by collection size</p>
        <div className="growth-sky" role="group" aria-label="Choose a collection size">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 17H100 M0 53H100 M0 89H100" stroke="#ffffff42" strokeWidth=".5" strokeDasharray="1 1" />
            <motion.path key={info.id} d={path} fill="none" stroke="#ffdf84" strokeWidth="4" vectorEffect="non-scaling-stroke"
              initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ duration }} />
          </svg>
          {samples.map((sample, i) => (
            <button key={sample.size} style={{ left: x(i) + "%" }} aria-pressed={sample === current}
              aria-label={`${sample.count} films, ${values[i]} comparisons`} onClick={() => lab.update({ size: sample.size })}>
              <span style={{ top: y(values[i]) + "%" }}>
                <b>{values[i]}</b>
              </span>
              <small>{sample.count} films</small>
            </button>
          ))}
        </div>
        {first >= 0 && double >= 0 && <p className="growth-example">
          With this starting order, <strong>8 films</strong> took {values[first]} comparisons. Sorting <strong>16 films</strong> took <strong>{values[double]}</strong>.
        </p>}
      </section>
      <section className="growth-runs">
        <div><h2>Same {current.count} films</h2><p>Comparisons</p></div>
        {current.runs.map(run => (
          <button key={run.id} aria-pressed={info.id === run.id} onClick={() => lab.update({ algorithm: run.id })}>
            {ALGORITHMS[run.id].name}
            <span><motion.i initial={{ scaleX: reduced ? 1 : 0 }} animate={{ scaleX: run.comparisons / scale }} transition={{ duration }} /></span>
            <b>{run.comparisons}</b>
          </button>
        ))}
      </section>
      <section className="growth-theory">
        <div>
          <h2>What happens as the list grows?</h2>
          <p>{growth[info.id]}</p>
        </div>
        <dl className="complexity-table">
          <div><dt>Best case</dt><dd>{info.complexity.best}</dd></div>
          <div><dt>Average time</dt><dd>{info.complexity.average}</dd></div>
          <div><dt>Worst case</dt><dd>{info.complexity.worst}</dd></div>
          <div><dt>Extra memory</dt><dd>{info.complexity.space}</dd></div>
        </dl>
        <p>Here <b>n</b> is the number of films. {info.complexity.average === "O(n²)"
          ? "On average, doubling a large list means roughly four times the work."
          : "On average, doubling a large list means a little more than twice the work."}</p>
        <p>{info.stable ? "Tied films keep their order." : "Tied films may change order."} {info.inPlace ? "Films move within the original list." : "The buffer can hold all n films."}</p>
      </section>
    </div>
  );
}
