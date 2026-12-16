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

const FPS = 30;
const MINT = "#50C8A8";
const INK = "#f4f6f7";
const FONT = '"Segoe UI Variable Display", "Segoe UI", Inter, system-ui, sans-serif';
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
const mint = (s: string) => <span style={{ color: MINT }}>{s}</span>;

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
  const a = Math.sin(f / 70) * 120;
  const b = Math.cos(f / 90) * 140;
  return (
    <AbsoluteFill style={{
      background: `radial-gradient(70% 60% at ${16 + a / 40}% ${6 + b / 60}%, rgba(56,205,175,.27), transparent 62%),
        radial-gradient(70% 65% at ${100 - b / 50}% ${104 + a / 60}%, rgba(113,89,235,.34), transparent 62%),
        radial-gradient(45% 40% at 60% 42%, rgba(75,151,202,.10), transparent 70%), #090b0e`,
    }}>
      <AbsoluteFill style={{
        backgroundImage: "linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px)",
        backgroundSize: "64px 64px", maskImage: "radial-gradient(ellipse at 55% 50%, black 30%, transparent 78%)",
        transform: `translateY(${(f * 0.25) % 64}px)`,
      }} />
    </AbsoluteFill>
  );
};

/** Words that rise in one after another. Give lines as arrays of [word, isMint]. */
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
            return <span key={j} style={{ display: "inline-block", opacity: p, transform: `translateY(${(1 - p) * 0.45}em)`, marginRight: "0.25em", color: hot ? MINT : undefined }}>{w}</span>;
          })}
        </div>
      ))}
    </div>
  );
};
const words = (s: string, hot = false): [string, boolean?][] => s.split(" ").map((w) => [w, hot]);

const Brand: React.FC<{ size: number }> = ({ size }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.32, fontFamily: FONT, fontSize: size * 0.62, fontWeight: 650, color: "#d5efe8", letterSpacing: 0.2 }}>
    <Img src={staticFile("logo.png")} style={{ width: size, height: size }} />Prompt Memory
  </div>
);

/** Logo, name, tagline, a call to action. u is the unit: 1 on a 1080-px-tall landscape frame. */
const Outro: React.FC<{ u: number; cta: string; sites?: boolean }> = ({ u, cta, sites = true }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: f - 4, fps, config: { damping: 13, stiffness: 110 } });
  const q = (d: number) => spring({ frame: f - d, fps, config: { damping: 200 } });
  const glow = interpolate(f, [6, 26, 90], [0, 1, 0.45], clamp);
  const sweep = interpolate(f, [10, 44], [0, 360], { ...clamp, easing: ease });
  const up = (d: number): React.CSSProperties => ({ opacity: q(d), transform: `translateY(${(1 - q(d)) * 22 * u}px)` });
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily: FONT, color: "#f2f4f5", textAlign: "center" }}>
      <div style={{ position: "relative", width: 210 * u, height: 210 * u, transform: `scale(${0.55 + 0.45 * pop})`, opacity: q(4) }}>
        <div style={{ position: "absolute", inset: -100 * u, borderRadius: "50%", background: `radial-gradient(circle, rgba(80,200,168,${0.42 * glow}), transparent 65%)` }} />
        <Img src={staticFile("logo.png")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        <div style={{ position: "absolute", inset: 0, borderRadius: 48 * u, opacity: sweep > 0 && sweep < 360 ? 1 : 0, mixBlendMode: "screen",
          background: `conic-gradient(from ${sweep - 40}deg, transparent 0deg, rgba(190,255,235,0) 14deg, rgba(190,255,235,.42) 30deg, transparent 31deg)` }} />
      </div>
      <div style={{ ...up(12), fontSize: 100 * u, fontWeight: 750, letterSpacing: -2 * u, marginTop: 40 * u }}>Prompt Memory</div>
      <div style={{ ...up(19), fontSize: 44 * u, color: "#b9c2c7", marginTop: 6 * u }}>Better prompts, <span style={{ color: MINT }}>one click.</span></div>
      <div style={{ opacity: q(28), transform: `scale(${0.88 + 0.12 * q(28)})`, marginTop: 46 * u, padding: `${20 * u}px ${44 * u}px`, borderRadius: 60 * u,
        background: MINT, color: "#062a22", fontSize: 34 * u, fontWeight: 700, boxShadow: `0 ${14 * u}px ${44 * u}px rgba(80,200,168,.35)` }}>{cta}</div>
      {sites ? <div style={{ ...up(36), fontSize: 26 * u, color: "#87929a", marginTop: 34 * u, letterSpacing: 0.3 }}>Works in {SITES}</div> : null}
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

const HOOK = 72;
const OUTRO = 108;
const XF = 9;
const WIN = { w: 1200, h: 620, bar: 46 };
type Part = { shot: Shot; kicker: string; head: React.ReactNode; sub: string };
const PARTS: Part[] = [
  { shot: REWRITE, kicker: "Rewrite", head: <>One click.<br />{mint("A clear prompt.")}</>,
    sub: "Type it rough. Press ⊕. Read the rewrite, then replace your draft." },
  { shot: STYLES, kicker: "Styles", head: <>Shorter.<br />{mint("Or open-ended.")}</>,
    sub: "Try another style in a click. Every version stays on the card." },
  { shot: CONTEXT, kicker: "Context", head: <>See what<br />{mint("shaped it.")}</>,
    sub: "Leave out a saved prompt that doesn't fit, and retry." },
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
    <div style={{ position: "absolute", left: 84, top: 0, bottom: 0, width: 570, display: "flex", flexDirection: "column", justifyContent: "center", fontFamily: FONT }}>
      <div style={{ ...line(0), fontSize: 22, fontWeight: 700, letterSpacing: 4, textTransform: "uppercase", color: MINT }}>{`0${index + 1}  ${p.kicker}`}</div>
      <div style={{ ...line(4), fontSize: 68, lineHeight: 1.05, fontWeight: 750, letterSpacing: -2, color: INK, marginTop: 18 }}>{p.head}</div>
      <div style={{ ...line(10), fontSize: 27, lineHeight: 1.42, color: "#a9b3b9", marginTop: 26, maxWidth: 520 }}>{p.sub}</div>
    </div>
  );
};

