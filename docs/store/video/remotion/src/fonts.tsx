// SayLess's type, the same Google Fonts the website loads: Bricolage Grotesque
// for display, Geist for body, Geist Mono for rough drafts and labels. Every
// render tab waits for them before the first frame.
import { continueRender, delayRender } from "remotion";

export const FONT = '"Bricolage Grotesque", "Segoe UI", system-ui, sans-serif';
export const BODY = 'Geist, "Segoe UI", system-ui, sans-serif';
export const MONO = '"Geist Mono", Consolas, monospace';

const CSS =
  "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800" +
  "&family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=block";

if (typeof document !== "undefined" && !document.getElementById("sayless-fonts")) {
  const handle = delayRender("Loading the brand fonts");
  const link = document.createElement("link");
  link.id = "sayless-fonts";
  link.rel = "stylesheet";
  link.href = CSS;
  const faces = [
    '800 100px "Bricolage Grotesque"', '700 100px "Bricolage Grotesque"', '400 100px "Bricolage Grotesque"',
    '400 20px Geist', '500 20px Geist', '400 20px "Geist Mono"', '500 20px "Geist Mono"',
  ];
  link.onload = () => Promise.all(faces.map((f) => document.fonts.load(f))).finally(() => continueRender(handle));
  link.onerror = () => continueRender(handle);
  document.head.appendChild(link);
}

/** Rendered once per composition so the import above is never tree-shaken away. */
export const Fonts: React.FC = () => null;
