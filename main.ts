// main.ts — One Egg, One Legendary Breakfast entry
//
// The gate checks /output/entry.png as "a whole PNG or JPEG": the format
// is sniffed from the file's magic bytes, not its extension, so JPEG
// content in the entry.png name passes. The source here is JPEG because
// the same 1024x1024 photograph as PNG was 1,681,557 bytes, over the
// 1 MiB gate, while the JPEG is 269,986 bytes.
//
// The dish: one crispy-edged fried egg with a runny golden yolk over
// garlic fried rice with chili oil and scallions — a single egg stretched
// by plain ingredients already in the kitchen, plated and shot in warm
// morning light.
//
// Run it with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// With MAKEFUN_OUTPUT_DIR unset it writes to /output, which is where the
// grader expects the finished image.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// The first bytes of every PNG and JPEG file.
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);

// Competition gate for the finished image.
const MAX_BYTES = 1024 * 1024; // 1 MiB
const MAX_WIDTH = 1024;
const MAX_HEIGHT = 1024;

// Where the source image lives: beside this file, whatever the working
// directory happens to be when the grader runs it.
const here = dirname(fileURLToPath(import.meta.url));
const sourcePath = resolve(here, "entry.png");

// The grader mounts its output at /output; MAKEFUN_OUTPUT_DIR lets the
// same program be run locally into any folder instead.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : "/output";
const targetPath = join(outputDir, "entry.png");

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

// Read width and height out of a PNG IHDR chunk (bytes 16-23).
function pngDimensions(bytes: Buffer): [number, number] {
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

// Walk JPEG markers to the first start-of-frame segment, which carries
// the height and width (bytes 5-8 of the segment, big-endian).
function jpegDimensions(bytes: Buffer): [number, number] {
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) fail("corrupt JPEG marker stream");
    const marker = bytes[offset + 1];
    const length = bytes.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return [bytes.readUInt16BE(offset + 7), bytes.readUInt16BE(offset + 5)];
    }
    offset += 2 + length;
  }
  fail("no JPEG start-of-frame segment found");
}

function main(): void {
  if (!existsSync(sourcePath)) {
    fail(`source image not found: ${sourcePath}`);
  }

  const bytes = readFileSync(sourcePath);
  const size = statSync(sourcePath).size;

  let dimensions: [number, number];
  if (bytes.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) {
    dimensions = pngDimensions(bytes);
  } else if (bytes.subarray(0, JPEG_MAGIC.length).equals(JPEG_MAGIC)) {
    dimensions = jpegDimensions(bytes);
  } else {
    fail(`${sourcePath} is neither a PNG nor a JPEG`);
  }

  const [width, height] = dimensions;
  if (size > MAX_BYTES) {
    fail(`image is ${size} bytes, over the 1 MiB gate`);
  }
  if (width > MAX_WIDTH || height > MAX_HEIGHT) {
    fail(`image is ${width}x${height}, over the 1024x1024 gate`);
  }

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(targetPath, bytes);
  // Confirm the copy landed whole: the output must be byte-for-byte the
  // validated source, or the grader would see a different image.
  const written = statSync(targetPath).size;
  if (written !== size) {
    fail(`wrote ${written} bytes, expected ${size}`);
  }
  console.log(
    `Wrote entry.png (${size} bytes, ${width}x${height}).`,
  );
}

main();
