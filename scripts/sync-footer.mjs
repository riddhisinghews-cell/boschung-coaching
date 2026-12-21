import { readFile, writeFile, readdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const home = await readFile(resolve(root, "index.html"), "utf8");
const footer = html => {
  const start = html.indexOf("<footer");
  const end = html.indexOf("</footer>", start);
  if (start < 0 || end < 0) throw Error("Missing footer");
  return { start, end: end + "</footer>".length, html: html.slice(start, end + "</footer>".length) };
};
const homeFooter = footer(home).html;
const image = homeFooter.match(/<img src="data:image\/png;base64,([^"]+)"/);
if (!image) throw Error("Missing embedded homepage footer logo");
await writeFile(resolve(root, "homepage-footer-logo.png"), Buffer.from(image[1], "base64"));
const template = homeFooter
  .replace(/(<img src=")[^"]+/, '$1homepage-footer-logo.png')
  .replaceAll('href="#start"', 'href="index.html#start"');
for (const name of await readdir(root)) {
  if (!name.endsWith(".html") || name === "index.html") continue;
  const path = resolve(root, name);
  const page = await readFile(path, "utf8");
  const current = footer(page);
  const updated = page.slice(0, current.start) + template + page.slice(current.end);
  if (updated !== page) await writeFile(path, updated, "utf8");
}
