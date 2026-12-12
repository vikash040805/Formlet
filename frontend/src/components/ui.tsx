"use client";
import { useEffect, useRef, useState, ReactNode } from "react";
import { Check, X, Copy, ExternalLink, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Summary } from "@/lib/types";

export function Logo() {
  return (
    <Link href="/" className="logo">
      <svg width="30" height="30" viewBox="0 0 32 32" fill="currentColor">
        <path d="M3 13C3 6 7 2 14 2H30C30 8 27 11 21 11H11L3 16ZM3 18L12 13H24C24 19 20 22 15 22H12C12 27 9 31 3 31Z" />
      </svg>
      formlet
    </Link>
  );
}
export function Status({ f }: { f: Summary }) {
  return (
    <span className={"status " + f.status}>
      <i />
      {f.status === "published" ? "Published" : "Draft"}
    </span>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLInputElement>("input:not([readonly])")?.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <div className="row between mb-5">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Confirm({
  title,
  close,
  action,
  label,
  children,
}: {
  title: string;
  close: () => void;
  action: () => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <Modal title={title} close={close}>
      <p className="muted break-words">{children}</p>
      <div className="actions">
        <button className="btn" onClick={close}>
          Cancel
        </button>
        <button className="btn danger" onClick={action}>
          {label}
        </button>
      </div>
    </Modal>
  );
}
export function toast(text: string) {
  window.dispatchEvent(new CustomEvent("notice", { detail: text }));
}
export function Notices() {
  const [text, set] = useState("");
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    function notify(e: Event) {
      set((e as CustomEvent).detail);
      clearTimeout(t);
      t = setTimeout(() => set(""), 3500);
    }
    window.addEventListener("notice", notify);
    return () => {
      clearTimeout(t);
      window.removeEventListener("notice", notify);
    };
  }, []);
  return text ? (
    <div role="status" className="toast">
      {text}
    </div>
  ) : null;
}
export function Share({ f, close }: { f: Summary; close: () => void }) {
  const url = location.origin + "/form/" + f.public_id;
  const [copied, set] = useState(false);
  return (
    <Modal title="Share your form" close={close}>
      <p className="muted">
        Anyone with this link can respond to the published version.
      </p>
      <input
        className="field mt-4"
        aria-label="Public link"
        readOnly
        onFocus={(e) => e.target.select()}
        value={url}
      />
      <div className="actions">
        <a className="btn" href={url} target="_blank" rel="noopener">
          <ExternalLink /> Open
        </a>
        <button
          className="btn primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              set(true);
            } catch {
              toast("Select the link and copy it manually.");
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </Modal>
  );
}
export function Loading({
  error,
  reload,
}: {
  error: string;
  reload: () => void;
}) {
  const [key, set] = useState("");
  return error ? (
    <div className="centerPage">
      <div className="max-w-md p-6">
        <Logo />
        <h2 className="my-6">{error}</h2>
        {error.includes("password") ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sessionStorage.setItem("workspaceKey", key);
              reload();
            }}
          >
            <input
              className="field mb-4"
              type="password"
              required
              placeholder="Workspace password"
              value={key}
              onChange={(e) => set(e.target.value)}
            />
            <button className="btn primary">Continue</button>
          </form>
        ) : (
          <button className="btn primary" onClick={reload}>
            Try again
          </button>
        )}
      </div>
    </div>
  ) : (
    <div className="skeleton" aria-label="Loading">
      <div />
      <div />
      <div />
      <div />
    </div>
  );
}
export function Back() {
  return (
    <Link className="icon" href="/" aria-label="Back to home">
      <ArrowLeft />
    </Link>
  );
}