/** Four ticks under the copy: where in the film you are. */
const Progress: React.FC = () => {
  const f = useCurrentFrame();
  const show = interpolate(f, [HOOK, HOOK + 12, STORE_BODY_END - 8, STORE_BODY_END], [0, 1, 1, 0], clamp);
  return (
    <div style={{ position: "absolute", left: 84, bottom: 86, display: "flex", gap: 10, opacity: show }}>
      {PARTS.map((p, i) => {
        const len = shotFrames(p.shot);
        const fill = interpolate(f, [PART_AT[i], PART_AT[i] + len], [0, 1], clamp);
        return (
          <div key={i} style={{ width: 92, height: 5, borderRadius: 3, background: "rgba(255,255,255,.14)", overflow: "hidden" }}>
            <div style={{ width: `${fill * 100}%`, height: "100%", background: MINT }} />
          </div>
        );
      })}
    </div>
  );
};

const Window: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: f - HOOK + 12, fps, config: { damping: 19, stiffness: 70 } });
  const leave = interpolate(f, [STORE_BODY_END - 6, STORE_BODY_END + 12], [0, 1], { ...clamp, easing: ease });
  const tiltY = interpolate(enter, [0, 1], [-26, -5]) + Math.sin(f / 60) * 1.4 + leave * 18;
  const tiltX = interpolate(enter, [0, 1], [12, 2.5]) + Math.cos(f / 75) * 0.9;
  return (
    <div style={{ position: "absolute", right: 64, top: "50%", width: WIN.w, height: WIN.h + WIN.bar, perspective: 2400,
      transform: `translateY(-50%) translateX(${(1 - enter) * 520 + leave * 320}px)`, opacity: Math.min(enter, 1 - leave) }}>
      <div style={{ width: "100%", height: "100%", borderRadius: 20, overflow: "hidden", transform: `rotateY(${tiltY}deg) rotateX(${tiltX}deg)`, background: "#1a1a19",
        boxShadow: "0 60px 150px rgba(0,0,0,.62), 0 0 0 1px rgba(255,255,255,.1), 0 0 90px rgba(80,200,168,.13)" }}>
        <div style={{ height: WIN.bar, display: "flex", alignItems: "center", gap: 9, padding: "0 18px", background: "#131415", borderBottom: "1px solid rgba(255,255,255,.06)" }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c, opacity: 0.85 }} />)}
          <div style={{ marginLeft: 18, width: 460, height: 26, borderRadius: 13, background: "rgba(255,255,255,.06)" }} />
          <Img src={staticFile("logo.png")} style={{ width: 24, height: 24, marginLeft: "auto" }} />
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

