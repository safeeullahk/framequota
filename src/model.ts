export type Frame = {
  file: File;
  thumb?: Blob;
  time?: number;
  ev?: number;
  camera?: string;
};
export type Angle = {
  id: number;
  frames: Frame[];
  room: number;
  pick: boolean;
  review?: boolean;
};
export type Job = {
  name: string;
  rooms: { name: string; target: number }[];
  shots: Angle[];
  demo?: boolean;
  notes: string;
};
export const roomNames = [
  "Exterior",
  "Living room",
  "Kitchen",
  "Bedroom",
  "Bathroom",
  "Backyard",
];
export function rooms(size: number) {
  const weights = [0.18, 0.19, 0.15, 0.22, 0.12, 0.14];
  let prev = 0,
    total = 0;
  return roomNames.map((name, i) => {
    total += weights[i] * size;
    const target = Math.round(total) - prev;
    prev += target;
    return { name, target };
  });
}
export const count = (job: Job) => job.rooms.reduce((n, r) => n + r.target, 0);
export function check(job: Job) {
  const picks = job.shots.filter((s) => s.pick);
  const counts = job.rooms.map(
    (_, i) => picks.filter((s) => s.room === i).length,
  );
  const issues = job.rooms.flatMap((r, i) => {
    const d = counts[i] - r.target;
    return d
      ? [r.name + " · " + Math.abs(d) + (d > 0 ? " extra" : " missing")]
      : [];
  });
  const missing = picks.filter((s) => s.room === -1).length;
  const review = picks.filter((s) => s.review).length;
  if (missing) issues.push(missing + " unassigned");
  if (review) issues.push(review + " groups to verify");
  return { picks, counts, issues };
}
export function group(input: Frame[], mode: number) {
  const list = input
    .slice()
    .sort(
      (a, b) =>
        (a.time ?? Infinity) - (b.time ?? Infinity) ||
        a.file.name.localeCompare(b.file.name, "en", { numeric: true }),
    );
  const out: Angle[] = [];
  for (const f of list) {
    const last = out.at(-1),
      prev = last?.frames.at(-1);
    const near =
      f.time != null &&
      prev?.time != null &&
      f.time - prev.time <= 3500 &&
      f.camera === prev.camera;
    const auto =
      near &&
      f.ev != null &&
      last!.frames.length < 7 &&
      last!.frames.every((x) => x.ev != null && Math.abs(x.ev - f.ev!) > 0.22);
    if (last && (mode ? last.frames.length < mode : auto)) last.frames.push(f);
    else out.push({ id: out.length + 1, frames: [f], pick: false, room: -1 });
  }
  for (const s of out)
    s.review = mode
      ? s.frames.length !== mode
      : ![1, 3, 5, 7].includes(s.frames.length);
  return out;
}
export function cover(s: Angle) {
  const ordered = s.frames.slice().sort((a, b) => (a.ev || 0) - (b.ev || 0));
  return ordered[Math.floor(ordered.length / 2)];
}
export const safe = (s: string) =>
  s
    .replace(/[^a-zA-Z0-9_. -]/g, "_")
    .replace(/^[. ]+|[. ]+$/g, "")
    .slice(0, 140) || "untitled";
export function plan(job: Job) {
  const { picks, issues } = check(job);
  const entries = picks.flatMap((s) =>
    s.frames.map((frame, i) => ({
      path:
        s.room +
        1 +
        "-" +
        safe(job.rooms[s.room]?.name || "Unassigned") +
        "/Angle-" +
        s.id +
        "/" +
        (i + 1) +
        "-" +
        safe(frame.file.name),
      file: frame.file,
      angle: s.id,
      room: job.rooms[s.room]?.name || "Unassigned",
    })),
  );
  const csv = (x: unknown) => {
    const v = String(x);
    return (
      '"' + (/^[\s=+@-]/.test(v) ? "'" : "") + v.replaceAll('"', '""') + '"'
    );
  };
  const sheet = [
    "Angle,Room,Original file,Package path",
    ...entries.map((e) =>
      [e.angle, e.room, e.file.name, e.path].map(csv).join(","),
    ),
  ].join("\r\n");
  const notes = [
    job.name,
    job.demo ? "Sample shoot" : "",
    picks.length +
      " of " +
      count(job) +
      " angles · " +
      entries.length +
      " source files",
    "Each Angle folder represents one final image. Review exposure groups before merging.",
    ...issues,
    "",
    job.notes,
    "",
    ...picks.map(
      (s) =>
        "Angle " +
        s.id +
        " / " +
        (job.rooms[s.room]?.name || "Unassigned") +
        " / " +
        s.frames.map((f) => f.file.name).join(" + "),
    ),
  ].join("\n");
  return { entries, sheet, notes };
}
