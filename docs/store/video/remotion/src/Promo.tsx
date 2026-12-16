// The promo set, three videos for three places, all from real recordings of
// the extension (record_promo.py):
//   StoreFilm  1920x1080  ~30 s  Chrome Web Store, YouTube, the homepage
//   Vertical   1080x1920  ~16 s  Reels, Shorts, TikTok
//   Square     1080x1080   ~9 s  X, LinkedIn, Product Hunt; loops; also a GIF
// The camera and the sounds follow rec/meta.json (cues, boxes, events), so a
// re-recording after a UI change keeps the edit in step.
import React from "react";
import {
  AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import META from "../public/rec/meta.json";
import { BODY, FONT, Fonts, MONO } from "./fonts";

// SayLess's "sticker on paper" look (docs/brand/README.md): warm paper, ink
// outlines, hard offset shadows, lime only as a fill or highlighter.
const FPS = 30;
const PAPER = "#f3efe4";
const CARD = "#fffdf6";
const INK = "#121210";
const INK_2 = "#4a4943";
const INK_3 = "#7b796f";
const LIME = "#c8ff3d";
const CORAL = "#ff5a36";
const LILAC = "#c9b8ff";
const MINT = LIME; // the old name, kept for the accent fills below
const SITES = "ChatGPT · Claude · Gemini · Perplexity · Grok";
// Music: two stems from make_sounds.py. For a real track, name it in MUSIC and set DRUMS to null.
const MUSIC: string = "audio/beat-music.wav";
const DRUMS: string | null = "audio/beat-drums.wav";
const MUSIC_VOLUME = 0.3;
const SFX: Record<string, { file: string; volume: number }> = {
  click: { file: "audio/click.wav", volume: 0.6 },
  key: { file: "audio/key.wav", volume: 0.12 },
  whoosh: { file: "audio/whoosh.wav", volume: 0.3 },
  pop: { file: "audio/pop.wav", volume: 0.32 },
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.45, 0, 0.25, 1);
/** The lime highlighter swipe behind a word or two. */
const HL = `linear-gradient(transparent 54%, ${LIME} 54%, ${LIME} 92%, transparent 92%)`;
const mint = (s: string) => <span style={{ background: HL, padding: "0 .06em" }}>{s}</span>;

// ---- shots: a recording, how fast each stretch plays, where the camera looks ----

type SceneName = keyof typeof META;
type Seg = { from: number; to: number; rate: number };          // seconds of the recording
type Key = { t: number; x: number; y: number; w: number };      // at second t: centre and width of the view, in CSS px
type Shot = { scene: SceneName; segs: Seg[]; keys: Key[] };

const segFrames = (s: Seg) => Math.round(((s.to - s.from) / s.rate) * FPS);
const shotFrames = (sh: Shot) => sh.segs.reduce((n, s) => n + segFrames(s), 0);
/** The second of the recording on screen at frame f of the shot. */
const sourceAt = (sh: Shot, f: number) => {
  let at = 0;
  for (const s of sh.segs) {
    const n = segFrames(s);
    if (f < at + n) return s.from + ((f - at) / FPS) * s.rate;
    at += n;
  }
  return sh.segs[sh.segs.length - 1].to;
};
/** The frame of the shot at which second t of the recording is on screen. */
const frameOf = (sh: Shot, t: number) => {
  let at = 0;
  for (const s of sh.segs) {
    if (t >= s.from && t < s.to) return at + Math.round(((t - s.from) / s.rate) * FPS);
    at += segFrames(s);
  }
  return null;
};

const Rec: React.FC<{ shot: Shot; W: number; H: number }> = ({ shot, W, H }) => {
  const f = useCurrentFrame();
  const m = META[shot.scene];
  const ts = sourceAt(shot, f);
  const at = shot.keys.map((k) => k.t);
  const val = (key: "x" | "y" | "w") => interpolate(ts, at, shot.keys.map((k) => k[key]), { ...clamp, easing: ease });
  const w = Math.min(val("w"), m.cssW, (m.cssH * W) / H);
  const scale = W / w;
  const left = Math.min(Math.max(val("x") - w / 2, 0), m.cssW - w);
  const top = Math.min(Math.max(val("y") - H / scale / 2, 0), m.cssH - H / scale);
  let start = 0;
  return (
    <div style={{ position: "relative", width: W, height: H, overflow: "hidden", background: "#1a1a19" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: m.cssW * scale, height: m.cssH * scale,
        transform: `translate(${-left * scale}px, ${-top * scale}px)`, transformOrigin: "0 0" }}>
        {shot.segs.map((s, i) => {
          const from = start;
          start += segFrames(s);
          return (
            <Sequence key={i} from={from} durationInFrames={segFrames(s)} layout="none">
              <OffthreadVideo src={staticFile(`rec/${shot.scene}.mp4`)} startFrom={Math.round(s.from * FPS)} playbackRate={s.rate}
                muted style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%" }} />
            </Sequence>
          );
        })}
      </div>
    </div>
  );
};

/** A sound on every recorded click, keystroke and pop-up of the shot. */
const Sfx: React.FC<{ shot: Shot }> = ({ shot }) => {
  let keys = 0;
  return (
    <>
      {META[shot.scene].events.map((e, i) => {
        const at = frameOf(shot, e.t);
        const fx = SFX[e.kind];
        if (!fx || at === null) return null;
        if (e.kind === "key" && keys++ % 2) return null; // sped-up typing: every other key is plenty
        return <Sequence key={i} from={at} durationInFrames={30} layout="none"><Audio src={staticFile(fx.file)} volume={fx.volume} /></Sequence>;
      })}
    </>
  );
};

const R = META.rewrite, S = META.styles, C = META.context, U = META.reuse, M = META["m-rewrite"], L = META["m-slash"];

// The wide window: the composer is at x 246-1034, the card above it at 434-1034, the pill at the far right.
const REWRITE: Shot = {
  scene: "rewrite",
  segs: [{ from: 0.8, to: R.cues.typed + 0.15, rate: 1.9 }, { from: R.cues.typed + 0.15, to: R.dur, rate: 1.35 }],
  keys: [
    { t: 0.8, x: 663, y: 400, w: 1234 },
    { t: R.cues.type + 0.5, x: 570, y: 560, w: 720 },
    { t: R.cues.typed, x: 570, y: 560, w: 720 },
    { t: R.cues.improve - 0.1, x: 930, y: 560, w: 700 },
    { t: R.cues.card + 0.7, x: 734, y: 500, w: 720 },
    { t: R.cues.replace - 0.3, x: 734, y: 500, w: 700 },
    { t: R.cues.replace + 0.6, x: 700, y: 560, w: 700 },
    { t: R.dur, x: 700, y: 560, w: 680 },
  ],
};
const STYLES: Shot = {
  scene: "styles",
  segs: [{ from: 0.5, to: S.cues["open-ready"] + 1.1, rate: 1.8 }],
  keys: [{ t: 0.5, x: 734, y: 490, w: 720 }, { t: S.cues["open-ready"] + 1.1, x: 734, y: 500, w: 680 }],
};
const CONTEXT: Shot = {
  scene: "context",
  segs: [{ from: 0.2, to: C.dur, rate: 1.5 }],
  keys: [
    { t: 0.2, x: 734, y: 480, w: 720 },
    { t: C.cues.list + 0.4, x: 734, y: 425, w: 790 },
    { t: C.cues.retry + 0.2, x: 734, y: 425, w: 790 },
    { t: C.cues.ready, x: 734, y: 500, w: 690 },
    { t: C.dur, x: 734, y: 500, w: 680 },
  ],
};
const REUSE: Shot = {
  scene: "reuse",
  segs: [{ from: 0.4, to: U.dur, rate: 1.6 }],
  keys: [
    { t: 0.4, x: 750, y: 230, w: 860 },
    { t: U.cues.save + 0.7, x: 750, y: 230, w: 820 },
    { t: U.cues.type - 0.2, x: 700, y: 560, w: 760 },
    { t: U.cues.menu, x: 610, y: 560, w: 720 },
    { t: U.dur, x: 610, y: 560, w: 720 },
  ],
};
// The compact window: composer at x 24-682, card at 82-682, pill at 691-784.
const mRewrite = (typing: number, rest: number): Shot => ({
  scene: "m-rewrite",
  segs: [{ from: 0.9, to: M.cues.typed + 0.2, rate: typing }, { from: M.cues.typed + 0.2, to: M.dur, rate: rest }],
  keys: [
    { t: 0.9, x: 400, y: 432, w: 800 },
    { t: M.cues.type + 0.3, x: 290, y: 500, w: 540 },
    { t: M.cues.typed, x: 290, y: 500, w: 540 },
    { t: M.cues.improve - 0.15, x: 400, y: 500, w: 800 },   // out to the whole window: the pill is at its far right
    { t: M.cues.card + 0.6, x: 372, y: 440, w: 700 },
    { t: M.cues.replace - 0.2, x: 372, y: 440, w: 700 },
    { t: M.cues.replace + 0.7, x: 372, y: 520, w: 720 },
    { t: M.dur, x: 372, y: 520, w: 700 },
  ],
});
const M_SLASH: Shot = {
  scene: "m-slash",
  segs: [{ from: 0.7, to: L.dur, rate: 1.25 }],
  keys: [
    { t: 0.7, x: 340, y: 500, w: 680 },
    { t: L.cues.menu, x: 320, y: 440, w: 640 },
    { t: L.cues.insert - 0.2, x: 320, y: 440, w: 640 },
    { t: L.cues.insert + 0.5, x: 400, y: 520, w: 800 },
    { t: L.dur, x: 400, y: 520, w: 780 },
  ],
};

// ---- shared pieces ----

const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <Fonts />
      <AbsoluteFill style={{
        backgroundImage: "radial-gradient(rgba(18,18,16,.16) 1.6px, transparent 1.8px)",
        backgroundSize: "34px 34px", transform: `translateY(${(f * 0.22) % 34}px)`,
        maskImage: "radial-gradient(ellipse at 55% 50%, black 35%, transparent 85%)",
      }} />
    </AbsoluteFill>
  );
};

