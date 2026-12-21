import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = name => readFile(resolve(root, name), "utf8");
const write = (name, data) => writeFile(resolve(root, name), data, "utf8");
const component = (await read("components/booking-section.html")).trim();
const start = "<!-- booking:start -->", end = "<!-- booking:end -->";
let home = await read("index.html");
if (home.includes(start)) {
  const a = home.indexOf(start), b = home.indexOf(end, a);
  if (b < 0) throw Error("Missing booking end marker");
  home = home.slice(0, a) + start + "\n" + component + "\n" + end + home.slice(b + end.length);
} else {
  const anchor = '<section class="section contact" id="kontakt">';
  if (!home.includes(anchor)) throw Error("Missing homepage contact section");
  home = home.replace(anchor, start + "\n" + component + "\n" + end + "\n" + anchor);
}
if (!home.includes('href="booking.css"')) {
  home = home.replace("</head>", '<link rel="stylesheet" href="booking.css"><script src="booking.js" defer></script></head>');
}
await write("index.html", home);

// Keep the Contact page booking form in sync with the homepage.
let contact = await read("kontakt.html");
if (contact.includes(start)) {
  const a = contact.indexOf(start), b = contact.indexOf(end, a);
  if (b < 0) throw Error("Missing Contact booking end marker");
  contact = contact.slice(0, a) + start + "\n" + component + "\n" + end + contact.slice(b + end.length);
} else {
  const hero = contact.indexOf('<section class="extra-hero">');
  const heroEnd = contact.indexOf("</section>", hero) + "</section>".length;
  if (hero < 0 || heroEnd < "</section>".length) throw Error("Missing Contact hero");
  contact = contact.slice(0, heroEnd) + "\n" + start + "\n" + component + "\n" + end + contact.slice(heroEnd);
}
if (!contact.includes('href="booking.css"')) {
  contact = contact.replace("</head>", '<link rel="stylesheet" href="booking.css"><script src="booking.js" defer></script></head>');
}
await write("kontakt.html", contact);
// Match the existing homepage CTA, as requested in the Angebote comment.
let offers = await read("angebote.html");
const old = '<section class="offers-contact">';
const a = offers.indexOf(old);
if (a >= 0) {
  const b = offers.indexOf("</section>", a);
  const homeStart = home.indexOf('<section class="section contact" id="kontakt">');
  const homeEnd = home.indexOf("</section>", homeStart) + "</section>".length;
  if (b < 0 || homeStart < 0) throw Error("Missing CTA");
  const cta = home.slice(homeStart, homeEnd).replace('id="kontakt"', 'id="angebote-kontakt"').replace('class="section contact"', 'class="section contact offers-home-contact"');
  offers = offers.slice(0, a) + cta + offers.slice(b + "</section>".length);
  if (!offers.includes('href="booking.css"')) offers = offers.replace("</head>", '<link rel="stylesheet" href="booking.css"></head>');
  await write("angebote.html", offers);
}
