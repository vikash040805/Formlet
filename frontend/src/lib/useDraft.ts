import { useState, useRef, useEffect } from "react";
import { FormDoc } from "./types";
import { api, message } from "./api";

export function useDraft(initial: FormDoc) {
  const [doc, set] = useState(initial),
    [status, report] = useState("Saved"),
    [error, fail] = useState("");
  const latest = useRef(initial),
    dirty = useRef(false),
    running = useRef<Promise<boolean> | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function commit(next: FormDoc) {
    latest.current = next;
    set(next);
  }
  function edit(fields: Partial<FormDoc>) {
    commit({ ...latest.current, ...fields });
    dirty.current = true;
    report("Unsaved");
    fail("");
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 550);
  }
  async function drain() {
    while (dirty.current) {
      const snapshot = latest.current;
      const { title, questions, settings, revision, id } = snapshot;
      if (!title.trim()) {
        fail("Enter a form name.");
        report("Unsaved");
        return false;
      }
      report("Saving…");
      try {
        const saved = await api<FormDoc>("/forms/" + id, "PATCH", {
          title,
          questions,
          settings,
          revision,
        });
        dirty.current = latest.current !== snapshot;
        commit({
          ...latest.current,
          revision: saved.revision,
          updated_at: saved.updated_at,
        });
      } catch (e) {
        fail(message(e));
        report("Not saved");
        return false;
      }
    }
    fail("");
    report("Saved");
    return true;
  }
  function flush(): Promise<boolean> {
    clearTimeout(timer.current);
    if (!running.current)
      running.current = drain().finally(() => {
        running.current = null;
      });
    return running.current;
  }
  useEffect(() => {
    function guard(e: BeforeUnloadEvent) {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    function hide() {
      if (document.hidden && dirty.current) void flush();
    }
    window.addEventListener("beforeunload", guard);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("beforeunload", guard);
      document.removeEventListener("visibilitychange", hide);
      if (dirty.current) void flush();
    };
  }, []);
  async function publish(enable: boolean) {
    if (!(await flush())) return false;
    const { id, revision } = latest.current;
    const next = await api<FormDoc>(
      "/forms/" + id + (enable ? "/publish" : "/unpublish"),
      "POST",
      { revision },
    );
    commit(next);
    return true;
  }
  return { doc, edit, status, error, flush, publish };
}
