import { test, expect } from "@playwright/test";
import { unzipSync } from "fflate";
import fs from "node:fs";
const url =
  process.env.FRAMEQUOTA_URL ||
  new URL("../docs/index.html", import.meta.url).href;
// Generate synthetic JPEGs with the same local sample renderer as the UI.
async function fixture(page, id) {
  const data = await page.evaluate((id) => window.drawSample(id), id);
  return {
    name: id + ".jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(data.split(",")[1], "base64"),
  };
}
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (err) => {
    throw err;
  });
  await page.goto(url);
  await expect(page.locator("article img")).toHaveCount(18);
});
test("sample comparison, exports and undo", async ({ page: p }) => {
  await p.getByText("Compare", { exact: true }).click();
  await p.locator("article .photo").nth(1).click();
  await expect(p.locator(".split img")).toHaveCount(2);
  await p.keyboard.press("Escape");
  await p.keyboard.press("Space");
  await expect(p.locator(".picked")).toHaveCount(8);
  await p.keyboard.press("Control+z");
  await expect(p.locator(".picked")).toHaveCount(9);
  await p.getByTitle("Export package").click();
  await expect(p.getByRole("button", { name: "Full package" })).toBeDisabled();
  await p.getByRole("checkbox").check();
  const wait = p.waitForEvent("download");
  await p.getByRole("button", { name: "Full package" }).click();
  const zip = unzipSync(fs.readFileSync(await (await wait).path()));
  expect(Object.keys(zip)).toHaveLength(11);
  expect(zip["editor.txt"].length).toBeGreaterThan(50);
});
test("read files, inspect, split and join, save, export and verify originals", async ({
  page: p,
}) => {
  const inputs = await Promise.all([2, 3, 4, 5].map((id) => fixture(p, id)));
  await p.getByTitle("Import shoot").click();
  await p.locator("input[type=file]").first().setInputFiles(inputs);
  await p.locator("section select").selectOption("3");
  await p.getByText("Start selection").click();
  await expect(p.locator("article")).toHaveCount(2);
  await expect(p.locator("article img")).toHaveCount(2);
  await p.locator(".photo").first().click();
  await p.getByText("Split group").click();
  await expect(p.locator("article")).toHaveCount(4);
  await p.getByText("Join next").click();
  await p.getByText("Join next").click();
  await p.keyboard.press("Escape");
  await p.keyboard.press("1");
  await p.keyboard.press("Space");
  await expect(p.getByText("Saved on device")).toBeVisible();
  await p.reload();
  await expect(p.locator("article")).toHaveCount(2);
  await expect(p.locator(".picked")).toHaveCount(1);
  await p.getByTitle("Export package").click();
  await p.getByRole("checkbox").check();
  const wait = p.waitForEvent("download");
  await p.getByRole("button", { name: "Full package" }).click();
  const zip = unzipSync(fs.readFileSync(await (await wait).path()));
  expect(Object.keys(zip)).toHaveLength(5);
  for (let i = 2; i <= 4; i++)
    expect(
      Buffer.compare(
        zip["1-Exterior/Angle-1/" + (i - 1) + "-" + i + ".jpg"],
        inputs[i - 2].buffer,
      ),
    ).toBe(0);
  await p.locator(".project").click();
  await p.getByText("Clear local shoot").click();
  await p.getByText("Clear project").click();
  await expect(p.locator("article")).toHaveCount(18);
});
test("phone layout and coverage filters", async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByTitle("Rooms", { exact: true }).click();
  await p.locator("nav button").filter({ hasText: "Bedroom" }).click();
  await expect(p.locator("article")).toHaveCount(2);
  await p.getByTitle("Import shoot").click();
  await expect(p.locator("section")).toBeVisible();
  expect(
    await p.locator("section").evaluate((e) => e.scrollWidth <= e.clientWidth),
  ).toBeTruthy();
});
import exif from "piexifjs";
test("group bracketed EXIF photos by time and exposure", async ({
  page: p,
}) => {
  const sample = (await fixture(p, 2)).buffer.toString("binary");
  const data = [1, 4, 16, 1, 4, 16].map((n, i) => {
    const tags = exif.dump({
      "0th": {},
      Exif: {
        [exif.ExifIFD.DateTimeOriginal]:
          i < 3 ? "2026:10:10 10:00:01" : "2026:10:10 10:00:09",
        [exif.ExifIFD.ExposureTime]: [n, 1000],
      },
    });
    return {
      name: "IMG" + i + ".jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(exif.insert(tags, sample), "binary"),
    };
  });
  await p.getByTitle("Import shoot").click();
  await p.locator("input[type=file]").first().setInputFiles(data);
  await p.getByText("Start selection").click();
  await expect(p.locator(".stack")).toHaveText(["3", "3"]);
  await expect(p.locator(".filename")).toHaveText(["IMG1.jpg", "IMG4.jpg"]);
});
