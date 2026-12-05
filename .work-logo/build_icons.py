"""Generate app icons / login logo from the supplied artwork.

The whole square artwork is used for the app icons (no tight crop, so the
book keeps the airy framing of the original).  Corners are rounded so the
icon reads as a square with soft corners on the splash screen, where the
installed app shows the maskable icon un-cropped.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / ".work-logo" / "source.jpg"
ICONS = ROOT / "public" / "icons"

RADIUS_RATIO = 0.225  # iOS-like squircle corner
ICON_CROP = 1304      # full artwork
LOGIN_CROP = 960      # tighter framing only for the 96 px login logo


def load_art() -> Image.Image:
    return Image.open(SRC).convert("RGB")


def square(size: int, out: Path, crop: int, center=(652, 652)) -> Image.Image:
    art = load_art()
    cx, cy = center
    half = crop // 2
    art = art.crop((cx - half, cy - half, cx + half, cy + half))
    art = art.resize((size, size), Image.LANCZOS)
    art.save(out, "PNG", optimize=True)
    print(f"{out.name}: {size}x{size} (crop {crop})")
    return art


def rounded(size: int, out: Path, crop: int, center=(652, 652)) -> None:
    art = load_art()
    cx, cy = center
    half = crop // 2
    art = art.crop((cx - half, cy - half, cx + half, cy + half))
    art = art.resize((size, size), Image.LANCZOS).convert("RGBA")
    ss = 4
    mask = Image.new("L", (size * ss, size * ss), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, size * ss - 1, size * ss - 1],
        radius=int(round(size * ss * RADIUS_RATIO)),
        fill=255,
    )
    art.putalpha(mask.resize((size, size), Image.LANCZOS))
    art.save(out, "PNG", optimize=True)
    print(f"{out.name}: {size}x{size} rounded (crop {crop})")


if __name__ == "__main__":
    ICONS.mkdir(parents=True, exist_ok=True)

    # Splash screen / home screen / taskbar icons: square + rounded corners.
    rounded(512, ICONS / "icon-512.png", ICON_CROP)
    rounded(192, ICONS / "icon-192.png", ICON_CROP)
    rounded(512, ICONS / "icon-maskable-512.png", ICON_CROP)

    # iOS masks the touch icon itself, so keep this one opaque (no alpha).
    square(180, ICONS / "apple-touch-icon.png", ICON_CROP)

    # Login page logo: 2x asset for a 96 px slot, tighter so the bow reads.
    rounded(192, ICONS / "logo-192.png", LOGIN_CROP, center=(648, 690))
