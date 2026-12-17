import { useEffect, useId, useRef } from "react";
import { scrollWithin } from "../ui/scrollWithin";

/** Pseudocode with the executing line highlighted. Lines are numbered because they are a sequence. */
export function CodePanel({ title, lines, active, compact = false }: { title: string; lines: string[]; active: number; compact?: boolean }) {
  const list = useRef<HTMLOListElement>(null);
  const titleId = useId();
  useEffect(() => {
    scrollWithin(list.current, list.current?.children[active] as HTMLElement | undefined);
  }, [active]);
  return (
    <section className={compact ? "code-panel is-compact" : "code-panel"} aria-labelledby={titleId}>
      <h3 id={titleId}>{title}</h3>
      <ol ref={list} className="code-lines">
        {lines.map((line, index) => (
          <li key={index} aria-current={index === active ? "step" : undefined}>
            <code>{line}</code>
          </li>
        ))}
      </ol>
    </section>
  );
}
