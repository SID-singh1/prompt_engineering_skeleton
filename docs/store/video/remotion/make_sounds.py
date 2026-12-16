"""Synthesise the video's sounds, so there is nothing to license.

    python docs/store/video/remotion/make_sounds.py
Writes public/audio/: click, key, whoosh, pop, chime (UI sounds placed on the
recorded events) and pad.wav (a soft 30-second music bed: Cmaj7, Am7,
Fmaj7, G6, resolving to C on the end card). Swap pad.wav for a real track
by setting MUSIC in src/Video.tsx.

For the promo videos (src/Promo.tsx) it also writes a light 100 BPM beat as
two stems, so the edit can drop the drums under the hook and the outro:
beat-music.wav (pad, plucked arpeggio, bass over Am7, Fmaj7, Cmaj7, G6) and
beat-drums.wav (soft kick, snap, hat).
"""
import wave
from pathlib import Path

import numpy as np

SR = 48000
OUT = Path(__file__).resolve().parent / "public" / "audio"
rng = np.random.default_rng(7)


def t(d):
    return np.arange(int(SR * d)) / SR


def save(name, x, stereo_width=0.0, peak=None):
    x = x / (peak or max(1e-9, np.abs(x).max())) * 0.9
    left, right = x, x
    if stereo_width:
        d = int(SR * 0.012)
        right = np.concatenate([np.zeros(d), x[:-d]]) * (1 - stereo_width) + x * stereo_width
    pcm = (np.stack([left, right], 1) * 32767).astype("<i2")
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def note(f):
    return 440 * 2 ** ((f - 69) / 12)


def click():
    tt = t(0.05)
    body = np.sin(2 * np.pi * 2100 * tt) * 0.5 + rng.normal(0, 1, tt.size) * 0.35
    body -= lowpass(body, 1500)
    return body * np.exp(-tt * 140)


def key():
    tt = t(0.03)
    x = rng.normal(0, 1, tt.size)
    x = lowpass(x - lowpass(x, 2500), 6000)
    return x * np.exp(-tt * 260) * 0.5


def whoosh():
    tt = t(0.6)
    x = rng.normal(0, 1, tt.size)
    x = lowpass(x, 1800) - lowpass(x, 250)
    env = np.sin(np.pi * np.clip(tt / 0.6, 0, 1)) ** 2
    return x * env


def pop():
    tt = t(0.2)
    f = 1100 + 500 * np.exp(-tt * 40)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 28)


def chime():
    tt = t(2.4)
    x = np.zeros_like(tt)
    for f, delay, gain in [(note(81), 0, 1), (note(88), 0.09, 0.75), (note(93), 0.18, 0.5)]:
        tt_d = np.clip(tt - delay, 0, None)
        on = tt >= delay
        x += on * gain * np.exp(-tt_d * 2.2) * (np.sin(2 * np.pi * f * tt_d) + 0.25 * np.sin(4 * np.pi * f * tt_d))
    return x


def pad(total=30.0):
    chords = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 55, 64]]  # Cmaj7 Am7 Fmaj7 G6
    seg = 6.4
    tt = t(total)
    x = np.zeros_like(tt)
    plan = [(i * seg, c) for i, c in enumerate(chords)] + [(4 * seg, [48, 55, 60, 64, 67])]  # resolve on C
    for k, (start, chord) in enumerate(plan):
        end = plan[k + 1][0] + 1.2 if k + 1 < len(plan) else total
        span = (tt >= start) & (tt < end)
        local = tt[span] - start
        dur = end - start
        env = np.clip(local / 1.4, 0, 1) * np.clip((dur - local) / 1.4, 0, 1)
        for n in chord:
            f = note(n + 12)
            for det in (-0.12, 0.12):
                ph = rng.uniform(0, 2 * np.pi)
                x[span] += env * (np.sin(2 * np.pi * (f + det) * local + ph)
                                  + 0.18 * np.sin(4 * np.pi * (f + det) * local + ph))
    # A soft pulse on the beat, 104 BPM, so it moves without drums.
    beat = 60 / 104
    x *= 0.82 + 0.18 * np.cos(2 * np.pi * tt / beat) ** 2
    x = lowpass(x, 2200)
    fade = np.clip(tt / 1.0, 0, 1) * np.clip((total - tt) / 2.0, 0, 1)
    return x * fade


