"use client";
import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronUp,
  ChevronDown,
  Check,
  ArrowRight,
  CornerDownLeft,
  RotateCcw,
} from "lucide-react";
import { Survey, Value } from "@/lib/types";
import { api, message } from "@/lib/api";
import { Answer, choices, Continue, themeStyle, validate } from "./questions";
export default function Respondent({
  doc,
  publicId,
}: {
  doc: Survey;
  publicId?: string;
}) {
  const {
    questions,
    settings: { theme, welcome, thanks },
  } = doc;
  const max = questions.length,
    start = welcome.enabled ? -1 : 0;
  const [index, go] = useState(start),
    [answers, save] = useState<Record<string, Value>>({}),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [dir, direction] = useState(1);
  const token = useRef(""),
    lock = useRef(false),
    reduce = useReducedMotion(),
    area = useRef<HTMLDivElement>(null);
  const advance = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(advance.current), []);
  const q = questions[index],
    value = answers[q?.id],
    done = index >= max,
    first = index === start,
    last = index === max - 1;
  function currentStep() {
    return (
      !lock.current &&
      area.current?.querySelector("[data-step]")?.getAttribute("data-step") ===
        String(index)
    );
  }
  function change(v: Value) {
    if (!currentStep()) return;
    clearTimeout(advance.current);
    fail("");
    save({ ...answers, [q.id]: v });
  }
  function choose(v: Value) {
    if (!currentStep()) return;
    change(v);
    // Give the selected option time to show its checkmark. Never auto-submit.
    if (!last && !validate(q, v)) {
      advance.current = setTimeout(() => move(index + 1), 320);
    }
  }
  function move(n: number) {
    if (!currentStep()) return;
    clearTimeout(advance.current);
    fail("");
    direction(n > index ? 1 : -1);
    go(n);
  }
  async function next() {
    if (!currentStep() || done) return;
    clearTimeout(advance.current);
    if (q) {
      const warning = validate(q, value);
      if (warning) {
        fail(warning);
        return;
      }
    }
    if (!last || !publicId) {
      move(index + 1);
      return;
    }
    lock.current = true;
    wait(true);
    fail("");
    try {
      const data: Record<string, Value> = {};
      for (const item of questions) {
        const v = answers[item.id];
        if (v === undefined || !String(v).trim()) continue;
        data[item.id] =
          item.type === "number"
            ? Number(v)
            : item.type === "email"
              ? String(v).trim()
              : v;
      }
      token.current ||= crypto.randomUUID();
      await api("/public/forms/" + publicId + "/responses", "POST", {
        revision: doc.revision,
        answers: data,
        token: token.current,
      });
      direction(1);
      go(max);
    } catch (e) {
      fail(message(e));
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    area.current?.scrollTo(0, 0);
    // Footer navigation must not retain focus after stepping to a choice.
    if (document.activeElement?.closest(".navBtns")) area.current?.focus();
  }, [index]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        done ||
        busy ||
        e.isComposing ||
        e.altKey ||
        e.defaultPrevented ||
        !currentStep()
      )
        return;
      if (e.target instanceof HTMLButtonElement && !e.target.closest(".runner"))
        return;
      const field =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
          ? e.target
          : null;
      if (!e.shiftKey && !e.ctrlKey && !e.metaKey && !e.repeat) {
        // Preserve cursor motion and text selection inside editable fields.
        const movable =
          !field || !field.value || field.selectionStart === field.selectionEnd;
        if (
          e.key === "ArrowLeft" &&
          !first &&
          movable &&
          (!field?.value || field.selectionStart === 0)
        ) {
          e.preventDefault();
          move(index - 1);
          return;
        }
        if (
          e.key === "ArrowRight" &&
          !last &&
          movable &&
          (!field?.value || field.selectionEnd === field.value.length)
        ) {
          e.preventDefault();
          next();
          return;
        }
        if (!field && !q && e.key === "ArrowDown") {
          e.preventDefault();
          next();
          return;
        }
      }
      if (e.key === "Enter") {
        if (e.target instanceof HTMLTextAreaElement && !e.ctrlKey && !e.metaKey)
          return;
        if (
          e.target instanceof HTMLButtonElement &&
          e.target.matches(":focus-visible") &&
          e.target.getAttribute("aria-pressed") !== "true"
        )
          return;
        e.preventDefault();
        if (!e.repeat) next();
      }
      if (!field && q && !e.metaKey && !e.ctrlKey) {
        const opts = choices(q);
        if (!opts.length) return;
        if (["ArrowUp", "ArrowDown"].includes(e.key)) {
          e.preventDefault();
          const i = opts.indexOf(value);
          if (e.target instanceof HTMLButtonElement) e.target.blur();
          change(
            opts[
              i < 0
                ? 0
                : (i + (e.key === "ArrowUp" ? -1 : 1) + opts.length) %
                  opts.length
            ],
          );
        } else if (
          !e.ctrlKey &&
          !e.metaKey &&
          /^[a-z]$/i.test(e.key) &&
          q.type !== "rating"
        ) {
          const val = opts[e.key.toUpperCase().charCodeAt(0) - 65];
          if (val !== undefined && !e.repeat) choose(val);
        } else if (
          q.type === "rating" &&
          /^\d$/.test(e.key) &&
          !e.repeat &&
          (+e.key || 10) <= q.scale
        )
          choose(+e.key || 10);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  if (!max)
    return (
      <div className="centerPage">Add a question to preview your form.</div>
    );
  return (
    <div className="runner" style={themeStyle(theme)}>
      <div
        className="progress"
        role="progressbar"
        aria-label="Form progress"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={done ? max : Math.max(0, index)}
      >
        <motion.div
          animate={{
            width: (done ? 100 : (Math.max(0, index) / max) * 100) + "%",
          }}
        />
      </div>
      <div className="runArea" ref={area} tabIndex={-1}>
        <span className="sr-only" aria-live="polite">
          {done
            ? thanks.title
            : q
              ? `Question ${index + 1} of ${max}. ${q.title}`
              : welcome.title}
        </span>
        <AnimatePresence initial={false} mode="wait" custom={dir}>
          <motion.div
            key={index}
            data-step={index}
            className="runContent"
            custom={dir}
            variants={{
              enter: (d) => ({ opacity: 0, y: reduce ? 0 : d * 76 }),
              exit: (d) => ({ opacity: 0, y: reduce ? 0 : d * -56 }),
            }}
            initial="enter"
            animate={{ opacity: 1, y: 0 }}
            exit="exit"
            transition={{
              duration: reduce ? 0 : 0.2,
              ease: [0.22, 0.65, 0.32, 1],
            }}
          >
            {q ? (
              <>
                <div className="questionTitle">
                  <span>
                    {index + 1} <ArrowRight size={17} />
                  </span>
                  <h1>
                    {q.title || "Your question here"}
                    {q.required && " *"}
                  </h1>
                </div>
                {q.description && (
                  <p className="description">{q.description}</p>
                )}
                <div className="answerArea">
                  <Answer q={q} value={value} change={change} choose={choose} />
                </div>
                {error && (
                  <p role="alert" className="warning">
                    {error}
                  </p>
                )}
                <div className="row mt-7">
                  <Continue
                    disabled={busy}
                    text={
                      busy
                        ? "Submitting…"
                        : last
                          ? "Submit"
                          : !q.required && !String(value ?? "").trim()
                            ? "Skip"
                            : "OK"
                    }
                    action={next}
                  />
                  <span className="hint">
                    press{" "}
                    <strong>
                      {q.type === "long" ? "Ctrl / ⌘ + Enter" : "Enter"}
                    </strong>{" "}
                    <CornerDownLeft size={14} />
                  </span>
                </div>
              </>
            ) : done ? (
              <div className="endScreen">
                <motion.span
                  initial={{ scale: 0.3 }}
                  animate={{ scale: 1 }}
                  className="check"
                >
                  <Check size={38} />
                </motion.span>
                <h1>{thanks.title || "Thank you!"}</h1>
                <p className="description">{thanks.description}</p>
                {!publicId && (
                  <button
                    className="btn mt-6"
                    onClick={() => {
                      save({});
                      move(start);
                    }}
                  >
                    <RotateCcw />
                    Restart preview
                  </button>
                )}
              </div>
            ) : (
              <div className="endScreen">
                <h1>{welcome.title || doc.title}</h1>
                <p className="description">{welcome.description}</p>
                <Continue text="Start" action={next} />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <footer>
        <strong>formlet</strong>
        {!done && (
          <div className="row">
            {q && (
              <span>
                {index + 1} of {max}
              </span>
            )}
            <div className="row navBtns">
              <button
                aria-label="Previous question"
                title="Previous"
                disabled={first || busy}
                onClick={() => move(index - 1)}
              >
                <ChevronUp />
              </button>
              <button
                aria-label={last ? "Submit form" : "Next question"}
                title={last ? "Submit" : "Next"}
                disabled={busy}
                onClick={next}
              >
                <ChevronDown />
              </button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