/** Words that rise in one after another. Give lines as arrays of [word, isHot]; hot words get the highlighter. */
const Rise: React.FC<{ lines: [string, boolean?][][]; delay?: number; gap?: number; style?: React.CSSProperties }> = ({ lines, delay = 0, gap = 3, style }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  let n = 0;
  return (
    <div style={style}>
      {lines.map((line, i) => (
        <div key={i}>
          {line.map(([w, hot], j) => {
            const p = spring({ frame: f - delay - n++ * gap, fps, config: { damping: 200 } });
            return <span key={j} style={{ display: "inline-block", opacity: p, transform: `translateY(${(1 - p) * 0.45}em)`, padding: "0 .125em",
              background: hot ? HL : undefined }}>{w}</span>;
          })}
        </div>
      ))}
    </div>
  );
};
const words = (s: string, hot = false): [string, boolean?][] => s.split(" ").map((w) => [w, hot]);

/** The mark: the lime tile in an ink outline with a hard shadow. */
const Logo: React.FC<{ size: number; style?: React.CSSProperties }> = ({ size, style }) => (
  <div style={{ width: size, height: size, borderRadius: size * 0.24, border: `${Math.max(2, size * 0.035)}px solid ${INK}`,
    boxShadow: `${size * 0.06}px ${size * 0.06}px 0 ${INK}`, overflow: "hidden", background: LIME, flexShrink: 0, ...style }}>
    <Img src={staticFile("logo.png")} style={{ width: "100%", height: "100%", display: "block" }} />
  </div>
);

