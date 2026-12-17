import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Shuffle } from "lucide-react";
import { Segmented } from "../ui/Segmented";
import { KEY_ICON, SHAPE_ICON } from "./icons";
import { KEYS, SHAPES, SIZES, type LabDataset } from "./useLabDataset";

const sizeOptions = SIZES.map(size => ({ value: size, label: size }));
const icon = (Icon: (typeof KEY_ICON)[string]) => <Icon size={15} aria-hidden="true" />;

export function SetupBar({ lab, algorithm, children }: { lab: LabDataset; algorithm: string; children: ReactNode }) {
  const [open, setOpen] = useState("");
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen("");
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  function field(label: string, value: string, options: ReactNode) {
    const expanded = open === label;
    return (
      <div className="setup-field" onKeyDown={event => {
        if (event.key === "Escape" && expanded) {
          event.currentTarget.querySelector("button")?.focus();
          setOpen("");
        }
      }}>
        <button className="setup-value" aria-label={`${label} ${value}`} aria-expanded={expanded} onClick={() => setOpen(expanded ? "" : label)}>
          <span>{label}</span>{value}<ChevronDown size={14} aria-hidden="true" />
        </button>
        {expanded && <div className="setup-menu" onClick={event => {
          if ((event.target as Element).closest("button")) {
            event.currentTarget.parentElement?.querySelector("button")?.focus();
            setOpen("");
          }
        }}>{options}</div>}
      </div>
    );
  }

  return (
    <section className="setup" ref={root} aria-label="The films on the shelf"
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(""); }}>
      {field("Algorithm", algorithm, children)}
      {field("Sort by", KEYS.find(option => option.value === lab.key)!.label,
        <Segmented label="Sort by" value={lab.key}
          options={KEYS.map(option => ({ ...option, icon: icon(KEY_ICON[option.value]) }))}
          onChange={key => lab.update({ key })} />)}
      {field("Films", lab.size,
        <Segmented label="How many" value={lab.size} options={sizeOptions} onChange={size => lab.update({ size })} />)}
      {field("Starting order", SHAPES.find(option => option.value === lab.shape)!.label,
        <Segmented label="Starting order" value={lab.shape}
          options={SHAPES.map(option => ({ ...option, icon: icon(SHAPE_ICON[option.value]) }))}
          onChange={shape => lab.update({ shape })} />)}
      {lab.shape === "shuffled" && (
        <button type="button" className="icon-button setup-shuffle" aria-label="Shuffle again" title="Shuffle again"
          onClick={() => { setOpen(""); lab.update({ seed: lab.seed % 9999 + 1 }); }}>
          <Shuffle size={17} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
