// The showcase cut (~27 s): the same real recordings, shown in a floating,
// tilted browser window on a moving gradient, with big headlines beside it.
// Made for the homepage, social posts and a second store video.
import React from "react";
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import EVENTS from "../public/scenes/events.json";
import { FONT, MINT, MUSIC, MUSIC_VOLUME, SFX, ease } from "./Video";

const HOOK = 75;
const OUTRO = 96;
const XF = 10; // cross-fade between scenes inside the window
// The window shows this part of each 1920x1080 recording: the chat without its sidebar.
const CROP = { x: 340, y: 143, w: 1580, h: 937 };
const WIN = { w: 1180, h: Math.round((1180 * 937) / 1580) };

type Shot = { name: keyof typeof EVENTS; rate: number; frames: number; kicker: string; head: React.ReactNode; sub: string };
const m = (s: string) => <span style={{ color: MINT }}>{s}</span>;

const SHOTS: Shot[] = [
  { name: "rewrite", rate: 1.5, frames: 262, kicker: "Rewrite", head: <>One click.<br />{m("A clear prompt.")}</>,
    sub: "Press ⊕ in ChatGPT, Claude, Gemini, Perplexity or Grok. Read it, then replace your draft." },
  { name: "context", rate: 1.45, frames: 178, kicker: "Context", head: <>See what<br />{m("shaped it.")}</>,
    sub: "Leave out a saved prompt that doesn't fit, and retry." },
  { name: "reuse", rate: 1.6, frames: 198, kicker: "Library", head: <>Save it once.<br />{m("Reuse it with //")}</>,
    sub: "Keep any text as context. Type // to bring a saved prompt back." },
];
const STARTS = SHOTS.reduce<number[]>((a, s, i) => [...a, i === 0 ? HOOK : a[i - 1] + SHOTS[i - 1].frames], []);
export const SHOWCASE_TOTAL = HOOK + SHOTS.reduce((n, s) => n + s.frames, 0) + OUTRO;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  const a = Math.sin(f / 70) * 120;
  const b = Math.cos(f / 90) * 140;
  return (
    <AbsoluteFill style={{
      background: `radial-gradient(1100px 700px at ${18 + a / 40}% ${8 + b / 60}%, rgba(56,205,175,.26), transparent 60%),
        radial-gradient(1000px 800px at ${100 - b / 50}% ${105 + a / 60}%, rgba(113,89,235,.32), transparent 60%),
        radial-gradient(700px 500px at 60% 40%, rgba(75,151,202,.10), transparent 70%), #090b0e`,
    }}>
      <AbsoluteFill style={{
        backgroundImage: "linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px)",
        backgroundSize: "64px 64px", maskImage: "radial-gradient(ellipse at 60% 50%, black 30%, transparent 75%)",
        transform: `translateY(${(f * 0.25) % 64}px)`,
      }} />
    </AbsoluteFill>
  );
};

// Words rise in one after another.
const Words: React.FC<{ text: string; delay?: number; style?: React.CSSProperties }> = ({ text, delay = 0, style }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={style}>
      {text.split(" ").map((w, i) => {
        const p = spring({ frame: f - delay - i * 4, fps, config: { damping: 200 } });
        return <span key={i} style={{ display: "inline-block", opacity: p, transform: `translateY(${(1 - p) * 40}px)`, marginRight: "0.26em" }}>{w}</span>;
      })}
    </div>
  );
};

const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const out = interpolate(f, [HOOK - 10, HOOK], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily: FONT, opacity: out }}>
      <Words text="You know what you mean." style={{ fontSize: 96, fontWeight: 750, letterSpacing: -2, color: "#f4f6f7" }} />
      <Words text="The AI doesn't always." delay={22} style={{ fontSize: 96, fontWeight: 750, letterSpacing: -2, color: MINT, marginTop: 6 }} />
    </AbsoluteFill>
  );
};

const Copy: React.FC<{ s: Shot; len: number }> = ({ s, len }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = (d: number) => spring({ frame: f - d, fps, config: { damping: 200 } });
  const out = interpolate(f, [len - 10, len], [1, 0], clamp);
  const line = (d: number): React.CSSProperties => ({ opacity: p(d) * out, transform: `translateX(${(1 - p(d)) * -40}px)` });
  return (
    <div style={{ position: "absolute", left: 90, top: 0, bottom: 0, width: 580, display: "flex", flexDirection: "column", justifyContent: "center", fontFamily: FONT }}>
      <div style={{ ...line(0), fontSize: 22, fontWeight: 700, letterSpacing: 4, textTransform: "uppercase", color: MINT }}>{s.kicker}</div>
      <div style={{ ...line(5), fontSize: 66, lineHeight: 1.06, fontWeight: 750, letterSpacing: -2, color: "#f4f6f7", marginTop: 18 }}>{s.head}</div>
      <div style={{ ...line(12), fontSize: 27, lineHeight: 1.4, color: "#a9b3b9", marginTop: 26 }}>{s.sub}</div>
    </div>
  );
};

