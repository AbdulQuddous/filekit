export type ToolOptions = Readonly<Record<string, string>>;

export type ToolSetting = {
  key: string;
  label: string;
  initial: string;
  when?: readonly [string, readonly string[]];
} & (
  | { type: "select"; options: readonly (readonly [string, string])[] }
  | { type: "number"; min: number; max: number; step?: number }
  | { type: "text"; placeholder?: string; help?: string }
  | { type: "color" }
);

export const pageRange = {
  key: "range", label: "Pages to extract", type: "text", initial: "",
  placeholder: "For example, 2, 4-6",
} satisfies ToolSetting;

export const jpegBackground: ToolSetting = { key: "background", label: "JPEG background color", type: "color", initial: "#ffffff" };
export const jpegQuality: ToolSetting = { key: "quality", label: "Quality (%)", type: "number", min: 45, max: 100, initial: "85" };

export const resizeSettings: ToolSetting[] = [
  { key: "mode", label: "Resize mode", type: "select", initial: "fit", options: [
    ["fit", "Fit within dimensions"], ["fill", "Fill dimensions (center crop)"],
    ["exact", "Stretch to dimensions"], ["percent", "Resize by percentage"],
    ["square", "Square preset (1080 × 1080)"], ["hd", "HD preset (1920 × 1080)"],
  ] },
  { key: "width", label: "Width (px)", type: "number", min: 1, max: 6000, initial: "1200", when: ["mode", ["fit", "fill", "exact"]] },
  { key: "height", label: "Height (px)", type: "number", min: 1, max: 6000, initial: "1200", when: ["mode", ["fit", "fill", "exact"]] },
  { key: "percent", label: "Scale (%)", type: "number", min: 1, max: 300, initial: "50", when: ["mode", ["percent"]] },
];

export const cropSettings: ToolSetting[] = [
  { key: "ratio", label: "Aspect ratio", type: "select", initial: "free", options: [
    ["free", "Free"], ["1", "Square"], ["1.3333333333333333", "4:3"], ["1.7777777777777777", "16:9"], ["0.5625", "9:16"],
  ] },
  { key: "x", label: "Left edge (%)", type: "number", min: 0, max: 99.9999, step: 0.01, initial: "0" },
  { key: "y", label: "Top edge (%)", type: "number", min: 0, max: 99.9999, step: 0.01, initial: "0" },
  { key: "width", label: "Crop width (%)", type: "number", min: 0.0001, max: 100, step: 0.01, initial: "100" },
  { key: "height", label: "Crop height (%)", type: "number", min: 0.0001, max: 100, step: 0.01, initial: "100" },
];

export const imagePdfSettings: ToolSetting[] = [
  { key: "paper", label: "Page size", type: "select", initial: "image", options: [["image", "Match image"], ["a4", "A4"], ["letter", "US Letter"]] },
  { key: "orientation", label: "Orientation", type: "select", initial: "portrait", options: [["portrait", "Portrait"], ["landscape", "Landscape"]], when: ["paper", ["a4", "letter"]] },
  { key: "margin", label: "Margins (points)", type: "number", min: 0, max: 144, initial: "24", when: ["paper", ["a4", "letter"]] },
];

export const pdfExportSettings: ToolSetting[] = [
  { ...pageRange, label: "Pages to export", help: "Leave blank to export all pages." },
  { key: "dpi", label: "Resolution (DPI)", type: "select", initial: "108", options: [["72", "72 DPI"], ["108", "108 DPI"], ["144", "144 DPI"], ["216", "216 DPI"]] },
];

export function numberOption(options: ToolOptions, key: string, fallback: number, min: number, max: number) {
  const input = options[key]?.trim();
  const value = input ? Number(input) : fallback;
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
