"""Render the videos and level their sound.

    python render.py                  # the promo set: StoreFilm, Vertical, Square
    python render.py Vertical         # one of them (or PromptMemory, Showcase)
Each is rendered by Remotion, then its sound is set to -16 LUFS with a limiter,
the level YouTube and the social sites expect. Square also gets a GIF.
Needs ffmpeg (on PATH, or `pip install imageio-ffmpeg`).
"""
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from ff import ffmpeg  # noqa: E402

FILES = {
    "StoreFilm": "prompt-memory-store.mp4",
    "Vertical": "prompt-memory-vertical.mp4",
    "Square": "prompt-memory-square.mp4",
    "PromptMemory": "prompt-memory-30s.mp4",
    "Showcase": "prompt-memory-showcase.mp4",
}
OUT = HERE / "out"
FF = ffmpeg()


def render(comp):
    raw, final = OUT / f"raw-{comp}.mp4", OUT / FILES[comp]
    subprocess.run(f'npx remotion render {comp} "{raw}" --codec h264 --crf 16 --log=error', shell=True, cwd=HERE, check=True)
    subprocess.run([FF, "-loglevel", "error", "-y", "-i", str(raw), "-c:v", "copy",
                    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.75:level=false",
                    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", str(final)], check=True)
    raw.unlink()
    log = subprocess.run([FF, "-hide_banner", "-i", str(final), "-af", "ebur128=peak=true", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    dur = re.search(r"Duration: (\S+),", log)
    loud = re.findall(r"I:\s+(-?[\d.]+) LUFS", log)
    peak = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", log)
    print(f"{final.name}: {dur.group(1) if dur else '?'}, {final.stat().st_size / 1e6:.1f} MB, "
          f"{loud[-1] if loud else '?'} LUFS, peak {peak[-1] if peak else '?'} dBFS", flush=True)
    if comp == "Square":
        gif = final.with_suffix(".gif")
        subprocess.run([FF, "-loglevel", "error", "-y", "-i", str(final), "-filter_complex",
                        "fps=15,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4",
                        str(gif)], check=True)
        print(f"{gif.name}: {gif.stat().st_size / 1e6:.1f} MB", flush=True)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for comp in sys.argv[1:] or ["StoreFilm", "Vertical", "Square"]:
        render(comp)
