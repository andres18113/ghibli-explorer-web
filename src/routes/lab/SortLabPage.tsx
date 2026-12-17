import { Link, useOutletContext } from "react-router";
import { StepGuide } from "../../lab/StepGuide";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { BookOpen, ChartColumn, Check, Flag, PanelsTopLeft, Search, SlidersHorizontal } from "lucide-react";
import { ALGORITHMS, traceSort, type Dataset, type SortAlgorithmId } from "../../domain";
import { useCatalog } from "../../data/CatalogProvider";
import { CodePanel } from "../../lab/CodePanel";
import { ALGORITHM_ICON, OP_ICON } from "../../lab/icons";
import { ComplexityCard, Counters } from "../../lab/Metrics";
import { SetupBar } from "../../lab/SetupBar";
import { Shelf } from "../../lab/Shelf";
import { SortComparison } from "../../lab/SortComparison";
import { SortControls } from "../../lab/SortControls";
import { readComparison, SORT_ALGORITHMS } from "../../lab/sortAlgorithms";
import { opName } from "../../lab/ticks";
import { KEYS, SHAPES, useLabDataset, type LabDataset } from "../../lab/useLabDataset";
import { useLabPlayback } from "../../lab/useLabPlayback";
import { readParam } from "../../ui/params";

const LEGEND = [
  { role: "compare", label: "Comparing" },
  { role: "move", label: "Moving" },
  { role: "held", label: "Held item", algorithm: "insertion" },
  { role: "pivot", label: "Pivot", algorithm: "quick" },
  { role: "smaller", label: "Smaller than pivot", algorithm: "quick" },
  { role: "merged", label: "Merged portion", algorithm: "merge" },
  { role: "sorted", label: "In final place" },
];

const STRATEGIES: Record<SortAlgorithmId, string> = {
  bubble: "Swap neighbors",
  insertion: "Insert one at a time",
  merge: "Split and combine",
  quick: "Group around a pivot",
};

