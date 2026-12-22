import { readFile, writeFile, readdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const home = await readFile(resolve(root, "index.html"), "utf8");
function header(html) {
  const start = html.indexOf("<header"), end = html.indexOf("</header>", start);
  if (start < 0 || end < 0) throw Error("Missing header");
  return { start, end: end + 9, html: html.slice(start, end + 9) };
}
const original = header(home).html;
const logo = original.match(/class="bc-logo-day" src="data:image\/png;base64,([^"]+)"/);
if (!logo) throw Error("Missing homepage logo");
await writeFile(resolve(root, "homepage-header-logo.png"), Buffer.from(logo[1], "base64"));
const template = original
  .replace(/src="data:image\/png;base64,[^"]+"/g, 'src="homepage-header-logo.png"')
  .replaceAll('href="#start"', 'href="index.html#start"');
for (const name of await readdir(root)) {
  if (!name.endsWith(".html")) continue;
  const path = resolve(root, name);
  let page = await readFile(path, "utf8");
  if (name !== "index.html") {
    const current = header(page);
    let shared = template;
    if (["about.html", "angebote.html", "methode.html", "faq.html"].includes(name)) {
      shared = shared.replace('<a href="' + name + '">', '<a href="' + name + '" aria-current="page">');
    }
    page = page.slice(0, current.start) + shared + page.slice(current.end);
  }
  if (!page.includes('href="header-unified.css"')) {
    page = page.replace("</head>", '<link rel="stylesheet" href="header-unified.css"></head>');
  }
  await writeFile(path, page, "utf8");
}