/** Say<i>Less</i>: "Say" heavy, "Less" light. */
const Wordmark: React.FC<{ size: number }> = ({ size }) => (
  <span style={{ fontFamily: FONT, fontSize: size, fontWeight: 800, letterSpacing: "-0.04em", color: INK }}>
    Say<span style={{ fontWeight: 400 }}>Less</span>
  </span>
);

const Brand: React.FC<{ size: number }> = ({ size }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.3 }}>
    <Logo size={size} /><Wordmark size={size * 0.7} />
  </div>
);

/** A small rotated sticker. */
const Sticker: React.FC<{ children: React.ReactNode; bg?: string; rot?: number; size?: number; style?: React.CSSProperties }> = ({ children, bg = LILAC, rot = -4, size = 24, style }) => (
  <div style={{ display: "inline-block", fontFamily: MONO, fontSize: size, fontWeight: 500, color: INK, background: bg, border: `2px solid ${INK}`,
    borderRadius: 999, padding: `${size * 0.3}px ${size * 0.8}px`, boxShadow: `3px 3px 0 ${INK}`, transform: `rotate(${rot}deg)`, ...style }}>{children}</div>
);

/** The ink button with a lime face. */
const Cta: React.FC<{ size: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ size, children, style }) => (
  <div style={{ padding: `${size * 0.55}px ${size * 1.3}px`, borderRadius: 999, background: LIME, color: INK, fontFamily: FONT, fontSize: size, fontWeight: 700,
    border: `3px solid ${INK}`, boxShadow: `${size * 0.18}px ${size * 0.18}px 0 ${INK}`, letterSpacing: "-0.01em", ...style }}>{children}</div>
);

