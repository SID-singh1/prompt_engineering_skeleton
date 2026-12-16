"""Find ffmpeg: the one on PATH, or the copy that `pip install imageio-ffmpeg` brings."""
import shutil


def ffmpeg():
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        raise SystemExit("ffmpeg not found: put it on PATH or `pip install imageio-ffmpeg`")
