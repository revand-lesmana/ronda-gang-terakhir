"""Generate smaller lossless WebP decals for Pages builds. Original PNGs are retained.
Requires Pillow 12.3.0; decoded RGBA equality (including transparent RGB) is mandatory."""
from pathlib import Path
from PIL import Image
import io
root = Path(__file__).resolve().parents[1] / "assets" / "decals"
total_before = total_after = 0
for src in sorted(root.glob("DEC-*.png")):
    with Image.open(src) as image:
        rgba = image.convert("RGBA")
        buf = io.BytesIO()
        rgba.save(buf, format="WEBP", lossless=True, quality=75, method=3, exact=True)
        data = buf.getvalue()
        with Image.open(io.BytesIO(data)) as decoded:
            assert decoded.size == rgba.size and decoded.convert("RGBA").tobytes() == rgba.tobytes(), src
        before = src.stat().st_size
        assert len(data) < before, f"WebP not smaller: {src}"
        src.with_suffix(".webp").write_bytes(data)
        total_before += before
        total_after += len(data)
        print(f"{src.name}: {before} -> {len(data)} bytes; RGBA exact")
assert total_before > 0
print(f"Decals total {total_before} -> {total_after} bytes ({100*(1-total_after/total_before):.2f}% smaller)")