// The browser window: chrome bar, then the recording, cropped to the chat.
const Window: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: f - HOOK + 14, fps, config: { damping: 18, stiffness: 70 } });
  const leave = interpolate(f, [SHOWCASE_TOTAL - OUTRO - 6, SHOWCASE_TOTAL - OUTRO + 14], [0, 1], { ...clamp, easing: ease });
  const tiltY = interpolate(enter, [0, 1], [-28, -9]) + Math.sin(f / 60) * 2.2 + leave * 20;
  const tiltX = interpolate(enter, [0, 1], [14, 4]) + Math.cos(f / 75) * 1.4;
  const s = WIN.w / CROP.w;
  return (
    <div style={{ position: "absolute", right: 70, top: "50%", width: WIN.w, height: WIN.h + 44, perspective: 2200,
      transform: `translateY(-50%) translateX(${(1 - enter) * 500 + leave * 300}px)`, opacity: Math.min(enter, 1 - leave) }}>
      <div style={{ width: "100%", height: "100%", borderRadius: 18, overflow: "hidden", transformStyle: "preserve-3d",
        transform: `rotateY(${tiltY}deg) rotateX(${tiltX}deg)`, background: "#1b1b1a",
        boxShadow: "0 60px 140px rgba(0,0,0,.6), 0 0 0 1px rgba(255,255,255,.09), 0 0 80px rgba(80,200,168,.12)" }}>
        <div style={{ height: 44, display: "flex", alignItems: "center", gap: 9, padding: "0 18px", background: "#141516", borderBottom: "1px solid rgba(255,255,255,.06)" }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c, opacity: 0.85 }} />)}
          <div style={{ marginLeft: 18, flex: 1, maxWidth: 520, height: 26, borderRadius: 13, background: "rgba(255,255,255,.06)" }} />
          <Img src={staticFile("logo.png")} style={{ width: 22, height: 22, marginLeft: "auto", borderRadius: 5 }} />
        </div>
        <div style={{ position: "relative", width: WIN.w, height: WIN.h, overflow: "hidden" }}>
          {SHOTS.map((sh, i) => {
            const from = STARTS[i] - (i === 0 ? 0 : XF);
            const len = sh.frames + (i === 0 ? 0 : XF);
            return (
              <Sequence key={sh.name} from={from} durationInFrames={len} layout="none">
                <ShotVideo shot={sh} first={i === 0} scale={s} />
              </Sequence>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const ShotVideo: React.FC<{ shot: Shot; first: boolean; scale: number }> = ({ shot, first, scale }) => {
  const f = useCurrentFrame();
  const fade = first ? 1 : interpolate(f, [0, XF], [0, 1], clamp);
  return (
    <div style={{ position: "absolute", left: -CROP.x * scale, top: -CROP.y * scale, width: 1920 * scale, height: 1080 * scale, opacity: fade }}>
      <OffthreadVideo src={staticFile(`scenes/${shot.name}.mp4`)} playbackRate={shot.rate} muted style={{ width: "100%", height: "100%" }} />
    </div>
  );
};

const Outro: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = (d: number) => spring({ frame: f - d, fps, config: { damping: 14, stiffness: 110 } });
  const q = (d: number) => spring({ frame: f - d, fps, config: { damping: 200 } });
  const glow = interpolate(f, [10, 30, 90], [0, 1, 0.4], clamp);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily: FONT, color: "#f2f4f5" }}>
      <div style={{ position: "relative", transform: `scale(${0.6 + 0.4 * p(6)})`, opacity: q(6) }}>
        <div style={{ position: "absolute", inset: -90, borderRadius: "50%", background: `radial-gradient(circle, rgba(80,200,168,${0.4 * glow}), transparent 65%)` }} />
        <Img src={staticFile("logo.png")} style={{ position: "relative", width: 200, height: 200 }} />
      </div>
      <div style={{ opacity: q(14), transform: `translateY(${(1 - q(14)) * 20}px)`, fontSize: 96, fontWeight: 750, letterSpacing: -2, marginTop: 40 }}>Prompt Memory</div>
      <div style={{ opacity: q(22), fontSize: 40, color: "#b9c2c7", marginTop: 8 }}>Better prompts, <span style={{ color: MINT }}>one click.</span></div>
      <div style={{ opacity: q(32), transform: `scale(${0.9 + 0.1 * q(32)})`, marginTop: 44, padding: "18px 40px", borderRadius: 40,
        background: MINT, color: "#062a22", fontSize: 32, fontWeight: 700, boxShadow: "0 12px 40px rgba(80,200,168,.35)" }}>
        Add to Chrome, free
      </div>
    </AbsoluteFill>
  );
};

export const Showcase: React.FC = () => {
  const outroAt = SHOWCASE_TOTAL - OUTRO;
  return (
    <AbsoluteFill style={{ background: "#090b0e" }}>
      <Backdrop />
      <Sequence durationInFrames={HOOK}><Hook /></Sequence>
      <Window />
      {SHOTS.map((s, i) => (
        <Sequence key={s.name} from={STARTS[i]} durationInFrames={s.frames}>
          <Copy s={s} len={s.frames} />
          {EVENTS[s.name].map((e, j) => {
            const at = Math.round((e.t / s.rate) * 30);
            const fx = SFX[e.kind];
            return fx && at < s.frames - 2 ? (
              <Sequence key={j} from={at} durationInFrames={30}><Audio src={staticFile(fx.file)} volume={fx.volume} /></Sequence>
            ) : null;
          })}
        </Sequence>
      ))}
      {SHOTS.slice(1).map((s, i) => (
        <Sequence key={`w${i}`} from={STARTS[i + 1] - 8} durationInFrames={30}><Audio src={staticFile("audio/whoosh.wav")} volume={0.25} /></Sequence>
      ))}
      <Sequence from={outroAt}><Outro /></Sequence>
      <Sequence from={outroAt + 8}><Audio src={staticFile("audio/chime.wav")} volume={0.4} /></Sequence>
      <Audio src={staticFile(MUSIC)} volume={(f) =>
        MUSIC_VOLUME * interpolate(f, [0, 20, SHOWCASE_TOTAL - 40, SHOWCASE_TOTAL], [0, 1, 1, 0], clamp)} />
    </AbsoluteFill>
  );
};
