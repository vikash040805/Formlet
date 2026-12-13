"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
} from "@dnd-kit/core";
import {
  useSortable,
  SortableContext,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  Flag,
  Play,
  Plus,
  GripVertical,
  Copy,
  Trash2,
  Eye,
  Link2,
  Check,
  ChevronDown,
  ArrowRight,
  ChartColumn,
  X,
  List,
  Settings2,
  Palette,
  CloudCheck,
  Monitor,
  Smartphone,
} from "lucide-react";
import { FormDoc, Question, Kind, Preferences } from "@/lib/types";
import { useData, message } from "@/lib/api";
import { useDraft } from "@/lib/useDraft";
import { Confirm, Modal, Loading, toast, Share } from "./ui";
import {
  registry,
  Badge,
  newQuestion,
  themeStyle,
  Answer,
  Continue,
  hasOptions,
} from "./questions";
import ScreenEditor from "./ScreenEditor";
import ChoiceEditor from "./ChoiceEditor";
import Respondent from "./Respondent";

function Item({
  q,
  i,
  active,
  choose,
}: {
  q: Question;
  i: number;
  active: boolean;
  choose: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: q.id });
  return (
    <div
      className={"qItem row " + (active ? "selected" : "")}
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 10 : 0,
      }}
    >
      <button
        className="handle"
        {...attributes}
        {...listeners}
        aria-label={"Reorder question " + (i + 1)}
      >
        <GripVertical size={16} />
      </button>
      <button className="row min-w-0 flex-1" onClick={choose}>
        <Badge type={q.type} n={i + 1} />
        <span className="truncate">{q.title || registry[q.type][0]}</span>
      </button>
    </div>
  );
}
function Toggle({
  label,
  on,
  toggle,
}: {
  label: string;
  on: boolean;
  toggle: () => void;
}) {
  return (
    <button
      role="switch"
      aria-checked={on}
      className="row between toggle"
      onClick={toggle}
    >
      {label}
      <i />
    </button>
  );
}
function Design({
  prefs,
  update,
}: {
  prefs: Preferences;
  update: (v: Preferences) => void;
}) {
  const { theme, welcome } = prefs;
  return (
    <div className="config">
      <h3>Appearance</h3>
      {(["primary", "background"] as const).map((k) => (
        <label className="row between color" key={k}>
          {k === "primary" ? "Primary color" : "Background"}
          <span className="row">
            <input
              aria-label={k + " color"}
              type="color"
              value={theme[k]}
              onChange={(e) =>
                update({ ...prefs, theme: { ...theme, [k]: e.target.value } })
              }
            />
            {theme[k]}
          </span>
        </label>
      ))}
      <label>
        Typography
        <select
          className="field"
          value={theme.font}
          onChange={(e) =>
            update({
              ...prefs,
              theme: { ...theme, font: e.target.value as typeof theme.font },
            })
          }
        >
          {["Sans", "Serif", "Mono"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <div className="divider" />
      <Toggle
        label="Welcome screen"
        on={welcome.enabled}
        toggle={() =>
          update({
            ...prefs,
            welcome: { ...welcome, enabled: !welcome.enabled },
          })
        }
      />
      {(["welcome", "thanks"] as const).map((k) =>
        k === "welcome" && !welcome.enabled ? null : (
          <div className="screenFields" key={k}>
            {k === "thanks" && <h3>Thank-you screen</h3>}
            <input
              className="field"
              aria-label={k + " title"}
              placeholder={k === "welcome" ? "Form title" : "Thank you!"}
              maxLength={500}
              value={prefs[k].title}
              onChange={(e) =>
                update({
                  ...prefs,
                  [k]: { ...prefs[k], title: e.target.value },
                })
              }
            />
            <textarea
              className="field"
              aria-label={k + " description"}
              placeholder="Description"
              maxLength={2000}
              value={prefs[k].description}
              onChange={(e) =>
                update({
                  ...prefs,
                  [k]: { ...prefs[k], description: e.target.value },
                })
              }
            />
          </div>
        ),
      )}
    </div>
  );
}
function Editor({ initial }: { initial: FormDoc }) {
  const { doc, edit, status, error, flush, publish } = useDraft(initial),
    { questions, settings } = doc,
    router = useRouter();
  const [active, pick] = useState<string | undefined>(questions[0]?.id),
    [design, style] = useState(false),
    [modal, open] = useState<
      "add" | "remove" | "preview" | "share" | "unpublish" | "type" | "publish"
    >(),
    [panel, show] = useState(""),
    [phone, small] = useState(false),
    [narrow, setNarrow] = useState(false),
    [busy, wait] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const q = questions.find((item) => item.id === active),
    index = q ? questions.indexOf(q) : -1;
  const screen = active === "welcome" || active === "thanks" ? active : null;
  function selectScreen(name: "welcome" | "thanks") {
    if (name === "welcome" && !settings.welcome.enabled) {
      edit({
        settings: {
          ...settings,
          welcome: { ...settings.welcome, enabled: true },
        },
      });
    }
    pick(name);
    style(true);
    show("");
  }
  function updateSettings(next: Preferences) {
    if (screen === "welcome" && !next.welcome.enabled) pick(questions[0]?.id);
    edit({ settings: next });
  }
  const preview = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (
      modal === "preview" &&
      !preview.current?.contains(document.activeElement)
    )
      preview.current?.focus();
  }, [modal]);
  const title = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (new URLSearchParams(location.search).has("design")) {
      style(true);
      show("right");
    }
  }, []);
  useEffect(() => {
    if (title.current) {
      title.current.style.height = "auto";
      title.current.style.height = title.current.scrollHeight + "px";
    }
  }, [q?.title, active, narrow, settings.theme.font]);
  useEffect(() => {
    document
      .querySelector(".qItem.selected")
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);
  function close() {
    open(undefined);
  }
  function change(part: Partial<Question>) {
    edit({
      questions: questions.map((x) => (x === q ? { ...x, ...part } : x)),
    });
  }
  function add(item: Question) {
    if (questions.length >= 100) {
      toast("A form supports up to 100 questions.");
      return;
    }
    const next = questions.slice();
    next.splice(screen === "thanks" ? questions.length : index + 1, 0, item);
    edit({ questions: next });
    pick(item.id);
    close();
    show("");
    style(false);
    setTimeout(() => title.current?.focus(), 30);
  }
  function remove() {
    const next = questions.filter((x) => x !== q);
    pick((next[index] || next[index - 1])?.id);
    edit({ questions: next });
    close();
    show("");
  }
  async function leave(path: string) {
    if (await flush()) router.push(path);
  }
  async function release(enable: boolean) {
    if (busy) return;
    wait(true);
    close();
    try {
      if (await publish(enable)) {
        toast(enable ? "Form published" : "Form unpublished");
        if (enable) open("share");
      }
    } catch (e) {
      toast(message(e));
    } finally {
      wait(false);
    }
  }
  const current = doc.revision === doc.live_revision && status === "Saved";
  return (
    <div className={"editor panel-" + panel}>
      <header className="editTop" inert={modal === "preview" || busy}>
        <div className="row flex-1 min-w-0">
          <button
            className="icon"
            aria-label="Back to home"
            onClick={() => leave("/")}
          >
            <ArrowLeft />
          </button>
          <input
            aria-label="Form title"
            maxLength={120}
            className="formTitle"
            value={doc.title}
            onChange={(e) => edit({ title: e.target.value })}
            placeholder="Form title"
          />
          <span className="saveState row">
            <CloudCheck size={16} />
            {status}
          </span>
        </div>
        <div className="row editButtons">
          <button
            aria-label="Results"
            title="Results"
            className="btn plain"
            onClick={() => leave("/results/" + doc.id)}
          >
            <ChartColumn />
            <span>Results</span>
          </button>
          <button
            aria-label="Preview"
            title="Preview"
            className="btn"
            onClick={() => open("preview")}
          >
            <Eye />
            <span>Preview</span>
          </button>
          <button
            aria-label="Share"
            title="Share"
            className="btn"
            onClick={() => open(doc.live_revision ? "share" : "publish")}
          >
            <Link2 />
            <span>Share</span>
          </button>
          <div className="row publish">
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => (current ? open("share") : release(true))}
            >
              {current ? (
                <>
                  <Check />
                  Published
                </>
              ) : doc.live_revision ? (
                "Publish edits"
              ) : (
                "Publish"
              )}
            </button>
            {doc.live_revision && (
              <button
                className="btn primary"
                aria-label="Unpublish options"
                onClick={() => open("unpublish")}
              >
                <ChevronDown />
              </button>
            )}
          </div>
        </div>
      </header>
      {error && (
        <div className="errorBanner">
          {error} <button onClick={() => flush()}>Retry</button>
        </div>
      )}
      <div className="mobileTools" inert={modal === "preview" || busy}>
        <button onClick={() => show("left")}>
          <List />
          Questions
        </button>
        <span>{status}</span>
        <button onClick={() => show("right")}>
          <Settings2 />
          Settings
        </button>
      </div>
      <div className="studio" inert={modal === "preview" || busy}>
        {panel && <div className="veil" onClick={() => show("")} />}
        <aside className="outlinePanel">
          <div className="row between">
            <h3>Content</h3>
            <button
              aria-label="Add question"
              className="icon shaded"
              onClick={() => open("add")}
            >
              <Plus />
            </button>
          </div>
          <button
            className={
              "row screenLink " + (screen === "welcome" ? "selected" : "")
            }
            onClick={() => selectScreen("welcome")}
          >
            {settings.welcome.enabled ? <Play size={16} /> : <Plus size={16} />}
            {settings.welcome.enabled ? "Welcome screen" : "Add welcome screen"}
          </button>
          <div className="outlineList">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={({ active, over }) => {
                if (over && active.id !== over.id)
                  edit({
                    questions: arrayMove(
                      questions,
                      questions.findIndex((x) => x.id === active.id),
                      questions.findIndex((x) => x.id === over.id),
                    ),
                  });
              }}
            >
              <SortableContext
                items={questions}
                strategy={verticalListSortingStrategy}
              >
                {questions.map((item, i) => (
                  <Item
                    key={item.id}
                    q={item}
                    i={i}
                    active={q === item}
                    choose={() => {
                      pick(item.id);
                      if (screen) style(false);
                      show("");
                    }}
                  />
                ))}
              </SortableContext>
            </DndContext>
          </div>
          <button className="btn w-full" onClick={() => open("add")}>
            <Plus /> Add question
          </button>
          <div className="divider" />
          <h3>Endings</h3>
          <button
            className={
              "row screenLink " + (screen === "thanks" ? "selected" : "")
            }
            onClick={() => selectScreen("thanks")}
          >
            <Flag size={16} /> Thank-you screen
          </button>
        </aside>
        <main className={"stage" + (narrow ? " narrow" : "")}>
          <div className="paper" style={themeStyle(settings.theme)}>
            {screen ? (
              <ScreenEditor
                key={screen}
                welcome={screen === "welcome"}
                formTitle={doc.title}
                screen={settings[screen]}
                update={(value) =>
                  updateSettings({ ...settings, [screen]: value })
                }
              />
            ) : q ? (
              <div className="editContent" key={q.id}>
                <div className="questionTitle">
                  <span>
                    {index + 1}
                    {q.required ? " *" : ""} <ArrowRight size={16} />
                  </span>
                  <textarea
                    ref={title}
                    rows={1}
                    className="editHeading"
                    aria-label="Question title"
                    placeholder="Your question here…"
                    value={q.title}
                    maxLength={500}
                    onChange={(e) => change({ title: e.target.value })}
                  />
                </div>
                <textarea
                  className="editDesc"
                  aria-label="Question description"
                  rows={1}
                  placeholder="Add a description (optional)"
                  maxLength={2000}
                  value={q.description}
                  onChange={(e) => change({ description: e.target.value })}
                />
                <div className="answerArea" inert={q.type !== "choice"}>
                  {q.type === "choice" ? (
                    <ChoiceEditor
                      options={q.options}
                      update={(options) => change({ options })}
                    />
                  ) : (
                    <Answer q={q} readOnly change={() => {}} />
                  )}
                </div>
                <div className="mt-6" inert>
                  <Continue
                    text={index === questions.length - 1 ? "Submit" : "OK"}
                    action={() => {}}
                  />
                </div>
              </div>
            ) : (
              <div className="empty">
                <h2>Start with a question</h2>
                <button className="btn primary" onClick={() => open("add")}>
                  <Plus />
                  Add question
                </button>
              </div>
            )}
          </div>
          <div className="stageFoot row between">
            <span>
              {questions.length} question{questions.length === 1 ? "" : "s"}
            </span>
            <div className="row deviceSwitch">
              <button
                className="icon"
                title="Desktop"
                aria-label="Desktop canvas"
                aria-pressed={!narrow}
                onClick={() => setNarrow(false)}
              >
                <Monitor />
              </button>
              <button
                className="icon"
                title="Mobile"
                aria-label="Mobile canvas"
                aria-pressed={narrow}
                onClick={() => setNarrow(true)}
              >
                <Smartphone />
              </button>
            </div>
            <button className="row" onClick={() => open("preview")}>
              <Eye size={15} />
              Try it out
            </button>
          </div>
        </main>
        <aside className="inspector">
          <div className="tabs">
            <button
              className={!design ? "on" : ""}
              disabled={!!screen}
              onClick={() => style(false)}
            >
              <Settings2 />
              Question
            </button>
            <button className={design ? "on" : ""} onClick={() => style(true)}>
              <Palette />
              Design
            </button>
          </div>
          {design ? (
            <Design prefs={settings} update={updateSettings} />
          ) : q ? (
            <div className="config">
              <h3>Question type</h3>
              <button
                className="btn w-full typeSelect"
                onClick={() => open("type")}
              >
                <Badge type={q.type} />
                {registry[q.type][0]}
                <ChevronDown className="ml-auto" />
              </button>
              <Toggle
                label="Required"
                on={q.required}
                toggle={() => change({ required: !q.required })}
              />
              {q.type === "rating" && (
                <label>
                  Rating scale
                  <select
                    className="field"
                    value={q.scale}
                    onChange={(e) => change({ scale: +e.target.value })}
                  >
                    {Array.from({ length: 9 }, (_, i) => (
                      <option key={i} value={i + 2}>
                        {i + 2} stars
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {hasOptions(q.type) && (
                <div>
                  <h3 className="mb-3">Options</h3>
                  {q.options.map((op, i) => (
                    <div key={i} className="row mb-2">
                      <input
                        aria-label={"Option " + (i + 1)}
                        className="field"
                        maxLength={200}
                        value={op}
                        onChange={(e) =>
                          change({
                            options: q.options.map((x, j) =>
                              i === j ? e.target.value : x,
                            ),
                          })
                        }
                      />
                      <button
                        className="icon"
                        aria-label={"Remove option " + (i + 1)}
                        onClick={() =>
                          change({
                            options: q.options.filter((_, j) => j !== i),
                          })
                        }
                      >
                        <X />
                      </button>
                    </div>
                  ))}
                  <button
                    className="btn plain"
                    disabled={q.options.length >= 50}
                    onClick={() =>
                      change({
                        options: [
                          ...q.options,
                          "Option " + (q.options.length + 1),
                        ],
                      })
                    }
                  >
                    <Plus />
                    Add option
                  </button>
                </div>
              )}
              <div className="divider" />
              <button
                className="row"
                onClick={() => add({ ...q, id: crypto.randomUUID() })}
              >
                <Copy size={16} />
                Duplicate question
              </button>
              <button className="row error" onClick={() => open("remove")}>
                <Trash2 size={16} />
                Delete question
              </button>
            </div>
          ) : (
            <p className="muted p-5">Add a question to edit its settings.</p>
          )}
        </aside>
      </div>
      {(modal === "add" || modal === "type") && (
        <Modal
          title={modal === "add" ? "Add a question" : "Change question type"}
          close={close}
          wide
        >
          <div className="typeGrid">
            {(Object.keys(registry) as Kind[]).map((type) => (
              <button
                className="row"
                key={type}
                onClick={() => {
                  if (modal === "add") add(newQuestion(type));
                  else if (q) {
                    change({
                      type,
                      options: hasOptions(type)
                        ? q.options.length
                          ? q.options
                          : newQuestion(type).options
                        : [],
                    });
                    close();
                  }
                }}
              >
                <Badge type={type} />
                {registry[type][0]}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {modal === "remove" && (
        <Confirm
          title="Delete question?"
          close={close}
          label="Delete"
          action={remove}
        >
          Remove this question from the draft? Existing responses will be
          preserved.
        </Confirm>
      )}
      {modal === "unpublish" && (
        <Confirm
          title="Unpublish this form?"
          close={close}
          label="Unpublish"
          action={() => release(false)}
        >
          Your public link will stop accepting responses.
        </Confirm>
      )}
      {modal === "publish" && (
        <Modal title="Publish to share" close={close}>
          <p>Publish your draft to get a public link.</p>
          <div className="actions">
            <button className="btn primary" onClick={() => release(true)}>
              Publish
            </button>
          </div>
        </Modal>
      )}
      {modal === "share" && <Share f={doc} close={close} />}
      {modal === "preview" && (
        <div
          tabIndex={-1}
          ref={preview}
          className={"preview " + (phone ? "phone" : "")}
          role="dialog"
          aria-modal="true"
          aria-label="Form preview"
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
        >
          <header className="row between">
            <strong>Preview</strong>
            <span className="muted">Responses won’t be saved</span>
            <div className="row">
              <button
                className="icon"
                aria-label="Toggle device"
                onClick={() => small(!phone)}
              >
                {phone ? <Monitor /> : <Smartphone />}
              </button>
              <button
                className="icon"
                aria-label="Close preview"
                onClick={close}
              >
                <X />
              </button>
            </div>
          </header>
          <Respondent doc={doc} />
        </div>
      )}
      {busy && <div className="veil saving" />}
    </div>
  );
}
export default function Builder() {
  const { id } = useParams<{ id: string }>(),
    state = useData<FormDoc>("/forms/" + id);
  return state.data ? (
    <Editor key={state.data.id} initial={state.data} />
  ) : (
    <Loading {...state} />
  );
}