/** Logo, name, tagline, a call to action. u is the unit: 1 on a 1080-px-tall landscape frame. */
const Outro: React.FC<{ u: number; cta: string; sites?: boolean }> = ({ u, cta, sites = true }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: f - 4, fps, config: { damping: 11, stiffness: 120 } });
  const q = (d: number) => spring({ frame: f - d, fps, config: { damping: 200 } });
  const up = (d: number): React.CSSProperties => ({ opacity: q(d), transform: `translateY(${(1 - q(d)) * 22 * u}px)` });
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily: FONT, color: INK, textAlign: "center" }}>
      <div style={{ transform: `scale(${0.55 + 0.45 * pop}) rotate(${(1 - pop) * -12}deg)`, opacity: q(4) }}><Logo size={170 * u} /></div>
      <div style={{ ...up(12), marginTop: 40 * u }}><Wordmark size={118 * u} /></div>
      <div style={{ ...up(19), fontSize: 46 * u, fontWeight: 700, letterSpacing: "-0.03em", marginTop: 14 * u }}>
        You mumble<span style={{ color: CORAL }}>.</span> We do the <span style={{ background: HL, padding: "0 .1em" }}>heavy lifting.</span>
      </div>
      <div style={{ opacity: q(28), transform: `scale(${0.88 + 0.12 * q(28)})`, marginTop: 50 * u }}><Cta size={34 * u}>{cta}</Cta></div>
      {sites ? <div style={{ ...up(36), fontFamily: BODY, fontSize: 26 * u, color: INK_3, marginTop: 38 * u }}>Works in {SITES}</div> : null}
    </AbsoluteFill>
  );
};

/** The beat under everything; the drums sit out the first and last stretch. */
const Score: React.FC<{ total: number; drumsFrom: number; drumsTo: number; chimeAt: number }> = ({ total, drumsFrom, drumsTo, chimeAt }) => (
  <>
    <Audio src={staticFile(MUSIC)} volume={(f) => MUSIC_VOLUME * interpolate(f, [0, 12, total - 36, total], [0, 1, 1, 0], clamp)} />
    {DRUMS ? <Audio src={staticFile(DRUMS)} volume={(f) => MUSIC_VOLUME * interpolate(f, [drumsFrom - 2, drumsFrom, drumsTo, drumsTo + 14], [0, 1, 1, 0], clamp)} /> : null}
    <Sequence from={chimeAt} layout="none"><Audio src={staticFile("audio/chime.wav")} volume={0.42} /></Sequence>
  </>
);

// ---- 1. the store film, 16:9 ----

