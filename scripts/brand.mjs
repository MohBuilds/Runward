// Regenerates docs/brand/ and the site icons from the mark.
// Needs sharp (installed with Next). The wordmark outlines need opentype.js and a Geist Bold .woff:
//   node scripts/brand.mjs <folder that has node_modules/opentype.js and @fontsource/geist-sans>
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";

const tools = resolve(process.argv[2] ?? ".");
const opentype = createRequire(join(tools, "x.js"))("opentype.js");
const font = opentype.loadSync(join(tools, "node_modules/@fontsource/geist-sans/files/geist-sans-latin-700-normal.woff"));

const ink = "#0d0f12", paper = "#ffffff", orange = "#ff6a2b";
const lane = "M19 24c0-8 6-14 14-14s13 5 13 13c0 6-4 9-8 12-3 2-5 4-5 8";
const stroke = (colour, width) => `<path d="${lane}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`;
// The inner line is the gap between the two lanes, so it takes the background's colour.
const mark = (fg, bg, dot = orange) => `${stroke(fg, 10)}${bg ? stroke(bg, 1.6) : ""}<circle cx="33" cy="55" r="7" fill="${dot}"/>`;
const svg = (w, h, body, vb = `0 0 ${w} ${h}`) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}" role="img" aria-label="Who Runs Here">${body}</svg>\n`;

/** The name as outlines, set with -0.02em tracking like the site header. */
function words(text, x, baseline, size, fill) {
  const path = font.getPath(text, x, baseline, size, { letterSpacing: -0.02 });
  return { markup: `<path d="${path.toPathData(2)}" fill="${fill}"/>`, width: font.getAdvanceWidth(text, size, { letterSpacing: -0.02 }) };
}
function lockup(fg, bg) {
  const name = words("Who Runs Here", 70, 44, 34, fg);
  const width = Math.ceil(70 + name.width + 4);
  return svg(width, 64, mark(fg, bg) + name.markup);
}
// A tile with the mark centred: `scale` leaves room for rounded or maskable cropping.
const tile = (size, scale, radius = 0, bg = paper, fg = ink) => {
  const inner = 64 * scale, offset = (64 - inner) / 2;
  return svg(size, size, `<rect width="64" height="64" rx="${radius}" fill="${bg}"/><g transform="translate(${offset} ${offset}) scale(${scale})">${mark(fg, bg)}</g>`, "0 0 64 64");
};
const png = (source, size) => sharp(Buffer.from(source), { density: 300 }).resize(size, size).png().toBuffer();

/** A .ico holding PNG images, which every current browser reads. */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size % 256, at); head.writeUInt8(size % 256, at + 1);
    head.writeUInt16LE(1, at + 4); head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8); head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map(i => i.data)]);
}

const out = "docs/brand";
await mkdir(`${out}/png`, { recursive: true });
const files = {
  "mark.svg": svg(512, 512, mark(ink, paper), "0 0 64 64"),
  "mark-on-dark.svg": svg(512, 512, mark("#f4f5f6", "#07080a"), "0 0 64 64"),
  "mark-one-colour.svg": svg(512, 512, mark(ink, null, ink), "0 0 64 64"),
  "logo.svg": lockup(ink, paper),
  "logo-on-dark.svg": lockup("#f4f5f6", "#07080a"),
  "app-icon.svg": tile(512, .84, 15),
};
for (const [name, content] of Object.entries(files)) await writeFile(`${out}/${name}`, content);

// Small sizes fill more of the square so the mark stays readable.
for (const size of [16, 32, 48]) await writeFile(`${out}/png/favicon-${size}.png`, await png(tile(64, .96, 12), size));
for (const size of [180, 192, 512, 1024]) await writeFile(`${out}/png/app-icon-${size}.png`, await png(tile(64, .8), size));
await writeFile(`${out}/png/app-icon-maskable-512.png`, await png(tile(64, .66), 512));
await writeFile(`${out}/png/google-sign-in-logo-120.png`, await png(tile(64, .8), 120));
for (const [name, source] of [["logo", files["logo.svg"]], ["logo-on-dark", files["logo-on-dark.svg"]]])
  await writeFile(`${out}/png/${name}.png`, await sharp(Buffer.from(source), { density: 600 }).png().toBuffer());

const small = await Promise.all([16, 32, 48].map(async size => ({ size, data: await png(tile(64, .96, 12), size) })));
await writeFile(`${out}/favicon.ico`, ico(small));
// The site's own browser-tab icons (Next file conventions).
await writeFile("src/app/favicon.ico", ico(small));
await writeFile("src/app/icon.svg", tile(64, .96, 14));

const headline = words("Who runs", 90, 260, 128, ink), second = words("your park?", 90, 395, 128, ink);
const social = svg(1200, 630, `<rect width="1200" height="630" fill="${paper}"/>${headline.markup}${second.markup}<rect x="90" y="450" width="96" height="8" fill="${orange}"/><g transform="translate(790 120) scale(6)">${mark(ink, paper)}</g>`);
await writeFile(`${out}/social-card.svg`, social);
await writeFile(`${out}/png/social-card.png`, await sharp(Buffer.from(social)).png().toBuffer());
console.log("brand assets written");
