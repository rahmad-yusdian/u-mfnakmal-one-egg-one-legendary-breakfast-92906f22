// One-egg breakfast photograph — make.fun entry.
//
// The photograph sits beside this file as entry.png. This program checks
// it against the gate (a whole PNG or JPEG, at most 1 MiB, at most
// 1024 by 1024) and copies it to entry.png under the output directory.
//
// The plate: one crispy-edged fried egg, yolk still runny, over garlic
// fried rice with chili oil and scallions — a single egg stretched by
// plain kitchen ingredients, shot in warm morning light.
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPG_SIG = [0xff, 0xd8, 0xff];

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, "entry.png");
const dstDir = path.resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");
const dst = path.join(dstDir, "entry.png");

function die(msg: string): never {
  console.error(`error: ${msg}`);
  process.exit(1);
}

function pngSize(buf: Buffer): [number, number] {
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

function jpgSize(buf: Buffer): [number, number] {
  // Step through the marker segments until a start-of-frame block, whose
  // payload starts with precision, then height, then width.
  let at = 2;
  while (at + 9 <= buf.length) {
    if (buf[at] !== 0xff) die("broken JPEG marker chain");
    const mark = buf[at + 1];
    const span = buf.readUInt16BE(at + 2);
    if (mark >= 0xc0 && mark <= 0xcf && mark !== 0xc4 && mark !== 0xc8 && mark !== 0xcc) {
      return [buf.readUInt16BE(at + 7), buf.readUInt16BE(at + 5)];
    }
    at += 2 + span;
  }
  die("no JPEG frame found");
}

if (!fs.existsSync(src)) die(`missing source photo: ${src}`);
const bytes = fs.readFileSync(src);
const startsWith = (sig: number[]) => sig.every((b, i) => bytes[i] === b);
let size: [number, number];
let format = "";
if (startsWith(PNG_SIG)) {
  size = pngSize(bytes);
  format = "PNG";
} else if (startsWith(JPG_SIG)) {
  size = jpgSize(bytes);
  format = "JPEG";
} else {
  die("source photo is neither PNG nor JPEG");
}

const [w, h] = size;
if (bytes.length > 1024 * 1024) die(`photo is ${bytes.length} bytes, over 1 MiB`);
if (w > 1024 || h > 1024) die(`photo is ${w}x${h}, over 1024x1024`);

fs.mkdirSync(dstDir, { recursive: true });
fs.copyFileSync(src, dst);
const copied = fs.statSync(dst).size;
if (copied !== bytes.length) die(`copy is ${copied} bytes, expected ${bytes.length}`);
// The source is JPEG rather than PNG because the same 1024x1024 photo
// as PNG was over the 1 MiB gate; the gate accepts a whole PNG or JPEG.
console.log(`entry.png written (${format}, ${bytes.length} bytes, ${w}x${h})`);