const HOOK = 100;
const OUTRO = 112;
const XF = 9;
const WIN = { w: 1200, h: 620, bar: 46 };
type Part = { shot: Shot; kicker: string; head: React.ReactNode; sub: string };
const PARTS: Part[] = [
  { shot: REWRITE, kicker: "Rewrite", head: <>Half a thought.<br />{mint("A clear prompt.")}</>,
    sub: "Type it rough. Press ⊕. Read the rewrite, then replace your draft." },
  { shot: STYLES, kicker: "Styles", head: <>Shorter.<br />{mint("Or open-ended.")}</>,
    sub: "Try another style in a click. Every version stays on the card." },
  { shot: CONTEXT, kicker: "Context", head: <>Stop repeating<br />{mint("yourself.")}</>,
    sub: "Your saved prompts shape each rewrite. Leave out any that don't fit, and retry." },
  { shot: REUSE, kicker: "Library", head: <>Save it once.<br />{mint("Reuse it with //")}</>,
    sub: "Keep any text as context. Type // to bring a saved prompt back." },
];
const PART_AT = PARTS.reduce<number[]>((a, p, i) => [...a, i === 0 ? HOOK : a[i - 1] + shotFrames(PARTS[i - 1].shot)], []);
const STORE_BODY_END = PART_AT[PARTS.length - 1] + shotFrames(PARTS[PARTS.length - 1].shot);
export const STORE_TOTAL = STORE_BODY_END + OUTRO;

const Copy: React.FC<{ p: Part; index: number; len: number }> = ({ p, index, len }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (d: number) => spring({ frame: f - d, fps, config: { damping: 200 } });
  const out = interpolate(f, [len - 9, len], [1, 0], clamp);
  const line = (d: number): React.CSSProperties => ({ opacity: s(d) * out, transform: `translateX(${(1 - s(d)) * -44}px)` });
  return (
    <div style={{ position: "absolute", left: 84, top: 0, bottom: 0, width: 560, display: "flex", flexDirection: "column", justifyContent: "center", fontFamily: FONT, color: INK }}>
      <div style={{ ...line(0), display: "flex", alignItems: "center", gap: 14, fontFamily: MONO, fontSize: 22, fontWeight: 500, letterSpacing: 1, textTransform: "uppercase" }}>
        <span style={{ width: 16, height: 16, background: CORAL, border: `2px solid ${INK}` }} />{`0${index + 1} / ${p.kicker}`}
      </div>
      <div style={{ ...line(4), fontSize: 72, lineHeight: 1.04, fontWeight: 800, letterSpacing: "-0.045em", marginTop: 20 }}>{p.head}</div>
      <div style={{ ...line(10), fontFamily: BODY, fontSize: 27, lineHeight: 1.45, color: INK_2, marginTop: 26, maxWidth: 520 }}>{p.sub}</div>
    </div>
  );
};

/** Four ticks under the copy: where in the film you are. */
const Progress: React.FC = () => {
  const f = useCurrentFrame();
  const show = interpolate(f, [HOOK, HOOK + 12, STORE_BODY_END - 8, STORE_BODY_END], [0, 1, 1, 0], clamp);
  return (
    <div style={{ position: "absolute", left: 84, bottom: 86, display: "flex", gap: 12, opacity: show }}>
      {PARTS.map((p, i) => {
        const len = shotFrames(p.shot);
        const fill = interpolate(f, [PART_AT[i], PART_AT[i] + len], [0, 1], clamp);
        return (
          <div key={i} style={{ width: 92, height: 12, borderRadius: 6, border: `2px solid ${INK}`, background: CARD, overflow: "hidden" }}>
            <div style={{ width: `${fill * 100}%`, height: "100%", background: LIME }} />
          </div>
        );
      })}
    </div>
  );
};

