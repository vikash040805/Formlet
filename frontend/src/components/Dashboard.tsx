"use client";
import { useEffect, useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Files,
  ChartColumn,
  Layers,
  Settings,
  PanelLeft,
  Search,
  Plus,
  MoreHorizontal,
  SlidersHorizontal,
  ArrowUpDown,
  ArrowUpRight,
  Copy,
  Trash2,
  Pencil,
  Globe,
  Link2,
  EyeOff,
  Star,
  HelpCircle,
  ChevronsUpDown,
  MessageSquare,
  Heart,
  Ticket,
  ChevronRight,
  Command,
  Check,
  LogOut,
  FileText,
  Inbox,
} from "lucide-react";
import { api, useData, message, relative } from "@/lib/api";
import { Summary } from "@/lib/types";
import { Cover, covers } from "./Art";
import { Logo, Modal, Confirm, Status, toast, Loading, Share } from "./ui";

const nav = [
  ["Home", "/", Home],
  ["Forms", "/forms", Files],
  ["Results", "/results", ChartColumn],
  ["Workspace", "/workspace", Layers],
  ["Settings", "/settings", Settings],
] as const;
const icons = [MessageSquare, Heart, Ticket];
function Tile({ f }: { f: Summary }) {
  const Icon = icons[f.cover];
  return (
    <span className="tile" style={{ background: covers[f.cover] }}>
      <Icon size={17} />
    </span>
  );
}
type Dialog =
  | "create"
  | "rename"
  | "delete"
  | "unpublish"
  | "share"
  | "help"
  | "search"
  | "profile";
