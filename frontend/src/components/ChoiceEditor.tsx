import { Plus, X } from "lucide-react";
import { useRef } from "react";

export default function ChoiceEditor({
  options,
  update,
}: {
  options: string[];
  update: (options: string[]) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  function focus(index: number) {
    requestAnimationFrame(() => {
      list.current?.querySelectorAll("input")[index]?.select();
    });
  }
  function insert(index: number) {
    if (options.length >= 50) return;
    const next = options.slice();
    next.splice(index, 0, "");
    update(next);
    focus(index);
  }
  function remove(index: number) {
    update(options.filter((_, i) => i !== index));
    focus(Math.max(0, index - 1));
  }
  return (
    <div ref={list} className="inlineChoices">
      {options.map((label, i) => (
        <div className="choice row" key={i}>
          <span>{i < 26 ? String.fromCharCode(65 + i) : i + 1}</span>
          <input
            aria-label={"Choice " + (i + 1)}
            value={label}
            maxLength={200}
            placeholder="Type a choice…"
            onChange={(e) =>
              update(options.map((x, j) => (i === j ? e.target.value : x)))
            }
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter") {
                e.preventDefault();
                insert(i + 1);
              } else if (
                e.key === "Backspace" &&
                !label &&
                options.length > 1
              ) {
                e.preventDefault();
                remove(i);
              }
            }}
          />
          <button
            aria-label={"Delete choice " + (i + 1)}
            onClick={() => remove(i)}
          >
            <X size={16} />
          </button>
        </div>
      ))}
      {options.length < 50 && (
        <button
          className="row addChoice"
          onClick={() => insert(options.length)}
        >
          <Plus size={16} /> Add choice
        </button>
      )}
    </div>
  );
}