const Window: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: f - HOOK + 12, fps, config: { damping: 16, stiffness: 80 } });
  const leave = interpolate(f, [STORE_BODY_END - 6, STORE_BODY_END + 12], [0, 1], { ...clamp, easing: ease });
  const rot = interpolate(enter, [0, 1], [5, 0.8]) + Math.sin(f / 80) * 0.25 - leave * 4;
  return (
    <div style={{ position: "absolute", right: 76, top: "50%", width: WIN.w, height: WIN.h + WIN.bar,
      transform: `translateY(-50%) translateX(${(1 - enter) * 560 + leave * 360}px) rotate(${rot}deg)`, opacity: Math.min(1, enter * 1.4, 1 - leave) }}>
      <div style={{ width: "100%", height: "100%", borderRadius: 18, overflow: "hidden", background: "#1a1a19",
        border: `3px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}` }}>
        <div style={{ height: WIN.bar, display: "flex", alignItems: "center", gap: 9, padding: "0 18px", background: CARD, borderBottom: `3px solid ${INK}` }}>
          {[CORAL, "#ffd23d", LIME].map((c) => <span key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c, border: `2px solid ${INK}` }} />)}
          <div style={{ marginLeft: 18, width: 460, height: 24, borderRadius: 12, border: `2px solid ${INK}`, background: PAPER }} />
          <Logo size={26} style={{ marginLeft: "auto", boxShadow: "none", borderWidth: 2 }} />
        </div>
        <div style={{ position: "relative", width: WIN.w, height: WIN.h }}>
          {PARTS.map((p, i) => (
            <Sequence key={i} from={PART_AT[i]} durationInFrames={shotFrames(p.shot) + (i < PARTS.length - 1 ? XF : 0)} layout="none">
              <Fade frames={i === 0 ? 0 : XF}><Rec shot={p.shot} W={WIN.w} H={WIN.h} /></Fade>
            </Sequence>
          ))}
        </div>
      </div>
    </div>
  );
};

const Fade: React.FC<{ frames: number; children: React.ReactNode }> = ({ frames, children }) => {
  const f = useCurrentFrame();
  return <div style={{ position: "absolute", inset: 0, opacity: frames ? interpolate(f, [0, frames], [0, 1], clamp) : 1 }}>{children}</div>;
};

/** The rough draft gets struck out, then the tagline lands: "You mumble. We do the heavy lifting." */
const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const out = interpolate(f, [HOOK - 10, HOOK], [1, 0], clamp);
  const DRAFT_TEXT = "umm so basically i need a thing that like fixes my prompt??";
  const typed = Math.round(interpolate(f, [2, 30], [0, DRAFT_TEXT.length], clamp));
  const strike = interpolate(f, [32, 42], [0, 100], { ...clamp, easing: ease });
  const a = spring({ frame: f - 40, fps, config: { damping: 200 } });
  const b = spring({ frame: f - 52, fps, config: { damping: 200 } });
  const swipe = interpolate(f, [60, 72], [0, 100], { ...clamp, easing: ease });
  const stick = spring({ frame: f - 66, fps, config: { damping: 10, stiffness: 140 } });
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "flex-start", paddingLeft: 150, fontFamily: FONT, color: INK, opacity: out }}>
      <div style={{ position: "relative", fontFamily: MONO, fontSize: 36, color: INK_3 }}>
        {DRAFT_TEXT.slice(0, typed)}
        <span style={{ position: "absolute", left: 0, top: "54%", height: 4, width: `${strike}%`, background: CORAL, borderRadius: 2 }} />
      </div>
      <div style={{ fontSize: 150, lineHeight: 1, fontWeight: 800, letterSpacing: "-0.05em", marginTop: 34, opacity: a, transform: `translateY(${(1 - a) * 40}px)` }}>
        You mumble<span style={{ color: CORAL }}>.</span>
      </div>
      <div style={{ position: "relative", fontSize: 96, lineHeight: 1.05, fontWeight: 800, letterSpacing: "-0.045em", marginTop: 18, opacity: b, transform: `translateY(${(1 - b) * 40}px)` }}>
        We do the <span style={{ padding: "0 .08em", background: `linear-gradient(90deg, ${LIME} ${swipe}%, transparent ${swipe}%) 0 54% / 100% 38% no-repeat` }}>heavy lifting.</span>
        <Sticker rot={-6} size={26} style={{ position: "absolute", right: -330, top: -64, opacity: stick, transform: `rotate(-6deg) scale(${stick})` }}>no reps required</Sticker>
      </div>
    </AbsoluteFill>
  );
};