function AlgorithmPicker({ selected, onChange }: { selected: SortAlgorithmId; onChange: (id: SortAlgorithmId) => void }) {
  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const { key } = event;
    if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "ArrowUp" && key !== "ArrowDown") return;
    event.preventDefault();
    const size = SORT_ALGORITHMS.length;
    const offset = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
    const next = (index + offset + size) % size;
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
    onChange(SORT_ALGORITHMS[next]);
  }

  return (
    <div className="picker" role="radiogroup" aria-label="Sorting algorithm">
      {SORT_ALGORITHMS.map((id, index) => {
        const Icon = ALGORITHM_ICON[id];
        const checked = id === selected;
        return (
          <button key={id} type="button" className="picker-option" role="radio" aria-checked={checked}
            aria-label={ALGORITHMS[id].name} aria-describedby={`strategy-${id}`}
            tabIndex={checked ? 0 : -1} data-algorithm={id}
            onKeyDown={(event) => move(event, index)} onClick={() => onChange(id)}>
            <span className="picker-icon" aria-hidden="true"><Icon size={22} /></span>
            <span className="picker-name">{ALGORITHMS[id].name}</span>
            <span className="picker-strategy" id={`strategy-${id}`}>{STRATEGIES[id]}</span>
            {checked && <Check className="picker-check" size={17} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

const MODES = [
  { id: "demo", label: "Walkthrough", icon: PanelsTopLeft },
  { id: "race", label: "Race", icon: Flag },
  { id: "cost", label: "Complexity", icon: ChartColumn },
] as const;

type Mode = typeof MODES[number]["id"];

function SortWorkspace({ algorithm, dataset, lab }: { algorithm: SortAlgorithmId; dataset: Dataset; lab: LabDataset }) {
  const comparison = readComparison(lab.params.get("compare"), algorithm);
  const laneSet = comparison.join(",");
  const { artwork, filmById } = useCatalog();
  const main = useMemo(() => traceSort(algorithm, dataset), [algorithm, dataset]);
  const extraTraces = useMemo(
    () => readComparison(laneSet, algorithm).map((id) => traceSort(id, dataset)),
    [laneSet, algorithm, dataset],
  );
  const raceTraces = useMemo(() => [main, ...extraTraces], [main, extraTraces]);
  const mode = readParam(lab.params, "view", MODES.map(item => item.id), comparison.length ? "race" : "demo");
  const searchParams = useOutletContext<string>();
  const workspace = useRef<HTMLDivElement>(null);
  const [guide, setGuide] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const playback = useLabPlayback(main.frames.length, main, mode === "demo", expanded);

  function changeMode(view: Mode) {
    setExpanded(false);
    const defaultRival = algorithm === "merge" ? "insertion" : "merge";
    lab.update({ view, ...(view === "race" && !comparison.length ? { compare: defaultRival } : {}) });
  }

  const frame = main.frames[Math.min(playback.index, main.frames.length - 1)];
  const info = ALGORITHMS[algorithm];
  const OpIcon = OP_ICON[frame.op.kind];
  const keyLabel = (KEYS.find(({ value }) => value === lab.key)?.label ?? dataset.valueLabel).toLowerCase();
  function artworkFor(id: string) {
    const film = filmById(id);
    return film ? artwork(film).banner : undefined;
  }

  return (
    <>
      <nav className="lab-navigation" aria-label="Sorting Lab tasks">
        <div className="mode-bar" role="tablist" aria-label="Lab view">
          {MODES.map(({ id, label, icon: Icon }, index) => (
            <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={mode === id}
              aria-controls={`panel-${id}`} tabIndex={mode === id ? 0 : -1}
              onClick={() => changeMode(id)}
              onKeyDown={event => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                event.preventDefault();
                const offset = event.key === "ArrowLeft" ? -1 : 1;
                const next = MODES[(index + offset + MODES.length) % MODES.length].id;
                changeMode(next);
                document.getElementById(`tab-${next}`)?.focus();
              }}>
              <Icon size={17} aria-hidden="true" />{label}
            </button>
          ))}
        </div>
        <Link to={{ pathname: "/sorting-lab/search", search: searchParams }}>
          <Search size={16} aria-hidden="true" />Find a film
        </Link>
      </nav>
      <div className="run-heading">
        <div>
          <h1>{mode === "race" ? "Algorithm race" : mode === "cost" ? "How sorting scales" : info.name}</h1>
          <p>{dataset.items.length} films by {keyLabel} · {SHAPES.find(shape => shape.value === lab.shape)?.label}</p>
        </div>
        <div className="run-actions">
          {mode === "demo" && (
            <button className="button guide-toggle" aria-expanded={guide} aria-controls="guide-content"
              onClick={() => {
                if (!guide) {
                  setExpanded(false);
                  requestAnimationFrame(() => {
                    const panel = workspace.current;
                    if (panel && panel.getBoundingClientRect().bottom > window.innerHeight) {
                      panel.scrollIntoView?.({ block: window.matchMedia("(max-width: 920px)").matches ? "start" : "nearest" });
                    }
                  });
                }
                setGuide(!guide);
              }}>
              <BookOpen size={17} aria-hidden="true" />Step guide &amp; code
            </button>
          )}
          <button className="button setup-toggle" aria-expanded={expanded} aria-controls="lab-settings"
            onClick={() => setExpanded(value => !value)}>
            {expanded ? <Check size={16} /> : <SlidersHorizontal size={16} />}{expanded ? "Done" : "Settings"}
          </button>
        </div>
      </div>
      <section id="lab-settings" aria-label="Settings" hidden={!expanded}>
        {expanded && (
          <SetupBar lab={lab} algorithm={info.name}>
            <AlgorithmPicker selected={algorithm} onChange={id => {
              if (id === algorithm) return;
              const rivals = comparison.map(rival => rival === id ? algorithm : rival);
              lab.update({ algorithm: id, compare: rivals.join(",") || null });
            }} />
          </SetupBar>
        )}
      </section>

      <div ref={workspace} className={guide ? "workspace guided" : "workspace"} role="tabpanel" aria-labelledby="tab-demo" id="panel-demo" hidden={mode !== "demo"}>
        <section className="stage-card" aria-label={info.name} data-algorithm={algorithm}>
          <SortControls playback={playback} last={main.totals.steps} />
          <div className="stage">
            <Shelf guided={guide} dataset={dataset} frame={frame} stepSeconds={1 / playback.speed} artworkFor={artworkFor}
              label={`${dataset.description}, being sorted by ${info.name.toLowerCase()}`} />
          </div>
          <div className="narration" data-op={frame.op.kind} aria-live={playback.playing ? undefined : "polite"}>
            <span className="narration-op"><OpIcon size={16} aria-hidden="true" />{frame.op.kind === "start" ? "Ready" : opName(frame)}</span>
            <p key={frame.counts.steps} className={playback.speed <= 2 ? "step-text" : undefined}>
              {frame.op.kind === "start" ? info.idea : frame.narration}
            </p>
          </div>
        </section>
        <aside id="guide-content" aria-label="Under the hood" hidden={!guide}>
          {guide && <>
            <CodePanel title={`${info.name}, step by step`} lines={info.pseudocode} active={frame.line} />
            <StepGuide frames={main.frames} dataset={dataset} playback={playback}
              onJump={() => workspace.current?.querySelector(".stage")?.scrollIntoView?.({ block: "nearest" })} />
          </>}
        </aside>
        <div className="reading-key" hidden={!guide}>
          <Counters counts={frame.counts} total={main.totals.steps} />
          <ul className="legend" aria-label="Shelf key">
            {LEGEND.filter((entry) => !entry.algorithm || entry.algorithm === algorithm).map(({ role, label }) => (
              <li key={role} className="legend-item" data-role={role}>
                <span className="legend-swatch" aria-hidden="true" />{label}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section className="deck-panel compare" role="tabpanel" id="panel-race" aria-labelledby="compare-title" hidden={mode !== "race"}>
        <h2 className="sr-only" id="compare-title">Race on the same films</h2>
        <p className="deck-lede">Choose challengers for {info.name}. The algorithm with the fewest steps wins.</p>
        <div className="compare-chips" role="group" aria-label="Rival algorithms">
          {SORT_ALGORITHMS.filter((id) => id !== algorithm).map((id) => {
            const pressed = comparison.includes(id);
            const Icon = ALGORITHM_ICON[id];
            return (
              <button key={id} type="button" className="rival" data-algorithm={id}
                aria-pressed={pressed} onClick={() => {
                  const next = pressed ? comparison.filter((other) => other !== id) : [...comparison, id];
                  lab.update({ view: "race", compare: next.join(",") || null });
                }}>
                <span className="algo-badge" aria-hidden="true"><Icon size={15} /></span>
                {ALGORITHMS[id].name}
              </button>
            );
          })}
        </div>
        {extraTraces.length > 0 && (
          <SortComparison key={`${dataset.key}:${algorithm}:${laneSet}`} traces={raceTraces}
            active={mode === "race"} editing={expanded} artworkFor={artworkFor} />
        )}
      </section>
      <section className="deck-panel" role="tabpanel" id="panel-cost" aria-labelledby="tab-cost" hidden={mode !== "cost"}>
        {mode === "cost" && <ComplexityCard info={info} lab={lab} />}
      </section>
    </>
  );
}

export function SortLabPage() {
  const lab = useLabDataset();
  const algorithm = readParam(lab.params, "algorithm", SORT_ALGORITHMS, "insertion");
  return (
    <div className="page lab-sort">
      <SortWorkspace algorithm={algorithm} dataset={lab.dataset} lab={lab} />
    </div>
  );
}
