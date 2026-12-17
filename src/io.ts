import { Zip, ZipPassThrough, strToU8 } from "fflate";
import { plan, safe, type Job, type Frame } from "./model.ts";
declare const WORKER: string;
export async function readFiles(files: File[], progress: (n: number) => void) {
  const url = URL.createObjectURL(
    new Blob([WORKER], { type: "text/javascript" }),
  );
  const w = new Worker(url);
  const frames: Frame[] = [];
  try {
    return await new Promise<Frame[]>((resolve, reject) => {
      w.onerror = reject;
      w.onmessage = ({ data }) => {
        frames.push(data);
        progress(frames.length);
        if (frames.length === files.length) resolve(frames);
      };
      w.postMessage(files);
    });
  } finally {
    w.terminate();
    URL.revokeObjectURL(url);
  }
}
export function db(op: "save" | "load" | "clear", job?: Job) {
  return new Promise<Job | undefined>((resolve, reject) => {
    const req = indexedDB.open("framequota-session", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("jobs");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const conn = req.result;
      const t = conn.transaction(
        "jobs",
        op === "load" ? "readonly" : "readwrite",
      );
      const store = t.objectStore("jobs");
      const query =
        op === "save"
          ? store.put(job, "current")
          : op === "load"
            ? store.get("current")
            : store.delete("current");
      t.oncomplete = () => {
        resolve(query.result as Job);
        conn.close();
      };
      t.onabort = () => {
        reject(t.error);
        conn.close();
      };
    };
  });
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function exportJob(
  job: Job,
  status: (s: string) => void,
  brief = false,
) {
  const { entries, sheet, notes } = plan(job);
  const size = entries.reduce((n, e) => n + e.file.size, 0);
  const filename = safe(job.name) + (brief ? "-brief" : "-package") + ".zip";
  let stream: FileSystemWritableFileStream | undefined;
  if (!brief && size > 300e6) {
    const picker = (window as any).showSaveFilePicker;
    if (!picker || size > 3900e6) {
      const folderPicker = (window as any).showDirectoryPicker;
      if (!folderPicker)
        throw Error(
          "For large exports use desktop Chrome or Edge, or download the editor brief.",
        );
      const root = await folderPicker({ mode: "readwrite" });
      const dir = await root.getDirectoryHandle("FrameQuota-" + Date.now(), {
        create: true,
      });
      for (const [idx, e] of [
        ...entries,
        { file: new Blob([sheet]), path: "shots.csv" },
        { file: new Blob([notes]), path: "editor.txt" },
      ].entries()) {
        status("Copying file " + (idx + 1) + " of " + (entries.length + 2));
        const parts = e.path.split("/"),
          name = parts.pop()!;
        let dest = dir;
        for (const part of parts)
          dest = await dest.getDirectoryHandle(part, { create: true });
        const writer = await (
          await dest.getFileHandle(name, { create: true })
        ).createWritable();
        await e.file.stream().pipeTo(writer);
      }
      return;
    }
    stream = await (await picker({ suggestedName: filename })).createWritable();
  }
  const parts: BlobPart[] = [];
  let pending = Promise.resolve();
  const zip = new Zip((err, data) => {
    if (err) throw err;
    if (stream)
      pending = pending.then(() =>
        stream!.write(data as Uint8Array<ArrayBuffer>),
      );
    else parts.push(data as Uint8Array<ArrayBuffer>);
  });
  try {
    for (const [path, body] of [
      ["shots.csv", sheet],
      ["editor.txt", notes],
    ]) {
      const file = new ZipPassThrough(path);
      zip.add(file);
      file.push(strToU8(body), true);
    }
    if (!brief)
      for (const [idx, e] of entries.entries()) {
        status("Packing " + (idx + 1) + " of " + entries.length);
        const part = new ZipPassThrough(e.path);
        zip.add(part);
        for (let offset = 0; offset < e.file.size; offset += 2 ** 20) {
          part.push(
            new Uint8Array(
              await e.file.slice(offset, offset + 2 ** 20).arrayBuffer(),
            ),
          );
          await pending;
        }
        part.push(new Uint8Array(), true);
      }
    zip.end();
    await pending;
    if (stream) await stream.close();
    else download(new Blob(parts, { type: "application/zip" }), filename);
  } catch (e) {
    await stream?.abort();
    throw e;
  }
}
