import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export default function Dropdown({
  title,
  options,
  value,
  choose,
  readOnly,
}: {
  title: string;
  options: string[];
  value: string;
  choose: (option: string) => void;
  readOnly: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, highlight] = useState(0);
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const matches = options.filter((o) =>
    o.toLowerCase().includes(query.toLowerCase()),
  );
  function close() {
    setOpen(false);
    setQuery("");
    highlight(0);
  }
  function select(option: string) {
    close();
    choose(option);
  }
  useEffect(() => {
    if (open)
      list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index, open, query]);
  return (
    <div
      className="dropdown"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
    >
      <div className="row">
        <input
          role="combobox"
          className="lineInput"
          aria-label={title || "Choose an option"}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={id}
          aria-activedescendant={
            open && matches.length ? id + index : undefined
          }
          readOnly={readOnly}
          placeholder={open ? "Type to search…" : "Choose an option"}
          value={open ? query : value}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setOpen(true);
            setQuery(e.target.value);
            highlight(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape" && open) {
              e.stopPropagation();
              close();
            } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              const delta = e.key === "ArrowDown" ? 1 : -1;
              if (open && matches.length)
                highlight((index + delta + matches.length) % matches.length);
            } else if (e.key === "Enter" && (open || !value)) {
              e.preventDefault();
              if (!open) setOpen(true);
              else if (matches.length) select(matches[index]);
            } else if (open && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
              e.stopPropagation();
            }
          }}
        />
        <ChevronDown />
      </div>
      {open && (
        <div role="listbox" id={id} ref={list} className="choiceGroup">
          {matches.map((option, i) => (
            <button
              key={i}
              id={id + i}
              tabIndex={-1}
              className="choice row"
              role="option"
              aria-selected={option === value}
              data-highlight={i === index}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(option)}
            >
              {option}
              {option === value && <Check className="ml-auto" size={17} />}
            </button>
          ))}
          {!matches.length && <p role="status">No matching choices</p>}
        </div>
      )}
    </div>
  );
}