export const StoreFilm: React.FC = () => (
  <AbsoluteFill style={{ background: PAPER }}>
    <Backdrop />
    <Sequence durationInFrames={HOOK}><Hook /></Sequence>
    <Window />
    <Progress />
    {PARTS.map((p, i) => (
      <Sequence key={i} from={PART_AT[i]} durationInFrames={shotFrames(p.shot)}>
        <Copy p={p} index={i} len={shotFrames(p.shot)} />
        <Sfx shot={p.shot} />
      </Sequence>
    ))}
    {PART_AT.slice(1).map((at, i) => (
      <Sequence key={i} from={at - 6} durationInFrames={30} layout="none"><Audio src={staticFile("audio/whoosh.wav")} volume={0.22} /></Sequence>
    ))}
    <Sequence from={STORE_BODY_END}><Outro u={1} cta="Add to Chrome, free" /></Sequence>
    <Score total={STORE_TOTAL} drumsFrom={HOOK - 6} drumsTo={STORE_BODY_END} chimeAt={STORE_BODY_END + 6} />
  </AbsoluteFill>
);

// ---- 2. vertical, 9:16 ----

const V_A = mRewrite(1.5, 1.2);
const V_NA = shotFrames(V_A);
const V_NB = shotFrames(M_SLASH);
const V_OUTRO = 102;
export const VERTICAL_TOTAL = V_NA + V_NB + V_OUTRO;
const PANEL = { w: 1000, h: 640 };
// Big headlines that change with what happens in the recording.
const vAt = (cue: keyof typeof M.cues) => frameOf(V_A, M.cues[cue]) ?? 0;
const V_HEADS: { from: number; lines: [string, boolean?][][] }[] = [
  { from: 0, lines: [words("Type it"), words("rough.", true)] },
  { from: vAt("improve") - 8, lines: [words("Click"), words("once.", true)] },
  { from: vAt("ready") - 4, lines: [words("Get a"), words("clear prompt.", true)] },
  { from: vAt("replace") + 4, lines: [words("Replace."), words("Send.", true)] },
  { from: V_NA, lines: [words("Saved prompts,"), words("one // away.", true)] },
];

const Headlines: React.FC<{ heads: typeof V_HEADS; end: number; style: React.CSSProperties }> = ({ heads, end, style }) => (
  <>
    {heads.map((h, i) => {
      const to = i + 1 < heads.length ? heads[i + 1].from : end;
      return (
        <Sequence key={i} from={h.from} durationInFrames={to - h.from} layout="none">
          <HeadOut len={to - h.from}><Rise lines={h.lines} gap={2} style={style} /></HeadOut>
        </Sequence>
      );
    })}
  </>
);
const HeadOut: React.FC<{ len: number; children: React.ReactNode }> = ({ len, children }) => {
  const f = useCurrentFrame();
  return <div style={{ position: "absolute", inset: 0, opacity: interpolate(f, [len - 5, len], [1, 0], clamp) }}>{children}</div>;
};

const Panel: React.FC<{ shots: { shot: Shot; from: number }[]; W: number; H: number; radius: number }> = ({ shots, W, H, radius }) => (
  <div style={{ position: "relative", width: W, height: H, borderRadius: radius, overflow: "hidden", background: "#1a1a19",
    border: `4px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}` }}>
    {shots.map((s, i) => (
      <Sequence key={i} from={s.from} durationInFrames={shotFrames(s.shot) + (i < shots.length - 1 ? XF : 0)} layout="none">
        <Fade frames={i === 0 ? 0 : XF}><Rec shot={s.shot} W={W} H={H} /></Fade>
      </Sequence>
    ))}
  </div>
);

