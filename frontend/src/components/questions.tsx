"use client";
import {
  AlignLeft,
  Check,
  ChevronDown,
  Hash,
  List,
  Mail,
  Star,
  TextCursorInput,
  ToggleLeft,
  ArrowRight,
} from "lucide-react";
import Dropdown from "./Dropdown";
import { CSSProperties, useRef, useEffect } from "react";
import { z } from "zod";
import { Kind, Question, Theme, Value } from "@/lib/types";

export const registry = {
  short: ["Short text", TextCursorInput, "#d2e7ff"],
  long: ["Long text", AlignLeft, "#d2e7ff"],
  choice: ["Multiple choice", List, "#e4dafe"],
  dropdown: ["Dropdown", ChevronDown, "#e4dafe"],
  email: ["Email", Mail, "#ffdfc5"],
  number: ["Number", Hash, "#ffdbe7"],
  yesno: ["Yes/No", ToggleLeft, "#c7f0e3"],
  rating: ["Rating", Star, "#ffeba7"],
} as const;
export const hasOptions = (type: Kind) =>
  type === "choice" || type === "dropdown";
export function newQuestion(type: Kind): Question {
  return {
    type,
    id: crypto.randomUUID(),
    title: "",
    description: "",
    required: false,
    scale: 5,
    options: hasOptions(type) ? ["Option 1", "Option 2"] : [],
  };
}
export function Badge({ type, n }: { type: Kind; n?: number }) {
  const [, Icon, color] = registry[type];
  return (
    <span className="badge" style={{ background: color }}>
      <Icon size={15} />
      {n}
    </span>
  );
}
export function themeStyle(t: Theme) {
  function luminance(hex: string) {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((x) =>
        x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4),
      );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const bg = luminance(t.background),
    fg = luminance(t.primary);
  const ink = bg > 0.18 ? "#161616" : "#ffffff";
  const contrast = (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
  return {
    "--paper": t.background,
    "--ink": ink,
    "--accent": contrast < 3 ? ink : t.primary,
    fontFamily: {
      Sans: "'DM Sans Variable',sans-serif",
      Serif: "Georgia,serif",
      Mono: "monospace",
    }[t.font],
  } as CSSProperties;
}
export function choices(q: Question): Value[] {
  return q.type === "rating"
    ? Array.from({ length: q.scale }, (_, i) => i + 1)
    : q.type === "yesno"
      ? ["Yes", "No"]
      : hasOptions(q.type)
        ? q.options
        : [];
}
export function validate(q: Question, value: Value | undefined) {
  if (value === undefined || !String(value).trim())
    return q.required ? "Please answer this question." : "";
  if (
    q.type === "email" &&
    !z.email().max(254).safeParse(String(value).trim()).success
  )
    return "Enter a valid email address.";
  if (
    q.type === "number" &&
    (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(String(value).trim()) ||
      !z
        .number()
        .min(-Number.MAX_SAFE_INTEGER)
        .max(Number.MAX_SAFE_INTEGER)
        .safeParse(Number(value)).success)
  )
    return "Enter a valid number.";
  if (
    (hasOptions(q.type) || ["rating", "yesno"].includes(q.type)) &&
    !choices(q).includes(value)
  )
    return "Choose one of these options.";
  return "";
}
export function Answer({
  q,
  value,
  change,
  choose = change,
  readOnly = false,
}: {
  q: Question;
  value?: Value;
  change: (v: Value) => void;
  choose?: (v: Value) => void;
  readOnly?: boolean;
}) {
  const options = choices(q);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!readOnly)
      ref.current
        ?.querySelector<HTMLElement>("textarea,input")
        ?.focus({ preventScroll: true });
  }, [readOnly]);
  useEffect(() => {
    ref.current
      ?.querySelector("[aria-pressed=true]")
      ?.scrollIntoView({ block: "nearest" });
  }, [value]);
  const common = {
    value: value ?? "",
    readOnly,
    placeholder: "Type your answer here…",
    "aria-label": q.title || registry[q.type][0],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      change(e.target.value),
  };
  if (q.type === "rating")
    return (
      <div className="stars" ref={ref}>
        {options.map((v) => (
          <button
            key={v}
            type="button"
            aria-label={v + " stars"}
            aria-pressed={v === value}
            onClick={() => choose(v)}
          >
            <Star
              fill={Number(value) >= Number(v) ? "currentColor" : "transparent"}
            />
            {v}
          </button>
        ))}
      </div>
    );
  if (q.type === "dropdown")
    return (
      <div ref={ref}>
        <Dropdown
          title={q.title}
          options={q.options}
          value={String(value ?? "")}
          choose={choose}
          readOnly={readOnly}
        />
      </div>
    );
  if (options.length || hasOptions(q.type)) {
    return (
      <div className="choiceGroup" ref={ref}>
        {options.map((v, i) => (
          <button
            key={i}
            className="choice row"
            aria-pressed={v === value}
            onClick={() => choose(v)}
          >
            <span>{i < 26 ? String.fromCharCode(65 + i) : i + 1}</span>
            {v || "Option " + (i + 1)}
            {v === value && <Check className="ml-auto" size={17} />}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div ref={ref}>
      {q.type === "long" ? (
        <textarea
          className="lineInput"
          rows={3}
          maxLength={10000}
          {...common}
        />
      ) : (
        <input
          className="lineInput"
          type="text"
          autoComplete={q.type === "email" ? "email" : "off"}
          inputMode={
            q.type === "number"
              ? "decimal"
              : q.type === "email"
                ? "email"
                : "text"
          }
          maxLength={q.type === "email" ? 254 : 500}
          {...common}
          placeholder={
            q.type === "email"
              ? "name@example.com"
              : q.type === "number"
                ? "Type a number…"
                : common.placeholder
          }
        />
      )}
    </div>
  );
}
export function Continue({
  text,
  action,
  disabled = false,
}: {
  text: string;
  action: () => void;
  disabled?: boolean;
}) {
  return (
    <button disabled={disabled} className="continue row" onClick={action}>
      {text}
      {text === "OK" ? <Check /> : <ArrowRight />}
    </button>
  );
}
