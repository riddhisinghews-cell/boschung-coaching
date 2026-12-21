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
const template = footer(home).html.replaceAll('href="#start"', 'href="index.html#start"');
for (const name of await readdir(root)) {
  if (!name.endsWith(".html") || name === "index.html") continue;
  const path = resolve(root, name);
  const page = await readFile(path, "utf8");
  const current = footer(page);
  // Keep the page's existing logo image unchanged.
  const logo = current.html.match(/<img src="([^"]+)"/);
  if (!logo) throw Error("Missing footer logo in " + name);
  const synced = template.replace(/(<img src=")[^"]+/, (_, prefix) => prefix + logo[1]);
  const updated = page.slice(0, current.start) + synced + page.slice(current.end);
  if (updated !== page) await writeFile(path, updated, "utf8");
}