export const Vertical: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const body = V_NA + V_NB;
  const enter = spring({ frame: f, fps, config: { damping: 200 } });
  const leave = interpolate(f, [body - 6, body + 10], [0, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <Backdrop />
      <AbsoluteFill style={{ opacity: 1 - leave, transform: `translateY(${-leave * 80}px)` }}>
        <div style={{ position: "absolute", top: 290, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: enter }}><Brand size={66} /></div>
        <div style={{ position: "absolute", top: 420, left: 60, right: 60, height: 300 }}>
          <Headlines heads={V_HEADS} end={body} style={{ fontFamily: FONT, fontSize: 124, lineHeight: 1.02, fontWeight: 800, letterSpacing: "-0.05em", color: INK, textAlign: "center" }} />
        </div>
        <div style={{ position: "absolute", top: 770, left: 32, transform: `translateY(${(1 - enter) * 120}px) scale(${0.94 + 0.06 * enter}) rotate(-0.8deg)`, opacity: enter }}>
          <Panel shots={[{ shot: V_A, from: 0 }, { shot: M_SLASH, from: V_NA }]} W={PANEL.w} H={PANEL.h} radius={44} />
        </div>
        <div style={{ position: "absolute", top: 1456, left: 0, right: 0, textAlign: "center", fontFamily: BODY, fontSize: 34, color: INK_3, opacity: enter }}>
          Works in {SITES}
        </div>
      </AbsoluteFill>
      <Sequence durationInFrames={V_NA} layout="none"><Sfx shot={V_A} /></Sequence>
      <Sequence from={V_NA} durationInFrames={V_NB} layout="none"><Sfx shot={M_SLASH} /></Sequence>
      <Sequence from={V_NA - 6} durationInFrames={30} layout="none"><Audio src={staticFile("audio/whoosh.wav")} volume={0.22} /></Sequence>
      <Sequence from={body}><Outro u={1.12} cta="Free on the Chrome Web Store" sites={false} /></Sequence>
      <Score total={VERTICAL_TOTAL} drumsFrom={0} drumsTo={body} chimeAt={body + 6} />
    </AbsoluteFill>
  );
};

// ---- 3. square, 1:1, loops ----

const Q_A = mRewrite(1.6, 1.3);
const Q_NA = shotFrames(Q_A);
const Q_END = 54;
export const SQUARE_TOTAL = Q_NA + Q_END;

export const Square: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const loop = interpolate(f, [0, 7, SQUARE_TOTAL - 8, SQUARE_TOTAL], [0, 1, 1, 0], clamp); // fades through the backdrop, so it loops
  const end = spring({ frame: f - Q_NA + 4, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <Backdrop />
      <AbsoluteFill style={{ opacity: loop }}>
        <div style={{ position: "absolute", top: 52, left: 56 }}><Brand size={46} /></div>
        <Rise lines={[words("You mumble."), words("We lift.", true)]} gap={2} delay={4}
          style={{ position: "absolute", top: 138, left: 40, right: 40, fontFamily: FONT, fontSize: 112, lineHeight: 1.02, fontWeight: 800, letterSpacing: "-0.05em", color: INK }} />
        <Sticker rot={5} size={26} style={{ position: "absolute", top: 96, right: 60 }}>half a sentence is plenty</Sticker>
        <div style={{ position: "absolute", top: 410, left: 32, filter: `blur(${end * 4}px)`, opacity: 1 - end }}>
          <Panel shots={[{ shot: Q_A, from: 0 }]} W={1000} H={610} radius={36} />
        </div>
        <div style={{ position: "absolute", top: 410, left: 40, width: 1000, height: 610, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center",
          fontFamily: FONT, opacity: end, transform: `scale(${0.94 + 0.06 * end})` }}>
          <Cta size={44}>Free on the Chrome Web Store</Cta>
          <div style={{ marginTop: 34, fontFamily: BODY, fontSize: 30, color: INK, background: CARD, border: `2px solid ${INK}`, borderRadius: 999, padding: "8px 22px" }}>Works in {SITES}</div>
        </div>
      </AbsoluteFill>
      <Sequence durationInFrames={Q_NA} layout="none"><Sfx shot={Q_A} /></Sequence>
      <Score total={SQUARE_TOTAL} drumsFrom={0} drumsTo={Q_NA} chimeAt={Q_NA} />
    </AbsoluteFill>
  );
};
