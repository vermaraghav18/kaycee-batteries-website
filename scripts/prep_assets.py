# Converts ../assets (client material) into web-sized WebP files in public/img,
# copies client PDFs to public/docs and products.json to src/data.
# Re-run after any asset change:  python3 scripts/prep_assets.py
import json, shutil
from pathlib import Path
from PIL import Image

SITE = Path(__file__).resolve().parent.parent
A = SITE.parent.parent / "3-photos-renders"
SRC = SITE.parent.parent / "2-client-files" / "from-client-22-11"
OUT = SITE / "public" / "img"
DOCS = SITE / "public" / "docs"


def save(src, dst, width, q=80, crop=None):
    dst = OUT / dst
    dst.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(src)
    if crop:
        im = im.crop(crop)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGBA")
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(dst, "WEBP", quality=q, method=6)
    return im.size


sizes = {}
# brand
sizes["robot-2400"] = save(A / "brand-art/robot-mascot-background-3166.png", "brand/robot-2400.webp", 2400, 72)
sizes["robot-1200"] = save(A / "brand-art/robot-mascot-background-3166.png", "brand/robot-1200.webp", 1200, 72)
# phone crop: robot centred (robot is at ~66% of the width)
im = Image.open(A / "brand-art/robot-mascot-background-3166.png")
w, h = im.size
cw = int(h * 0.75)
cx = int(w * 0.655)
sizes["robot-phone"] = save(A / "brand-art/robot-mascot-background-3166.png", "brand/robot-phone.webp", 900, 72,
                            crop=(cx - cw // 2, 0, cx + cw // 2, h))
sizes["logo"] = save(A / "logo/kaycee-logo.png", "brand/kaycee-logo.webp", 640, 90)
sizes["badge"] = save(A / "logo/50-years-badge.png", "brand/50-years.webp", 320, 90)
sizes["action"] = save(A / "logo/action-logo-blue-bg.png", "brand/action-logo.webp", 375, 90)
sizes["robot-hand"] = save(A / "brand-art/ad-robot-hand-battery.jpg", "brand/robot-hand-battery.webp", 629, 80)
sizes["tractor-strip"] = save(A / "brand-art/tractor-sunset-strip.png", "brand/tractor-strip.webp", 1600, 75)

# renders: 3 angles per model, 2 sizes
for d in sorted((A / "renders").iterdir()):
    for f in sorted(d.glob("*.png")):
        stem = f.stem.lower()
        save(f, f"renders/{stem}.webp", 1000, 80)
        save(f, f"renders/{stem}-sm.webp", 480, 78)

# plant (01 stock + 02 maybe-AI are NOT exported on purpose)
for f in sorted((A / "plant").glob("*.jpg")):
    if f.name.startswith(("01-", "02-")):
        continue
    save(f, f"plant/{f.stem}.webp", 900, 80)

for sub, width in [("team", 600), ("clients", 400), ("awards", 1000), ("certificates", 900), ("products-extra", 600)]:
    for f in sorted((A / sub).iterdir()):
        if f.suffix.lower() in (".jpg", ".png"):
            save(f, f"{sub}/{f.stem}.webp", width, 82)

# client PDFs offered as downloads (clean names)
DOCS.mkdir(parents=True, exist_ok=True)
for src, dst in [
    ("Catalogue-KC-19-08-2026.pdf", "kaycee-catalogue.pdf"),
    ("ISO-9001-2015 CERTIFICATE-ACTION BAT-2025-27 (12.02.27) new.pdf", "iso-9001-2015-certificate.pdf"),
    ("ISO-14001-2015-CERTIFICATE-ACTION BAT-2026-27 (25-07-27) new.pdf", "iso-14001-2015-certificate.pdf"),
    ("ZED-Silver-Surveillance-1-upto-31.10.2025.pdf", "msme-zed-silver-certificate.pdf"),
]:
    shutil.copyfile(SRC / src, DOCS / dst)

(SITE / "src/data").mkdir(parents=True, exist_ok=True)
shutil.copyfile(A / "data/products.json", SITE / "src/data/products.json")
total = sum(p.stat().st_size for p in OUT.rglob("*.webp"))
print(f"{len(list(OUT.rglob('*.webp')))} images, {total/1e6:.1f} MB;", sizes)
