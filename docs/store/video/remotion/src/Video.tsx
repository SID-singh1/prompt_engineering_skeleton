// The ~30-second store video. Every interface shot is a real recording of the
// extension (record_scenes.py); this file only frames, paces, captions and
// scores it. Sounds sit on the recorded clicks and keystrokes (events.json).
import React from "react";
import {
  AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import EVENTS from "../public/scenes/events.json";

export const MINT = "#50C8A8";
export const FONT = '"Segoe UI Variable Display", "Segoe UI", Inter, system-ui, sans-serif';
const FADE = 9;
// The music bed. pad.wav is synthesised by make_sounds.py; to use a real track,
// put it in public/audio/ and name it here (e.g. "audio/music.mp3").
export const MUSIC = "audio/pad.wav";
export const MUSIC_VOLUME = 0.22;
// Each UI sound and how loud it sits under the music.
export const SFX: Record<string, { file: string; volume: number }> = {
  click: { file: "audio/click.wav", volume: 0.55 },
  key: { file: "audio/key.wav", volume: 0.12 },
  whoosh: { file: "audio/whoosh.wav", volume: 0.3 },
  pop: { file: "audio/pop.wav", volume: 0.3 },
};

type Cam = { at: number; x: number; y: number; zoom: number }; // focus point in 1080p px of the recording
type Cap = { from: number; to: number; text: React.ReactNode };
type Scene = { name: keyof typeof EVENTS; rate: number; frames: number; cams: Cam[]; caps: Cap[] };

const m = (s: string) => <span style={{ color: MINT }}>{s}</span>;

const SCENES: Scene[] = [
  {
    name: "rewrite", rate: 1.25, frames: 316,
    cams: [
      { at: 0, x: 1100, y: 760, zoom: 1.12 },
      { at: 110, x: 1150, y: 880, zoom: 1.22 },
      { at: 170, x: 1100, y: 760, zoom: 1.24 },
      { at: 316, x: 1150, y: 800, zoom: 1.2 },
    ],
    caps: [
      { from: 6, to: 126, text: <>You know what you mean.</> },
      { from: 132, to: 316, text: <>One click. {m("A clear prompt.")}</> },
    ],
  },
  {
    name: "context", rate: 1.25, frames: 208,
    cams: [
      { at: 0, x: 1100, y: 600, zoom: 1.1 },
      { at: 208, x: 1100, y: 640, zoom: 1.16 },
    ],
    caps: [{ from: 6, to: 208, text: <>See what shaped it. {m("Leave out what doesn't fit.")}</> }],
  },
  {
    name: "reuse", rate: 1.4, frames: 229,
    cams: [
      { at: 0, x: 1050, y: 300, zoom: 1.28 },
      { at: 80, x: 1050, y: 300, zoom: 1.32 },
      { at: 112, x: 1140, y: 900, zoom: 1.18 },
      { at: 229, x: 1140, y: 920, zoom: 1.2 },
    ],
    caps: [
      { from: 6, to: 92, text: <>Save {m("what matters.")}</> },
      { from: 98, to: 229, text: <>Bring it back anywhere with {m("//")}</> },
    ],
  },
];
const END = 105;
export const TOTAL = SCENES.reduce((n, s) => n + s.frames, 0) + END;

export const ease = Easing.bezier(0.45, 0, 0.25, 1);

const camAt = (cams: Cam[], f: number) => {
  const at = cams.map((c) => c.at);
  const k = (key: "x" | "y" | "zoom") =>
    interpolate(f, at, cams.map((c) => c[key]), { easing: ease, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return { x: k("x"), y: k("y"), zoom: k("zoom") };
};

const Caption: React.FC<{ cap: Cap }> = ({ cap }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const len = cap.to - cap.from;
  const inn = spring({ frame: f, fps, config: { damping: 200 }, durationInFrames: 14 });
  const out = interpolate(f, [len - 8, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 70 }}>
      <div style={{
        opacity: inn * out, transform: `translateY(${(1 - inn) * 18}px)`,
        fontFamily: FONT, fontWeight: 700, fontSize: 64, letterSpacing: -1, color: "#f4f6f7",
        padding: "18px 40px", borderRadius: 22, background: "rgba(10,12,14,.78)",
        border: "1px solid rgba(255,255,255,.08)", boxShadow: "0 20px 60px rgba(0,0,0,.45)",
        backdropFilter: "blur(10px)",
      }}>{cap.text}</div>
    </AbsoluteFill>
  );
};

const SceneView: React.FC<{ s: Scene }> = ({ s }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const c = camAt(s.cams, f);
  // Keep the focus point centred without showing past the recording's edges.
  const tx = Math.min(0, Math.max(width - width * c.zoom, width / 2 - c.x * c.zoom));
  const ty = Math.min(0, Math.max(height - height * c.zoom, height / 2 - c.y * c.zoom));
  const opacity = interpolate(f, [0, FADE, s.frames - FADE, s.frames], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity }}>
      <AbsoluteFill style={{ transform: `translate(${tx}px, ${ty}px) scale(${c.zoom})`, transformOrigin: "0 0" }}>
        <OffthreadVideo src={staticFile(`scenes/${s.name}.mp4`)} playbackRate={s.rate} muted />
      </AbsoluteFill>
      {EVENTS[s.name].map((e, i) => {
        const at = Math.round((e.t / s.rate) * 30);
        const fx = SFX[e.kind];
        return fx && at < s.frames - 2 ? (
          <Sequence key={`fx${i}`} from={at} durationInFrames={30}><Audio src={staticFile(fx.file)} volume={fx.volume} /></Sequence>
        ) : null;
      })}
      {s.caps.map((cap, i) => (
        <Sequence key={i} from={cap.from} durationInFrames={cap.to - cap.from}><Caption cap={cap} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: f, fps, config: { damping: 14, stiffness: 120 } });
  const rise = (d: number) => spring({ frame: f - d, fps, config: { damping: 200 } });
  const sweep = interpolate(f, [12, 52], [0, 360], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const glow = interpolate(f, [12, 40, 80], [0, 1, 0.35], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const line = (d: number): React.CSSProperties => ({ opacity: rise(d), transform: `translateY(${(1 - rise(d)) * 16}px)` });
  return (
    <AbsoluteFill style={{
      background: "radial-gradient(900px 600px at 50% 42%, rgba(56,205,175,.16), transparent 70%), radial-gradient(800px 600px at 100% 0%, rgba(113,89,235,.18), transparent 60%), #0b0d10",
      justifyContent: "center", alignItems: "center", fontFamily: FONT, color: "#f2f4f5",
      opacity: interpolate(f, [0, FADE], [0, 1], { extrapolateRight: "clamp" }),
    }}>
      <div style={{ position: "relative", width: 230, height: 230, transform: `scale(${0.85 + 0.15 * pop})` }}>
        <div style={{ position: "absolute", inset: -60, borderRadius: "50%", background: `radial-gradient(circle, rgba(80,200,168,${0.35 * glow}), transparent 65%)` }} />
        <Img src={staticFile("logo.png")} style={{ position: "absolute", inset: 0, width: 230, height: 230 }} />
        <div style={{
          position: "absolute", inset: 0, borderRadius: 52, opacity: sweep > 0 && sweep < 360 ? 1 : 0,
          background: `conic-gradient(from ${sweep - 40}deg, transparent 0deg, rgba(190,255,235,.0) 10deg, rgba(190,255,235,.55) 38deg, transparent 40deg)`,
          mixBlendMode: "screen",
        }} />
      </div>
      <div style={{ ...line(10), fontSize: 92, fontWeight: 700, letterSpacing: -2, marginTop: 44 }}>Prompt Memory</div>
      <div style={{ ...line(18), fontSize: 42, color: "#b9c2c7", marginTop: 10 }}>Better prompts, <span style={{ color: MINT }}>one click.</span></div>
      <div style={{ ...line(28), fontSize: 26, color: "#8a949a", marginTop: 34, letterSpacing: 0.3 }}>
        Free for Chrome · ChatGPT · Claude · Gemini · Perplexity · Grok
      </div>
    </AbsoluteFill>
  );
};

export const PromptMemoryVideo: React.FC = () => {
  let at = 0;
  return (
    <AbsoluteFill style={{ background: "#0b0d10" }}>
      {SCENES.map((s) => {
        const from = at;
        at += s.frames;
        return <Sequence key={s.name} from={from} durationInFrames={s.frames}><SceneView s={s} /></Sequence>;
      })}
      <Sequence from={at} durationInFrames={END}><EndCard /></Sequence>
      <Sequence from={at + 12}><Audio src={staticFile("audio/chime.wav")} volume={0.4} /></Sequence>
      <Audio src={staticFile(MUSIC)} volume={(f) =>
        MUSIC_VOLUME * interpolate(f, [0, 20, TOTAL - 40, TOTAL], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
    </AbsoluteFill>
  );
};
