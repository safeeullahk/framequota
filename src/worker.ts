import exifr from "exifr";
import type { Frame } from "./model.ts";
async function read(file: File) {
  const m = await exifr
    .parse(file, {
      pick: [
        "DateTimeOriginal",
        "Model",
        "BodySerialNumber",
        "ExposureTime",
        "FNumber",
        "ISO",
        "ExposureCompensation",
        "ExposureBiasValue",
      ],
    })
    .catch(() => null);
  const f: Frame = { file };
  if (
    m?.DateTimeOriginal instanceof Date &&
    Number.isFinite(+m.DateTimeOriginal)
  )
    f.time = +m.DateTimeOriginal;
  f.camera = [
    m?.Model,
    m?.BodySerialNumber,
    file.name.split(".").pop()?.toLowerCase(),
  ].join("/");
  if (m?.ExposureTime > 0)
    f.ev = Math.log2((m.ExposureTime * (m.ISO || 100)) / (m.FNumber || 1) ** 2);
  else f.ev = m?.ExposureCompensation ?? m?.ExposureBiasValue;
  let source: Blob | undefined = file;
  if (!/\.(jpe?g|webp|png)$/i.test(file.name)) {
    source = undefined;
    try {
      let bytes = await exifr.thumbnail(file);
      if (bytes)
        source = new Blob([new Uint8Array(bytes)], { type: "image/jpeg" });
    } catch {}
    // Look for embedded JPEG previews in proprietary RAW containers.
    const data = new Uint8Array(
      await file.slice(0, 12 * 1024 * 1024).arrayBuffer(),
    );
    let start = -1;
    for (let i = 0; i < data.length - 2; i++) {
      if (data[i] !== 255) continue;
      if (data[i + 1] === 216 && data[i + 2] === 255) start = i;
      if (start >= 0 && data[i + 1] === 217) {
        if (i - start > (source?.size || 0))
          source = file.slice(start, i + 2, "image/jpeg");
        start = -1;
      }
    }
  }
  if (source)
    try {
      const b = await createImageBitmap(source);
      const ratio = Math.min(1, 1280 / Math.max(b.width, b.height));
      const canvas = new OffscreenCanvas(
        Math.max(1, Math.round(b.width * ratio)),
        Math.max(1, Math.round(b.height * ratio)),
      );
      canvas.getContext("2d")!.drawImage(b, 0, 0, canvas.width, canvas.height);
      b.close();
      f.thumb = await canvas.convertToBlob({
        type: "image/jpeg",
        quality: 0.85,
      });
    } catch {
      if (source !== file || /\.(jpe?g|webp|png)$/i.test(file.name))
        f.thumb = source;
    }
  return f;
}
onmessage = async ({ data }) => {
  for (const file of data) {
    try {
      postMessage(await read(file));
    } catch {
      postMessage({ file });
    }
  }
};
