import { degrees, type PDFFont, type PDFPage } from "pdf-lib";

export type OverlayPosition = "center" | "top" | "bottom" | "diagonal";

export function overlayLayout(page: PDFPage, font: PDFFont, text: string, position: OverlayPosition, preferredSize: number) {
  const media = page.getMediaBox();
  const crop = page.getCropBox();
  const left = Math.max(media.x, crop.x);
  const bottom = Math.max(media.y, crop.y);
  const right = Math.min(media.x + media.width, crop.x + crop.width);
  const top = Math.min(media.y + media.height, crop.y + crop.height);
  const box = right > left && top > bottom
    ? { x: left, y: bottom, width: right - left, height: top - bottom } : media;
  const rotation = ((page.getRotation().angle % 360) + 360) % 360;
  const sideways = rotation === 90 || rotation === 270;
  const width = sideways ? box.height : box.width;
  const height = sideways ? box.width : box.height;
  const slope = position === "diagonal" ? Math.min(Math.PI / 4, Math.atan2(height, width)) : 0;
  const cos = Math.cos(slope);
  const sin = Math.sin(slope);
  const widthAtOne = font.widthOfTextAtSize(text, 1);
  const fontHeightAtOne = font.heightAtSize(1);
  const size = Math.min(preferredSize, width * 0.85 / (widthAtOne * cos + fontHeightAtOne * sin),
    height * 0.85 / (widthAtOne * sin + fontHeightAtOne * cos));
  const textWidth = font.widthOfTextAtSize(text, size);
  const textHeight = font.heightAtSize(size, { descender: false });
  const inset = Math.min(18, height / 12);
  // Place the text in the visible page's bottom-left coordinate system first.
  const x = (width - textWidth * cos + textHeight * sin) / 2;
  const y = position === "bottom" ? inset : position === "top" ? height - inset - textHeight
    : (height - textWidth * sin - textHeight * cos) / 2;
  const point = rotation === 90 ? [box.width - y, x] : rotation === 180 ? [box.width - x, box.height - y]
    : rotation === 270 ? [y, box.height - x] : [x, y];
  return { size, x: box.x + point[0], y: box.y + point[1], rotate: degrees(rotation + slope * 180 / Math.PI) };
}