const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const out = interpolate(f, [HOOK - 10, HOOK], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily: FONT, opacity: out, textAlign: "center" }}>
      <Rise lines={[words("You know what you mean."), words("The AI doesn't always.", true)]} gap={3}
        style={{ fontSize: 100, lineHeight: 1.12, fontWeight: 750, letterSpacing: -2.5, color: INK }} />
    </AbsoluteFill>
  );
};

export const StoreFilm: React.FC = () => (
  <AbsoluteFill style={{ background: "#090b0e" }}>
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
    boxShadow: "0 50px 120px rgba(0,0,0,.6), 0 0 0 1.5px rgba(255,255,255,.11), 0 0 110px rgba(80,200,168,.16)" }}>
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
    <AbsoluteFill style={{ background: "#090b0e" }}>
      <Backdrop />
      <AbsoluteFill style={{ opacity: 1 - leave, transform: `translateY(${-leave * 80}px)` }}>
        <div style={{ position: "absolute", top: 290, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: enter }}><Brand size={66} /></div>
        <div style={{ position: "absolute", top: 420, left: 60, right: 60, height: 300 }}>
          <Headlines heads={V_HEADS} end={body} style={{ fontFamily: FONT, fontSize: 118, lineHeight: 1.04, fontWeight: 780, letterSpacing: -3.5, color: INK, textAlign: "center" }} />
        </div>
        <div style={{ position: "absolute", top: 770, left: 40, transform: `translateY(${(1 - enter) * 120}px) scale(${0.94 + 0.06 * enter})`, opacity: enter }}>
          <Panel shots={[{ shot: V_A, from: 0 }, { shot: M_SLASH, from: V_NA }]} W={PANEL.w} H={PANEL.h} radius={44} />
        </div>
        <div style={{ position: "absolute", top: 1456, left: 0, right: 0, textAlign: "center", fontFamily: FONT, fontSize: 34, color: "#8d989f", opacity: enter }}>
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
    <AbsoluteFill style={{ background: "#090b0e" }}>
      <Backdrop />
      <AbsoluteFill style={{ opacity: loop }}>
        <div style={{ position: "absolute", top: 52, left: 56 }}><Brand size={46} /></div>
        <Rise lines={[words("Rough draft in."), words("Clear prompt out.", true)]} gap={2} delay={4}
          style={{ position: "absolute", top: 138, left: 56, right: 40, fontFamily: FONT, fontSize: 104, lineHeight: 1.06, fontWeight: 770, letterSpacing: -3, color: INK }} />
        <div style={{ position: "absolute", top: 410, left: 40, filter: `brightness(${1 - 0.72 * end}) blur(${end * 7}px)` }}>
          <Panel shots={[{ shot: Q_A, from: 0 }]} W={1000} H={610} radius={36} />
        </div>
        <div style={{ position: "absolute", top: 410, left: 40, width: 1000, height: 610, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center",
          fontFamily: FONT, opacity: end, transform: `scale(${0.94 + 0.06 * end})` }}>
          <div style={{ padding: "22px 48px", borderRadius: 60, background: MINT, color: "#062a22", fontSize: 44, fontWeight: 720, boxShadow: "0 14px 50px rgba(80,200,168,.4)" }}>Free on the Chrome Web Store</div>
          <div style={{ marginTop: 26, fontSize: 30, color: "#c3ccd1" }}>Works in {SITES}</div>
        </div>
      </AbsoluteFill>
      <Sequence durationInFrames={Q_NA} layout="none"><Sfx shot={Q_A} /></Sequence>
      <Score total={SQUARE_TOTAL} drumsFrom={0} drumsTo={Q_NA} chimeAt={Q_NA} />
    </AbsoluteFill>
  );
};
