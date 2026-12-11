---
name: image-processing
description: Process images for the web and apps safely and reproducibly - resize and crop, convert to WebP/AVIF, strip EXIF/GPS metadata, fix orientation and color profiles, remove backgrounds, generate responsive sizes and sprite sheets, and batch jobs with sharp (Node), Pillow or OpenCV (Python). Use when preparing, optimizing or transforming images, building an upload pipeline, or cutting out subjects for avatars and product photos.
license: MIT
metadata:
  version: "1.0.0"
  author: Nheb Panha
  category: Media
  tags: images, sharp, pillow, opencv, webp, avif, optimization
---

# Image processing

Produce small, correct images without surprises: right orientation, right colors, no leaked
metadata, predictable output names. Never overwrite originals.

## When to use

- Optimizing images for a website or app (sizes, formats, quality).
- Building an upload pipeline that validates and transforms user images.
- Cutting out a subject (transparent background) for avatars, stickers or product shots.
- Batch converting, renaming or slicing images (sprite sheets, turnaround sheets).

## Workflow

1. **Inventory the inputs:** format, dimensions, color profile, alpha, orientation tag, size.
   (`sharp(file).metadata()` or `PIL.Image.open(f)` + `getexif()`.)
2. **Decide the outputs** before coding: target widths, formats, quality, naming scheme, and
   where they go. Write them down as a small config.
3. **Process into a new folder** (`out/`), never in place. Keep originals untouched.
4. **Verify** a sample visually (light and dark backgrounds for transparent images) and check
   file sizes against the budget.

## Rules

- **Auto-orient first** (`sharp().rotate()` / `ImageOps.exif_transpose`), then strip metadata.
  Removing EXIF before rotating leaves photos sideways.
- **Strip metadata** from anything public (GPS, camera serials). Keep only the ICC profile,
  converted to sRGB.
- **Convert to sRGB** before encoding for the web; wide-gamut sources look dull otherwise.
- **Resize down, never up.** `withoutEnlargement: true`. Use Lanczos for photos.
- **Formats:** AVIF (quality ~50) with a WebP (~75) fallback for photos; PNG or WebP lossless
  for UI with sharp edges; SVG for icons and logos. JPEG only when a target needs it.
- **Responsive sizes:** 320, 640, 960, 1280, 1920 px widths, served with `srcset` + `sizes`.
- **Alpha:** keep transparency through the pipeline (no JPEG); premultiply when resizing to
  avoid dark fringes (sharp does this; in OpenCV handle it yourself).
- **Untrusted uploads:** check the real type from the bytes (magic numbers), cap dimensions
  (e.g. 12000 x 12000) and file size before decoding, and decode in a worker with limits
  (`sharp({ limitInputPixels })`, `Image.MAX_IMAGE_PIXELS`).
- **Deterministic names:** `<name>-<width>.<ext>` or a content hash for cache busting.

## sharp (Node) batch example

```js
import sharp from 'sharp'
import { mkdir, readdir } from 'node:fs/promises'
import { join, parse } from 'node:path'

const widths = [320, 640, 960, 1280]
await mkdir('out', { recursive: true })

for (const file of await readdir('images')) {
  if (!/\.(jpe?g|png|webp|tiff?)$/i.test(file)) continue
  const { name } = parse(file)
  const base = sharp(join('images', file), { limitInputPixels: 12000 * 12000 })
    .rotate()            // apply EXIF orientation
    .toColorspace('srgb')
  for (const w of widths) {
    const resized = base.clone().resize({ width: w, withoutEnlargement: true })
    await resized.clone().avif({ quality: 50 }).toFile(`out/${name}-${w}.avif`)
    await resized.clone().webp({ quality: 75 }).toFile(`out/${name}-${w}.webp`)
  }
}
```

sharp drops EXIF/GPS by default; call `.keepIccProfile()` (or `.withMetadata()` only when you
deliberately want metadata kept).

## Pillow (Python) example

```python
from pathlib import Path
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = 12000 * 12000
out = Path("out"); out.mkdir(exist_ok=True)
for src in Path("images").glob("*.[jp][pn]g"):
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im)          # orientation, then metadata is not copied
        im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
        im.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
        im.save(out / f"{src.stem}-1280.webp", "WEBP", quality=75, method=6)
```

## Background removal

1. Use a segmentation model (e.g. `rembg` with `isnet-general-use`, or a hosted API) to get a mask.
2. Refine the edge: small feather (1-2 px), remove halos by decontaminating edge colors.
3. Trim transparent borders, then pad to a consistent canvas so a set of images aligns.
4. Export WebP/PNG with alpha; check on light and dark backgrounds.

## Sprite and turnaround sheets

- Slice a grid sheet (e.g. 3 x 3) by computing cells from the image size, not hard-coded pixels.
- Align subjects across frames by the same anchor (e.g. eye line), not by bounding boxes.
- Export each frame at the same canvas size so animations don't jump.

## Done when

- No output is larger than the original, and each is within the size budget.
- Orientation, colors and transparency look right on a sample; no EXIF/GPS in public files.
- The script is re-runnable and documents its inputs, outputs and settings.
