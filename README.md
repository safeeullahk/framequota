# FrameQuota

Select the right number of real estate photographs per room, keep exposure brackets together and hand the originals to an editor. FrameQuota is a standalone React and TypeScript app. Open **docs/index.html** in a modern desktop browser, even offline.

## First shoot

1. Explore the sample gallery. Its 18 generated illustrations simulate one-shot angles. Changes to the sample reset when you reload.
2. Choose **Import**, select files or a folder, then set the property name and target. Presets distribute a count across the first six rooms. Rename rooms, add others and adjust their targets. Enter zero for unused rooms.
3. Start with **Auto** for bracketed photos. Use single frames or consecutive sets of 3, 5 or 7 if the metadata is missing. Import replaces the current session. Import one property and camera sequence at a time and avoid including both RAW and JPEG copies.
4. Click a picture to inspect exposures. Split incorrect groups or join the next angle in the original order. A join keeps the first assigned room and any pick. Check incomplete groups. Select **Compare** and a second photo to view two angles together.
5. Assign rooms from each menu or with keys 1–9, clear with 0, navigate with the arrows, pick with Space, inspect with Enter, compare with C, undo with Ctrl/Cmd Z. Use ? for shortcut help. On mobile, tap the menu for room coverage.
6. Export a brief or the full package. The brief includes shots.csv and editor.txt. A full export adds original bytes in one folder per angle, with safe numeric prefixes to avoid collisions. Review missing rooms, extra picks and unverified groups first.

## Privacy and limits

- Processing runs in the browser. No accounts, analytics, paid APIs or server-side uploads. Sample scenes are drawn on the device. The worker is bundled with the app. A restrictive content security policy limits connections to local blob/data URLs.
- IndexedDB attempts to keep one imported session on this device, including source files. Storage availability depends on the browser and origin. Keep originals backed up. To remove local data, open the shoot menu and choose **Clear local shoot**. Downloaded packages include the originals and their metadata.
- Automatic grouping sorts by EXIF capture time then filename. It compares camera and format, checks adjacent gaps of up to 3.5 seconds, and looks for distinct exposure values within sets of at most seven. This is a heuristic. Missing metadata may leave individual images separated. Review the groups. Fixed-size mode assumes a continuous sequence.
- JPEG, PNG and WebP use browser decoding. RAW and TIFF support depends on accessible metadata and embedded JPEG previews. The worker looks for a thumbnail or a JPEG in the first 12 MiB. No RAW development or HDR merging. A missing preview leaves the original available for export.
- Up to 300 MB of originals can be packaged in memory. Larger exports require the desktop file system picker (Chrome or Edge). Above 3.9 GB use a newly created subfolder instead of ZIP. Device memory, disk space, write permission and browser storage impose limits. A cancelled transfer may leave partial files.
- Use a desktop browser for large shoots. The mobile layout is useful for reviewing smaller shoots.

## Static distribution

Download this repository as a ZIP, extract it, and open docs/index.html in desktop Chrome or Edge. Keep the other files in docs next to index.html. Alternatively, serve docs as a static website. The production React bundle runs directly and has no server dependencies.

This is the distribution build. The separate development archive contains the TypeScript sources, build configuration, unit and Playwright tests, and the standalone version with sample photography. The version here uses a system font and locally drawn illustrations.

Run `node --test tests/*.test.mjs` with Node 24 for distribution checks. For browser checks, inspect two angles, toggle a pick, change rooms and export the full sample package. Check that the number of files matches the selected angles plus shots.csv and editor.txt. Repeat with a three-file bracket and compare the extracted files to the original bytes.

## Credits

Built with React, Lucide, exifr and fflate. See THIRD_PARTY.txt.
