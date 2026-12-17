import React, { useState as state, useEffect as effect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Aperture,
  Keyboard,
  Import,
  Download,
  SlidersHorizontal,
  House,
  Sofa,
  CookingPot,
  BedDouble,
  Bath,
  Trees,
  Layers,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Grid2X2,
  Grid3X3,
  X,
  Plus,
  ImageOff,
  HardDrive,
  FolderOpen,
  Maximize,
  AlertTriangle,
  Images,
  Undo2,
  Trash2,
  Menu,
} from "lucide-react";
import {
  group,
  rooms,
  count,
  check,
  cover,
  type Frame,
  type Job,
  type Angle,
} from "./model.ts";
import { readFiles, db, exportJob } from "./io.ts";
declare const PHOTOS: Record<number, string>;
const icons = [House, Sofa, CookingPot, BedDouble, Bath, Trees];
const demo: Job = {
  name: "Juniper House",
  notes: "",
  demo: true,
  rooms: rooms(12).map((r, i) => ({ ...r, target: [2, 3, 1, 2, 2, 2][i] })),
  shots: [
    [7, 0, 1],
    [12, 1, 1],
    [4, 2, 1],
    [2, 1, 0],
    [14, 3, 1],
    [19, 4, 0],
    [6, 5, 1],
    [3, 1, 1],
    [16, 0, 0],
    [11, 0, 1],
    [13, 3, 0],
    [8, 5, 0],
    [5, 1, 1],
    [22, 4, 1],
    [10, 0, 0],
    [20, 1, 0],
    [23, 4, 0],
    [17, 0, 0],
  ].map(([photo, room, pick], i) => {
    const file = new File(
      [
        Uint8Array.from(atob(PHOTOS[photo].split(",")[1]), (c) =>
          c.charCodeAt(0),
        ),
      ],
      "DSC_" + (4101 + i) + ".jpg",
      { type: "image/jpeg" },
    );
    return { id: i + 1, room, pick: !!pick, frames: [{ file, thumb: file }] };
  }),
};
function Photo({ frame }: { frame: Frame }) {
  const [url, set] = state("");
  effect(() => {
    if (!frame.thumb) {
      set("");
      return;
    }
    const u = URL.createObjectURL(frame.thumb);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [frame]);
  return url ? (
    <img
      loading="lazy"
      src={url}
      alt={frame.file.name}
      onError={() => set("")}
    />
  ) : (
    <span className="empty">
      <ImageOff />
      No preview
    </span>
  );
}
const keys = [
  ["← →", "Move between angles"],
  ["Space", "Toggle pick"],
  ["1 – 9", "Assign room by number"],
  ["0", "Clear room"],
  ["Enter", "Inspect angle"],
  ["C", "Compare angles"],
  ["Ctrl / ⌘ Z", "Undo edit"],
  ["Esc", "Close dialog"],
  ["?", "View shortcuts"],
];
function App() {
  const [job, set] = state(demo),
    [history, hist] = state<Job[]>([]),
    [modal, open] = state(""),
    [filter, filterBy] = state(-2),
    [tab, choose] = state(0),
    [large, grid] = state(false),
    [focus, aim] = state(1),
    [comparing, compare] = state<number[]>([]),
    [busy, progress] = state(""),
    [msg, notify] = state(""),
    [status, saveStatus] = state(""),
    [ready, init] = state(false),
    [frame, show] = state(0),
    [drawer, toggle] = state(false);
  const [draft, edit] = state(demo),
    [files, stage] = state<File[]>([]),
    [mode, groupBy] = state(0),
    [confirm, agree] = state(false);
  const input = useRef<HTMLInputElement>(null),
    folder = useRef<HTMLInputElement>(null);
  const { shots } = job,
    { picks, counts, issues } = check(job),
    total = count(job);
  const list = shots.filter((s) => filter === -2 || s.room === filter);
  const visible = list.filter((s) => tab === 0 || (tab === 1) === s.pick);
  const current = shots.find((s) => s.id === focus) || visible[0] || shots[0];
  const active = visible.includes(current) ? current : visible[0];
  const index = visible.indexOf(active);
  const fileCount = picks.reduce((n, s) => n + s.frames.length, 0);
  const session = useRef(0);
  const clearing = useRef(false);
  effect(() => {
    db("load")
      .then((saved) => {
        if (saved?.shots?.length) set(saved);
      })
      .catch(() => saveStatus("Session only"))
      .finally(() => init(true));
  }, []);
  effect(() => {
    if (!ready || job.demo || clearing.current) return;
    const id = ++session.current;
    saveStatus("Saving locally…");
    const timer = setTimeout(
      () =>
        !clearing.current &&
        db("save", job)
          .then(() => {
            if (id === session.current) saveStatus("Saved on device");
          })
          .catch(() => saveStatus("Session only · storage full")),
      400,
    );
    return () => clearTimeout(timer);
  }, [job, ready]);
  effect(() => {
    if (!msg) return;
    const t = setTimeout(() => notify(""), 4300);
    return () => clearTimeout(t);
  }, [msg]);
  function change(next: Job) {
    hist((h) => [job, ...h.slice(0, 29)]);
    set(next);
  }
  function undo() {
    if (history.length) {
      set(history[0]);
      hist(history.slice(1));
      filterBy(-2);
      choose(0);
      compare([]);
      open("");
    }
  }
  function patch(id: number, data: Partial<Angle>) {
    change({
      ...job,
      shots: shots.map((s) => (s.id === id ? { ...s, ...data } : s)),
    });
  }
  function reset(next: Job) {
    hist([]);
    set(next);
    filterBy(-2);
    choose(0);
    compare([]);
    aim(1);
    open("");
    stage([]);
    toggle(false);
  }
  function start(fs: File[] = []) {
    groupBy(0);
    stage(
      fs.filter((f) =>
        /\.(jpe?g|webp|png|arw|cr[23]|dng|nef|orf|raf|rw2|pef|srw|tiff?)$/i.test(
          f.name,
        ),
      ),
    );
    edit({
      ...demo,
      name: fs[0]?.webkitRelativePath?.split("/")[0] || "New property",
      rooms: rooms(25),
    });
    open("Import shoot");
    toggle(false);
  }
  function inspect(s: Angle) {
    aim(s.id);
    show(s.frames.indexOf(cover(s)));
    open("Inspect angle");
  }
  function settings() {
    edit(job);
    open("Package settings");
    toggle(false);
  }
  function go(d: number) {
    if (!visible.length) return;
    const next = visible[(index + d + visible.length) % visible.length];
    aim(next.id);
    if (modal) inspect(next);
    document
      .getElementById("shot" + next.id)
      ?.scrollIntoView({ block: "nearest" });
  }
  function selectRoom(i: number) {
    filterBy(i);
    choose(0);
    toggle(false);
  }
  function pick(s: Angle) {
    patch(s.id, { pick: !s.pick });
  }
  function pair(s: Angle) {
    if (!comparing.length) {
      compare([s.id]);
      notify("Select a second angle to compare");
      return;
    }
    if (comparing[0] === s.id) {
      compare([]);
      return;
    }
    compare([comparing[0], s.id]);
    notify("");
    open("Compare angles");
  }
  function close() {
    open("");
    compare([]);
    stage([]);
    toggle(false);
    notify("");
  }
  effect(() => {
    const listener = (e: KeyboardEvent) => {
      if (busy) return;
      if (e.key === "Escape") {
        close();
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if (modal && modal !== "Inspect angle") return;
      if (e.key === "?" && !modal) open("Keyboard shortcuts");
      if (e.key === "z" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        undo();
        return;
      }
      const selected = modal ? current : active;
      if (!selected) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        go(e.key === "ArrowLeft" ? -1 : 1);
      }
      if (e.key === " ") {
        e.preventDefault();
        pick(selected);
      }
      if (
        e.key === "Enter" &&
        !modal &&
        !(e.target instanceof HTMLButtonElement)
      )
        inspect(selected);
      if (e.key === "c" && !modal) pair(selected);
      if (/^[0-9]$/.test(e.key) && +e.key <= job.rooms.length)
        patch(selected.id, { room: +e.key - 1 });
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  });
  async function load() {
    try {
      progress("Reading metadata…");
      const frames = await readFiles(files, (n) =>
        progress("Reading " + n + " / " + files.length),
      );
      const next = {
        ...draft,
        demo: false,
        shots: group(frames, mode),
        notes: "",
      };
      reset(next);
      const n = frames.filter((f) => !f.thumb).length;
      notify(
        next.shots.length +
          " angles imported" +
          (n ? " · " + n + " without previews" : ""),
      );
    } catch {
      notify("Could not read this shoot. Try fewer files in desktop Chrome.");
    } finally {
      progress("");
    }
  }
  async function pack(brief: boolean) {
    try {
      progress("Preparing package…");
      await exportJob(job, progress, brief);
      close();
      notify("Export prepared · check your downloads or chosen location");
    } catch (e) {
      notify(
        e instanceof Error ? e.message : "Export failed. Try the editor brief.",
      );
    } finally {
      progress("");
    }
  }
  function reorganize(s: Angle, split: boolean) {
    const idx = shots.indexOf(s),
      next = shots[idx + 1],
      max = Math.max(...shots.map((x) => x.id));
    const copy = shots.slice();
    if (split)
      copy.splice(
        idx,
        1,
        ...s.frames.map((f, i) => ({
          ...s,
          id: i ? max + i : s.id,
          frames: [f],
          review: false,
        })),
      );
    else if (next)
      copy.splice(idx, 2, {
        ...s,
        frames: [...s.frames, ...next.frames],
        review: false,
        pick: s.pick || next.pick,
        room: s.room < 0 ? next.room : s.room,
      });
    change({ ...job, shots: copy });
    show(0);
  }
  const target = count(draft);
  const valid =
    draft.name.trim() &&
    target > 0 &&
    draft.rooms.every((r) => r.name.trim() && r.target >= 0 && r.target <= 999);
  const assignment = (s: Angle) => (
    <label className="assignment" title="Assign room">
      <span>{job.rooms[s.room]?.name || "Unassigned"}</span>
      <ChevronDown size={13} />
      <select
        aria-label={"Room for angle " + s.id}
        value={s.room}
        onChange={(e) => {
          patch(s.id, { room: +e.target.value });
          e.currentTarget.blur();
        }}
      >
        <option value={-1}>Unassigned</option>
        {job.rooms.map((r, i) => (
          <option value={i} key={i}>
            {r.name}
          </option>
        ))}
      </select>
    </label>
  );
  const pickButton = (s: Angle) => (
    <button className={s.pick ? "primary" : ""} onClick={() => pick(s)}>
      <Check />
      {s.pick ? "Picked" : "Pick angle"}
    </button>
  );
  const title =
    filter === -2 ? "All angles" : job.rooms[filter]?.name || "Unassigned";
  if (!ready) return <div className="empty">Opening FrameQuota…</div>;
  return (
    <div
      className="workspace"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!busy && e.dataTransfer.files.length)
          start([...e.dataTransfer.files]);
      }}
    >
      <header>
        <button
          className="icon mobile"
          title="Rooms"
          onClick={() => toggle(!drawer)}
        >
          <Menu />
        </button>
        <strong className="brand">
          <Aperture />
          FrameQuota
        </strong>
        <button className="project plain" onClick={() => open("Shoot")}>
          <span>{job.name}</span>
          <ChevronDown />
        </button>
        {job.demo && <small className="sample">Sample</small>}
        <div className="grow" />
        <button
          className="icon"
          title="Keyboard shortcuts"
          onClick={() => open("Keyboard shortcuts")}
        >
          <Keyboard />
        </button>
        <button onClick={() => start()} title="Import shoot">
          <Import />
          <span>Import</span>
        </button>
        <button
          className="primary"
          disabled={!picks.length}
          onClick={() => {
            agree(false);
            open("Export package");
          }}
          title="Export package"
        >
          <Download />
          <span>Export package</span>
        </button>
      </header>
      {drawer && <div className="shade" onClick={() => toggle(false)} />}
      <aside className={drawer ? "drawer" : ""}>
        <div className="quota">
          <div className="row">
            <b>Package</b>
            <button
              className="icon"
              title="Package settings"
              onClick={settings}
            >
              <SlidersHorizontal />
            </button>
          </div>
          <div className="number">
            {picks.length} <span>/ {total}</span>
            <em>angles</em>
          </div>
          <div className={"meter " + (picks.length > total ? "over" : "")}>
            {Array.from({ length: Math.min(50, total) }, (_, i) => (
              <i
                key={i}
                className={
                  i < Math.round((Math.min(50, total) * picks.length) / total)
                    ? "lit"
                    : ""
                }
              />
            ))}
          </div>
          <div className="hint">
            {total === picks.length
              ? issues.length
                ? "Check room coverage"
                : "Package complete"
              : Math.abs(total - picks.length) +
                (total > picks.length ? " more to pick" : " over target")}
          </div>
        </div>
        <nav>
          <div className="section">Room coverage</div>
          <button
            className={filter === -2 ? "on" : ""}
            onClick={() => selectRoom(-2)}
          >
            <Grid2X2 />
            All angles<span>{shots.length}</span>
          </button>
          {job.rooms.map((r, i) => {
            const Icon = icons[i] || House;
            return (
              <button
                key={i}
                className={filter === i ? "on" : ""}
                onClick={() => selectRoom(i)}
                title={(i < 9 ? i + 1 + " · " : "") + r.name}
              >
                <Icon />
                <div>{r.name}</div>
                <span
                  className={
                    counts[i] > r.target
                      ? "warn"
                      : counts[i] === r.target
                        ? "green"
                        : ""
                  }
                >
                  {counts[i] === r.target ? <Check size={13} /> : null}
                  {counts[i]}/{r.target}
                </span>
              </button>
            );
          })}
          {shots.some((s) => s.room < 0) && (
            <button
              className={filter === -1 ? "on" : ""}
              onClick={() => selectRoom(-1)}
            >
              <FolderOpen />
              Unassigned<span>{shots.filter((s) => s.room < 0).length}</span>
            </button>
          )}
          <button className="manage" onClick={settings}>
            <Plus />
            Edit rooms
          </button>
        </nav>
        <div className="privacy">
          <HardDrive />
          <div>
            {job.demo ? "Local processing" : status}
            <small>Photos stay on this device</small>
          </div>
        </div>
      </aside>
      <main>
        <div className="heading">
          <div>
            <h1>{title}</h1>
            <p>
              {list.length} angles <i>·</i>{" "}
              {list.reduce((n, s) => n + s.frames.length, 0)} source files
            </p>
          </div>
          <div className="grow" />
          <button
            className={comparing.length ? "highlight" : ""}
            onClick={() =>
              comparing.length ? close() : active && pair(active)
            }
            disabled={!comparing.length && !active}
          >
            <Columns2 />
            {comparing.length ? "Cancel" : "Compare"}
          </button>
          <div className="seg">
            <button
              className={!large ? "chosen" : ""}
              title="Compact grid"
              onClick={() => grid(false)}
            >
              <Grid3X3 />
            </button>
            <button
              className={large ? "chosen" : ""}
              title="Large grid"
              onClick={() => grid(true)}
            >
              <Grid2X2 />
            </button>
          </div>
        </div>
        <div className="tabs">
          {["All", "Picked", "Unpicked"].map((t, i) => (
            <button
              key={i}
              className={tab === i ? "here" : ""}
              onClick={() => choose(i)}
            >
              {t}
              <small>
                {i
                  ? list.filter((s) => s.pick === (i === 1)).length
                  : list.length}
              </small>
            </button>
          ))}
          <div className="grow" />
          <button
            title="Undo edit"
            className="icon"
            disabled={!history.length}
            onClick={undo}
          >
            <Undo2 />
          </button>
        </div>
        {comparing.length > 0 && (
          <div className="notice">
            Comparing angle {comparing[0]} · Click a second photo
          </div>
        )}
        <div className={"grid " + (large ? "large" : "")}>
          {visible.map((s) => (
            <article
              id={"shot" + s.id}
              key={s.id}
              className={
                (s.pick ? "picked " : "") +
                (s === active ? "active " : "") +
                (comparing.includes(s.id) ? "marked" : "")
              }
              onClick={(e) => {
                aim(s.id);
                if (e.target instanceof HTMLButtonElement) e.target.blur();
              }}
            >
              <div className="visual">
                <button
                  className="photo"
                  title={comparing.length ? "Compare" : "Inspect angle"}
                  onClick={() => (comparing.length ? pair(s) : inspect(s))}
                >
                  <Photo frame={cover(s)} />
                  <Maximize className="expand" />
                </button>
                {(s.frames.length > 1 || s.review) && (
                  <span className="stack">
                    <Layers />
                    {s.frames.length}
                    {s.review ? " · Review" : ""}
                  </span>
                )}
                <button
                  className="tick"
                  title={(s.pick ? "Unpick" : "Pick") + " angle " + s.id}
                  aria-pressed={s.pick}
                  onClick={() => pick(s)}
                >
                  {s.pick && <Check />}
                </button>
              </div>
              <div className="caption">
                <button
                  className="plain filename"
                  onClick={() => inspect(s)}
                  title={cover(s).file.name}
                >
                  {cover(s).file.name}
                </button>
                {assignment(s)}
              </div>
            </article>
          ))}
        </div>
        {!visible.length && (
          <div className="empty">
            <Images />
            No angles in this view
            <button onClick={() => selectRoom(-2)}>Show all angles</button>
          </div>
        )}
      </main>
      <footer>
        <span>
          <kbd>←</kbd>
          <kbd>→</kbd> Navigate
        </span>
        <span>
          <kbd>Space</kbd> Pick
        </span>
        <span>
          <kbd>1–{Math.min(9, job.rooms.length)}</kbd> Assign room
        </span>
        <span>
          <kbd>Enter</kbd> Inspect
        </span>
        <div className="grow" />
        <span>
          {fileCount} of {shots.reduce((n, s) => n + s.frames.length, 0)} files
          selected
        </span>
      </footer>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) close();
          }}
        >
          <section
            role="dialog"
            aria-label={modal}
            aria-modal="true"
            className={
              ["Compare angles", "Inspect angle"].includes(modal) ? "wide" : ""
            }
          >
            <div className="row dialogtitle">
              <h2>{modal}</h2>
              <button className="icon" onClick={close} title="Close">
                <X />
              </button>
            </div>
            {modal === "Keyboard shortcuts" &&
              keys.map(([k, a]) => (
                <div className="row key" key={k}>
                  {a}
                  <kbd>{k}</kbd>
                </div>
              ))}
            {modal === "Shoot" && (
              <>
                <h3>{job.name}</h3>
                <p>
                  {job.demo
                    ? "Sample shoot · Illustrations for practice. Changes reset on reload."
                    : "Your current shoot is stored locally when space permits."}
                </p>
                <div className="actions">
                  <button onClick={settings}>Package settings</button>
                  <button className="primary" onClick={() => start()}>
                    Import shoot
                  </button>
                </div>
                {!job.demo && (
                  <button onClick={() => open("Clear local shoot")}>
                    <Trash2 />
                    Clear local shoot
                  </button>
                )}
              </>
            )}
            {modal === "Clear local shoot" && (
              <>
                <p>
                  Remove the saved project and return to the sample. Original
                  files on disk will stay untouched.
                </p>
                <button
                  onClick={async () => {
                    try {
                      clearing.current = true;
                      await db("clear");
                      reset(demo);
                    } catch {
                      notify("Could not clear local storage");
                    } finally {
                      clearing.current = false;
                    }
                  }}
                >
                  Clear project
                </button>
              </>
            )}
            {modal === "Compare angles" && (
              <div className="split">
                {comparing
                  .map((id) => shots.find((s) => s.id === id)!)
                  .map((s) => (
                    <div key={s.id}>
                      <Photo frame={cover(s)} />
                      <p>
                        {cover(s).file.name} · {s.frames.length} files
                      </p>
                      <div className="row">
                        {assignment(s)}
                        {pickButton(s)}
                      </div>
                    </div>
                  ))}
              </div>
            )}
            {modal === "Inspect angle" && (
              <>
                <div className="preview">
                  <button
                    className="icon"
                    title="Previous angle"
                    onClick={() => go(-1)}
                  >
                    <ChevronLeft />
                  </button>
                  <Photo frame={current.frames[frame] || cover(current)} />
                  <button
                    className="icon"
                    title="Next angle"
                    onClick={() => go(1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <div className="frames">
                  {current.frames.map((f, i) => (
                    <button
                      key={i}
                      className={i === frame ? "highlight" : ""}
                      onClick={() => show(i)}
                    >
                      {f.file.name}
                    </button>
                  ))}
                </div>
                <div className="row wrap">
                  {assignment(current)}
                  <div className="grow" />
                  {current.review && (
                    <button
                      onClick={() => patch(current.id, { review: false })}
                    >
                      Verify group
                    </button>
                  )}
                  {current.frames.length > 1 && (
                    <button onClick={() => reorganize(current, true)}>
                      Split group
                    </button>
                  )}
                  {shots.indexOf(current) < shots.length - 1 && (
                    <button
                      title={
                        "Merge with " +
                        cover(shots[shots.indexOf(current) + 1]).file.name
                      }
                      onClick={() => reorganize(current, false)}
                    >
                      Join next
                    </button>
                  )}
                  {pickButton(current)}
                </div>
              </>
            )}
            {["Import shoot", "Package settings"].includes(modal) && (
              <>
                {modal === "Import shoot" && (
                  <>
                    <input
                      hidden
                      multiple
                      ref={input}
                      type="file"
                      onChange={(e) => {
                        stage(
                          [...(e.target.files || [])].filter((f) =>
                            /\.(jpe?g|webp|png|arw|cr[23]|dng|nef|orf|raf|rw2|pef|srw|tiff?)$/i.test(
                              f.name,
                            ),
                          ),
                        );
                        e.target.value = "";
                      }}
                    />
                    <input
                      hidden
                      multiple
                      ref={folder}
                      type="file"
                      {...{ webkitdirectory: "" }}
                      onChange={(e) => start([...(e.target.files || [])])}
                    />
                    <div className="drop">
                      <FolderOpen />
                      <b>
                        {files.length
                          ? files.length + " photos ready"
                          : "Drop photos here"}
                      </b>
                      <span>JPEG, PNG, WebP or RAW with embedded previews</span>
                      <div>
                        <button onClick={() => input.current?.click()}>
                          Choose files
                        </button>{" "}
                        <button onClick={() => folder.current?.click()}>
                          Choose folder
                        </button>
                      </div>
                    </div>
                    <label>
                      Exposure grouping
                      <select
                        value={mode}
                        onChange={(e) => groupBy(+e.target.value)}
                      >
                        {[0, 1, 3, 5, 7].map((n) => (
                          <option key={n} value={n}>
                            {n === 0
                              ? "Auto · time and exposure"
                              : n === 1
                                ? "Single frames"
                                : n + " consecutive files per angle"}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p>
                      Check suggested groups before export. RAW support depends
                      on the camera. Importing replaces the current local
                      session.
                    </p>
                  </>
                )}
                <label>
                  Property name
                  <input
                    maxLength={55}
                    value={draft.name}
                    onChange={(e) => edit({ ...draft, name: e.target.value })}
                  />
                </label>
                <div className="row">
                  <h3>Package · {target} angles</h3>
                  <div className="presets">
                    {[12, 15, 25, 35].map((n) => (
                      <button
                        key={n}
                        className={n === target ? "highlight" : ""}
                        onClick={() => {
                          const allocation = rooms(n);
                          edit({
                            ...draft,
                            rooms: draft.rooms.map((r, i) => ({
                              ...r,
                              target: allocation[i]?.target || 0,
                            })),
                          });
                        }}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                {draft.rooms.map((r, i) => (
                  <div key={i} className="row edit">
                    <small>{i + 1}</small>
                    <input
                      aria-label={"Room " + (i + 1)}
                      maxLength={26}
                      value={r.name}
                      onChange={(e) =>
                        edit({
                          ...draft,
                          rooms: draft.rooms.map((x, j) =>
                            i === j ? { ...x, name: e.target.value } : x,
                          ),
                        })
                      }
                    />
                    <input
                      type="number"
                      min="0"
                      max="999"
                      aria-label={"Target " + (i + 1)}
                      value={r.target || ""}
                      placeholder="0"
                      onChange={(e) =>
                        edit({
                          ...draft,
                          rooms: draft.rooms.map((x, j) =>
                            i === j
                              ? { ...x, target: Math.trunc(+e.target.value) }
                              : x,
                          ),
                        })
                      }
                    />
                  </div>
                ))}
                <button
                  className="plain"
                  onClick={() =>
                    edit({
                      ...draft,
                      rooms: [...draft.rooms, { name: "New room", target: 1 }],
                    })
                  }
                >
                  <Plus />
                  Add room
                </button>
                <div className="actions">
                  <button onClick={close}>Cancel</button>
                  <button
                    className="primary"
                    disabled={
                      !valid || (modal === "Import shoot" && !files.length)
                    }
                    onClick={() => {
                      if (modal === "Import shoot") load();
                      else {
                        change(draft);
                        close();
                      }
                    }}
                  >
                    {modal === "Import shoot"
                      ? "Start selection"
                      : "Save changes"}
                  </button>
                </div>
              </>
            )}
            {modal === "Export package" && (
              <>
                <h3>
                  {job.name} {job.demo ? "· Sample" : ""}
                </h3>
                <p>
                  {picks.length} / {total} angles · {fileCount} originals ·{" "}
                  {(
                    picks
                      .flatMap((s) => s.frames)
                      .reduce((n, f) => n + f.file.size, 0) / 1e6
                  ).toFixed(1)}{" "}
                  MB
                </p>
                {issues.length ? (
                  <div className="warning">
                    <b>
                      <AlertTriangle />
                      Check coverage
                    </b>
                    {issues.map((x, i) => (
                      <div key={i}>{x}</div>
                    ))}
                    <label>
                      <input
                        type="checkbox"
                        checked={confirm}
                        onChange={(e) => agree(e.target.checked)}
                      />
                      Export with these differences
                    </label>
                  </div>
                ) : (
                  <b className="green">All room targets met</b>
                )}
                <label>
                  Editor instructions
                  <textarea
                    value={job.notes}
                    placeholder="Add delivery notes or editing requests…"
                    onChange={(e) => set({ ...job, notes: e.target.value })}
                  />
                </label>
                <p>
                  The brief includes a CSV and editor notes. The full package
                  also includes each selected original grouped by room and
                  angle. For exports over 300 MB, use desktop Chrome or Edge.
                </p>
                <div className="actions">
                  <button onClick={() => pack(true)}>Brief only</button>
                  <button
                    className="primary"
                    disabled={!!issues.length && !confirm}
                    onClick={() => pack(false)}
                  >
                    <Download />
                    Full package
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
      {busy && (
        <div className="overlay">
          <div className="toast">{busy}</div>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