def beat(total=36.0, bpm=100):
    from scipy.signal import butter, sosfilt
    step = 60 / bpm
    bar = 4 * step
    n = int(SR * total)
    pads, plucks, bass, drums = (np.zeros(n) for _ in range(4))
    duck = np.ones(n)

    def add(buf, start, x, gain=1.0):
        i = int(start * SR)
        j = min(n, i + x.size)
        if 0 <= i < n:
            buf[i:j] += gain * x[: j - i]

    chords = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 64]]  # Am7 Fmaj7 Cmaj7 G6
    roots = [45, 41, 48, 43]
    arp = [0, 2, 1, 3, 2, 3, 1, 2]
    for b in range(int(np.ceil(total / bar))):
        chord, t0 = chords[b % 4], b * bar
        tt = t(bar + 0.7)
        env = np.clip(tt / 0.6, 0, 1) * np.clip((bar + 0.7 - tt) / 0.7, 0, 1)
        pad_x = np.zeros_like(tt)
        for m in chord:
            for det in (-0.14, 0.14):
                pad_x += np.sin(2 * np.pi * (note(m + 12) + det) * tt + rng.uniform(0, 2 * np.pi))
        add(pads, t0, pad_x * env, 0.045)
        for k, idx in enumerate(arp):
            f = note(chord[idx] + 12)
            tt = t(0.55)
            x = (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(4 * np.pi * f * tt) * np.exp(-tt * 14)
                 + 0.2 * np.sin(6 * np.pi * f * tt) * np.exp(-tt * 22)) * np.exp(-tt * 7) * np.clip(tt / 0.004, 0, 1)
            add(plucks, t0 + k * step / 2, x, 0.17 if k % 2 == 0 else 0.11)
        for pos, beats in ((0, 1.4), (2.5, 0.9)):
            f = note(roots[b % 4])
            tt = t(beats * step)
            x = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(4 * np.pi * f * tt)) * np.exp(-tt * 2.2) * np.clip(tt / 0.01, 0, 1)
            add(bass, t0 + pos * step, x, 0.3)
        for pos in (0, 2) + ((2.5,) if b % 2 else ()):
            tt = t(0.3)
            f = 48 + 90 * np.exp(-tt * 28)
            add(drums, t0 + pos * step, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 11), 0.55)
            i = int((t0 + pos * step) * SR)
            j = min(n, i + tt.size)
            if i < n:
                duck[i:j] *= 1 - 0.4 * np.exp(-tt[: j - i] * 9)
        for pos in (1, 3):
            tt = t(0.12)
            x = sosfilt(butter(2, [1200, 5000], "bandpass", fs=SR, output="sos"), rng.normal(0, 1, tt.size))
            add(drums, t0 + pos * step, x * np.exp(-tt * 38), 0.16)
        for k in range(8):
            tt = t(0.05)
            x = sosfilt(butter(2, 7000, "highpass", fs=SR, output="sos"), rng.normal(0, 1, tt.size))
            add(drums, t0 + k * step / 2, x * np.exp(-tt * 90), 0.07 if k % 2 else 0.035)
    # A dotted-eighth echo on the plucks.
    for delay, gain in ((0.75 * step, 0.28), (1.5 * step, 0.12)):
        d = int(delay * SR)
        plucks[d:] += gain * plucks[:-d].copy()
    music = sosfilt(butter(2, 6500, "lowpass", fs=SR, output="sos"), (pads + bass) * duck + plucks)
    peak = max(np.abs(music).max(), np.abs(drums).max(), np.abs(music + drums).max())
    return music, drums, peak


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    save("click.wav", click())
    save("key.wav", key())
    save("whoosh.wav", whoosh(), 0.5)
    save("pop.wav", pop())
    save("chime.wav", chime(), 0.6)
    save("pad.wav", pad(), 0.5)
    music, drums, peak = beat()
    save("beat-music.wav", music, 0.5, peak)
    save("beat-drums.wav", drums, 0.0, peak)
    print(sorted(p.name for p in OUT.glob("*.wav")))