function NameForm({
  name,
  save,
  close,
  busy,
}: {
  name: string;
  save: (title: string) => void;
  close: () => void;
  busy: boolean;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ title: string }>({ defaultValues: { title: name } });
  return (
    <form onSubmit={handleSubmit((v) => save(v.title.trim()))}>
      <label>
        Form name
        <input
          className="field mt-2"
          autoFocus
          maxLength={120}
          placeholder="e.g. Website feedback"
          {...register("title", {
            validate: (v) =>
              z.string().trim().min(1).safeParse(v).success ||
              "Give your form a name.",
          })}
        />
      </label>
      <p className="error">{errors.title?.message}</p>
      <div className="actions">
        <button type="button" className="btn" onClick={close}>
          Cancel
        </button>
        <button disabled={busy} className="btn primary">
          {name ? "Rename" : "Create form"}
        </button>
      </div>
    </form>
  );
}
export default function Dashboard() {
  const path = usePathname(),
    router = useRouter(),
    state = useData<Summary[]>("/forms");
  const section = nav.find((x) => x[1] === path)?.[0] || "Home";
  const [dialog, open] = useState<Dialog>(),
    [selected, select] = useState<Summary>(),
    [menu, setMenu] = useState<{ id: string; left: number; top: number }>();
  const [dialogError, displayError] = useState("");
  useEffect(() => displayError(""), [dialog]);
  const [query, search] = useState(""),
    [term, find] = useState(""),
    [filter, setFilter] = useState("All"),
    [sort, order] = useState("Last edited");
  const [name, setName] = useState("Vikas"),
    [favorites, star] = useState<string[]>([]),
    [collapsed, collapse] = useState(false),
    [mobile, show] = useState(false),
    [busy, wait] = useState(false);
  const locked = useRef(false);
  useEffect(() => {
    setName(localStorage.formletName || "Vikas");
    star(JSON.parse(localStorage.formletStars || "[]"));
    function key(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        find("");
        open("search");
      }
      if (e.key === "Escape") {
        setMenu(undefined);
        show(false);
      }
    }
    function dismiss() {
      setMenu(undefined);
    }
    window.addEventListener("keydown", key);
    window.addEventListener("click", dismiss);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("click", dismiss);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, []);
  const forms = state.data || [],
    fav = forms.filter((f) => favorites.includes(f.id)),
    home = section === "Home",
    results = section === "Results",
    settings = section === "Settings";
  const rows = forms
    .filter(
      (f) =>
        f.title.toLowerCase().includes(query.toLowerCase()) &&
        (filter === "All" ||
          f.status === filter.toLowerCase() ||
          (filter === "Starred" && favorites.includes(f.id))),
    )
    .sort((a, b) =>
      sort === "Name"
        ? a.title.localeCompare(b.title)
        : sort === "Responses"
          ? b.responses - a.responses
          : 0,
    );
  function favorite(f: Summary) {
    const next = favorites.includes(f.id)
      ? favorites.filter((id) => id !== f.id)
      : [...favorites, f.id];
    star(next);
    localStorage.formletStars = JSON.stringify(next);
  }
  function close() {
    open(undefined);
  }
  function dots(f: Summary) {
    return (
      <button
        className="icon"
        aria-label={"Actions for " + f.title}
        onClick={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          select(f);
          setMenu(
            menu?.id === f.id
              ? undefined
              : {
                  id: f.id,
                  left: Math.max(6, r.right - 210),
                  top: Math.max(6, Math.min(innerHeight - 352, r.bottom + 4)),
                },
          );
        }}
      >
        <MoreHorizontal />
      </button>
    );
  }
  async function mutate(op: string, title?: string) {
    if (locked.current) return;
    locked.current = true;
    wait(true);
    try {
      const f = selected,
        base = "/forms/" + f?.id,
        revision = f?.revision;
      if (op === "create") {
        const made = await api<Summary>("/forms", "POST", {
          title,
          cover: forms.length % 3,
        });
        close();
        router.push("/builder/" + made.id);
        return;
      }
      if (op === "delete") await api(base + "?revision=" + revision, "DELETE");
      else if (op === "rename") await api(base, "PATCH", { title, revision });
      else
        await api(
          base + "/" + op,
          "POST",
          op === "duplicate" ? undefined : { revision },
        );
      close();
      state.reload();
      toast(
        (
          {
            rename: "Form renamed",
            publish: "Form published",
            unpublish: "Form unpublished",
            duplicate: "Draft duplicated",
            delete: "Form deleted",
          } as Record<string, string>
        )[op],
      );
    } catch (e) {
      if (dialog) {
        displayError(message(e));
        if (op === "unpublish" || op === "delete") {
          close();
          toast(message(e));
        }
      } else toast(message(e));
    } finally {
      locked.current = false;
      wait(false);
    }
  }
  const profile = (
    <form
      className="profile"
      onSubmit={(e) => {
        e.preventDefault();
        const value = String(new FormData(e.currentTarget).get("name")).trim();
        if (!value) return;
        localStorage.formletName = value;
        setName(value);
        close();
        toast("Profile saved");
      }}
    >
      <label>
        Display name
        <input
          className="field my-3"
          key={name}
          defaultValue={name}
          name="name"
          required
          maxLength={32}
        />
      </label>
      <p className="muted">
        Your name and starred forms are saved on this device.
      </p>
      <div className="actions">
        {typeof window !== "undefined" && sessionStorage.workspaceKey && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              sessionStorage.removeItem("workspaceKey");
              location.reload();
            }}
          >
            <LogOut />
            Sign out
          </button>
        )}
        <button className="btn primary">Save changes</button>
      </div>
    </form>
  );
  return (
    <div
      className={
        "dash " + (collapsed ? "collapsed " : "") + (mobile ? "mobileOpen" : "")
      }
    >
      {mobile && <div className="veil" onClick={() => show(false)} />}
      <aside className="sidebar">
        <Logo />
        <Link href="/workspace" className="workspace">
          <span className="workspaceLogo">{name[0].toUpperCase()}</span>
          <strong className="truncate">My workspace</strong>
          <ChevronsUpDown size={15} />
        </Link>
        <nav>
          {nav.map(([label, to, Icon]) => (
            <Link
              key={label}
              href={to}
              className={section === label ? "active" : ""}
            >
              <Icon />
              {label}
            </Link>
          ))}
        </nav>
        <div className="divider" />
        <div className="sideLabel">Starred</div>
        {fav.length ? (
          fav.map((f) => (
            <Link key={f.id} className="fav" href={"/builder/" + f.id}>
              <i style={{ background: covers[f.cover] }} />
              <span className="truncate">{f.title}</span>
            </Link>
          ))
        ) : (
          <div className="sideHint">Star forms to find them here.</div>
        )}
        <div className="mt-auto pt-5">
          <button className="sideLink" onClick={() => open("help")}>
            <HelpCircle />
            Help &amp; shortcuts
          </button>
          <div className="divider" />
          <button className="sideLink user" onClick={() => open("profile")}>
            <span className="avatar">{name[0].toUpperCase()}</span>
            <span className="truncate">{name}</span>
            <ChevronsUpDown className="ml-auto" />
          </button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="row">
            <button
              aria-label="Toggle navigation"
              className="icon"
              onClick={() =>
                matchMedia("(max-width: 850px)").matches
                  ? show(!mobile)
                  : collapse(!collapsed)
              }
            >
              <PanelLeft />
            </button>
            <span className="sep" />
            {section}
          </div>
          <button
            className="searchBtn"
            onClick={() => {
              find("");
              open("search");
            }}
          >
            <Search size={17} />
            Search forms
            <kbd>
              <Command size={12} /> K
            </kbd>
          </button>
        </header>
        {!state.data || state.error ? (
          <Loading {...state} />
        ) : (
          <div className="pageWrap">
            <div className="heading row between">
              <h1>
                {home
                  ? "Welcome back, " + name
                  : section === "Workspace"
                    ? "My workspace"
                    : section}
              </h1>
              {!settings && !results && (
                <button
                  className="btn primary create"
                  onClick={() => open("create")}
                >
                  <Plus />
                  Create form
                </button>
              )}
            </div>
            {settings ? (
              <>
                <div className="box mb-8">
                  <h2 className="mb-5">Profile</h2>
                  {profile}
                </div>
                <h2 className="mb-2">Form appearance & screens</h2>
                <p className="muted mb-5">
                  Choose a form to edit its colors, typography and welcome and
                  thank-you screens.
                </p>
              </>
            ) : null}
            {(results || section === "Workspace") && (
              <div className="stats">
                <div>
                  {forms.length}
                  <small>Total forms</small>
                </div>
                <div>
                  {forms.filter((f) => f.live_revision).length}
                  <small>Published</small>
                </div>
                <div>
                  {forms.reduce((sum, f) => sum + f.responses, 0)}
                  <small>Responses</small>
                </div>
              </div>
            )}
            {home && forms.length > 0 && (
              <section className="recent">
                <div className="row between mb-4">
                  <h2>Recent forms</h2>
                  <Link href="/forms" className="row subtle">
                    View all <ChevronRight size={16} />
                  </Link>
                </div>
                <div className="cards">
                  {forms.slice(0, 3).map((f) => (
                    <article key={f.id}>
                      <Link
                        className="block"
                        href={"/builder/" + f.id}
                        aria-label={"Edit " + f.title}
                      >
                        <Cover index={f.cover} />
                      </Link>
                      <div className="cardBody">
                        <div className="row between">
                          <Link
                            className="truncate"
                            title={f.title}
                            href={"/builder/" + f.id}
                          >
                            {f.title}
                          </Link>
                          {dots(f)}
                        </div>
                        <div className="row meta">
                          <Status f={f} />
                          <Link href={"/results/" + f.id}>
                            {f.responses} response{f.responses === 1 ? "" : "s"}
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
            <div className="listHead row between">
              <h2>
                {results ? "Form results" : "All forms"}{" "}
                <span className="count">{rows.length}</span>
              </h2>
              <div className="row tools">
                <label className="inlineSearch">
                  <Search size={16} />
                  <input
                    aria-label="Search list"
                    placeholder="Search..."
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <label className="btn small">
                  <SlidersHorizontal />
                  {filter === "All" ? "Filter" : filter}
                  <select
                    value={filter}
                    aria-label="Filter forms"
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    {["All", "Published", "Draft", "Starred"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label className="btn small">
                  <ArrowUpDown />
                  {sort === "Last edited" ? "Sort" : sort}
                  <select
                    value={sort}
                    aria-label="Sort forms"
                    onChange={(e) => order(e.target.value)}
                  >
                    {["Last edited", "Name", "Responses"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            {rows.length ? (
              <div className="tableWrap">
                <table>
                  <thead>
                    <tr>
                      <th>Form name</th>
                      <th>Status</th>
                      <th>Responses</th>
                      <th>Last edited</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((f) => (
                      <tr key={f.id}>
                        <td>
                          <Link
                            className="row formLink"
                            href={
                              (results ? "/results/" : "/builder/") +
                              f.id +
                              (settings ? "?design=1" : "")
                            }
                          >
                            <Tile f={f} />
                            <span className="truncate">{f.title}</span>
                          </Link>
                        </td>
                        <td>
                          <Status f={f} />
                        </td>
                        <td>
                          <Link
                            className="row answerCount"
                            href={"/results/" + f.id}
                          >
                            <Inbox size={15} />
                            {f.responses}
                          </Link>
                        </td>
                        <td className="muted">{relative(f.updated_at)}</td>
                        <td>{dots(f)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty">
                <FileText />
                <h2>
                  {forms.length
                    ? "No matching forms"
                    : "Create your first form"}
                </h2>
                <button
                  className="btn"
                  onClick={() => {
                    if (forms.length) {
                      search("");
                      setFilter("All");
                    } else open("create");
                  }}
                >
                  {forms.length ? "Clear filters" : "Get started"}
                </button>
              </div>
            )}
          </div>
        )}
      </main>
      {menu && selected && (
        <div className="menu" style={menu}>
          <Link href={"/builder/" + selected.id}>
            <Pencil />
            Edit form
          </Link>
          <Link href={"/results/" + selected.id}>
            <ChartColumn />
            View results
          </Link>
          <button onClick={() => open("rename")}>
            <FileText />
            Rename
          </button>
          <button onClick={() => favorite(selected)}>
            <Star />
            {favorites.includes(selected.id) ? "Unstar" : "Star"}
          </button>
          <button onClick={() => mutate("duplicate")}>
            <Copy />
            Duplicate
          </button>
          {selected.live_revision && (
            <button onClick={() => open("share")}>
              <Link2 />
              Share link
            </button>
          )}
          {selected.live_revision !== selected.revision && (
            <button onClick={() => mutate("publish")}>
              <Globe />
              {selected.live_revision ? "Publish edits" : "Publish"}
            </button>
          )}
          {selected.live_revision && (
            <button onClick={() => open("unpublish")}>
              <EyeOff />
              Unpublish
            </button>
          )}
          <button className="error" onClick={() => open("delete")}>
            <Trash2 />
            Delete
          </button>
        </div>
      )}
      {(dialog === "create" || dialog === "rename") && (
        <Modal
          title={dialog === "create" ? "Create a form" : "Rename form"}
          close={close}
        >
          {dialogError && (
            <p className="error mb-3" role="alert">
              {dialogError}
            </p>
          )}
          <NameForm
            busy={busy}
            name={dialog === "create" ? "" : selected!.title}
            close={close}
            save={(v) => mutate(dialog, v)}
          />
        </Modal>
      )}
      {dialog === "share" && <Share f={selected!} close={close} />}
      {(dialog === "delete" || dialog === "unpublish") && (
        <Confirm
          title={dialog === "delete" ? "Delete form?" : "Unpublish form?"}
          close={close}
          action={() => mutate(dialog)}
          label={dialog === "delete" ? "Delete" : "Unpublish"}
        >
          {dialog === "delete"
            ? "This permanently removes the form and all its responses."
            : "The public link will stop accepting responses."}{" "}
          <strong>{selected?.title}</strong>
        </Confirm>
      )}
      {dialog === "profile" && (
        <Modal title="Your profile" close={close}>
          {profile}
        </Modal>
      )}
      {dialog === "help" && (
        <Modal title="Help & shortcuts" close={close}>
          <div className="grid gap-4">
            <p>Press ⌘ K or Ctrl K to find a form.</p>
            <p>
              Use the grip beside a question to move it. With the keyboard,
              press Space, move with the arrow keys, then press Space again.
            </p>
            <p>
              Preview a draft anytime. Publish edits to update the public link.
            </p>
            <p>
              In a form, press Enter or → to advance. Use ↑ or ↓ to select an
              option. Use Ctrl or ⌘ + Enter after a long answer.
            </p>
          </div>
        </Modal>
      )}
      {dialog === "search" && (
        <Modal title="Search forms" close={close}>
          <input
            autoFocus
            placeholder="Type a form name"
            className="field mb-3"
            value={term}
            onChange={(e) => find(e.target.value)}
          />
          {forms
            .filter((f) => f.title.toLowerCase().includes(term.toLowerCase()))
            .map((f) => (
              <Link
                className="row searchItem"
                key={f.id}
                href={"/builder/" + f.id}
              >
                <Tile f={f} />
                <span className="truncate">{f.title}</span>
                <ArrowUpRight className="ml-auto" />
              </Link>
            ))}
          {!forms.some((f) =>
            f.title.toLowerCase().includes(term.toLowerCase()),
          ) && <p>No forms found.</p>}
        </Modal>
      )}
    </div>
  );
}
