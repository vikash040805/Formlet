"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { Download, Pencil, ChevronRight, Inbox } from "lucide-react";
import { Entry, FormDoc, Metrics } from "@/lib/types";
import { request, useData, message } from "@/lib/api";
import { Modal, Loading, Back, Status, toast } from "./ui";
import { Badge } from "./questions";
export default function Results() {
  const { id } = useParams<{ id: string }>(),
    base = "/forms/" + id;
  const doc = useData<FormDoc>(base),
    metrics = useData<Metrics>(base + "/analytics"),
    rows = useData<Entry[]>(base + "/responses");
  const [list, tab] = useState(false),
    [selected, pick] = useState<Entry>();
  async function download() {
    try {
      const r = await request(base + "/export"),
        a = document.createElement("a");
      a.href = URL.createObjectURL(await r.blob());
      a.download = doc.data!.title + " responses.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) {
      toast(message(e));
    }
  }
  if (!doc.data)
    return (
      <Loading
        {...doc}
        reload={() => {
          doc.reload();
          metrics.reload();
          rows.reload();
        }}
      />
    );
  if (!metrics.data) return <Loading {...metrics} />;
  if (!rows.data) return <Loading {...rows} />;
  const m = metrics.data;
  return (
    <div>
      <header className="topbar">
        <div className="row min-w-0">
          <Back />
          <strong className="truncate">{doc.data.title}</strong>
          <Status f={doc.data} />
        </div>
        <Link className="btn" href={"/builder/" + id}>
          <Pencil />
          Edit
        </Link>
      </header>
      <div className="pageWrap results">
        <div className="row between heading">
          <h1>Results</h1>
          <button className="btn primary" onClick={download}>
            <Download />
            Export CSV
          </button>
        </div>
        <div className="stats">
          <div>
            {m.total}
            <small>Total responses</small>
          </div>
          <div>
            {m.completed}
            <small>Completed</small>
          </div>
        </div>
        <div className="tabs mb-6">
          <button className={!list ? "on" : ""} onClick={() => tab(false)}>
            Summary
          </button>
          <button className={list ? "on" : ""} onClick={() => tab(true)}>
            Responses ({m.total})
          </button>
        </div>
        {!m.total ? (
          <div className="empty">
            <Inbox />
            <h2>No responses yet</h2>
            <p className="muted">
              Share your published link to collect responses.
            </p>
          </div>
        ) : list ? (
          <div className="box">
            {rows.data.map((r, i) => (
              <button
                className="entry row between"
                key={r.id}
                onClick={() => pick(r)}
              >
                <strong>#{m.total - i}</strong>
                <span className="truncate">
                  {r.answers.find((a) => a.value != null)?.value ?? "—"}
                </span>
                <time>{new Date(r.submitted_at).toLocaleString()}</time>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        ) : (
          <>
            <p className="muted mb-4">
              Answers are grouped by the question version each person saw.
            </p>
            {m.questions.map((q, i) => (
              <section className="box mb-5" key={i}>
                <div className="row">
                  <Badge type={q.type} />
                  <h2 className="break-words min-w-0">{q.title}</h2>
                </div>
                <p className="muted mt-2">
                  {q.count} {q.count === 1 ? "answer" : "answers"}{" "}
                  {q.average !== null ? " · Average " + q.average : ""}
                </p>
                {q.distribution.map((d) => {
                  const pct = Math.round((100 * d.count) / (q.count || 1));
                  return (
                    <div className="bar" key={d.label}>
                      <div className="row between">
                        <span className="min-w-0 break-words">{d.label}</span>
                        <strong>
                          {d.count} ({pct}%)
                        </strong>
                      </div>
                      <div>
                        <div style={{ width: pct + "%" }} />
                      </div>
                    </div>
                  );
                })}
                {q.samples.map((s, i) => (
                  <p className="sample" key={i}>
                    {s}
                  </p>
                ))}
              </section>
            ))}
          </>
        )}
        {selected && (
          <Modal title="Response details" close={() => pick(undefined)} wide>
            <p className="muted mb-4">
              {new Date(selected.submitted_at).toLocaleString()} · Version{" "}
              {selected.revision}
            </p>
            {selected.answers.map((a, i) => (
              <div key={i} className="sample">
                <strong>{a.title}</strong>
                <p>{a.value ?? "Skipped"}</p>
              </div>
            ))}
          </Modal>
        )}
      </div>
    </div>
  );
}
