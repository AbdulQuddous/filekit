"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { inspectImage } from "@/lib/image-file";
import { cropRegion, photoArea } from "@/lib/image-transform";
import { formatSize } from "@/lib/file-job";
import type { ToolOptions } from "@/lib/tool-settings";

export function ImagePreview({ file, crop, label, passport, changeCrop }: {
  file: Blob; crop?: ToolOptions; label: string; passport?: boolean; changeCrop?: (values: Record<string, string>) => void;
}) {
  const [url, setUrl] = useState("");
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>();
  const frame = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ clientX: number; clientY: number; x: number; y: number; width: number; height: number; resize: boolean } | undefined>(undefined);
  useEffect(() => {
    let active = true;
    let objectUrl: string | undefined;
    const image = file instanceof File ? file : new File([file], "preview", { type: file.type });
    void inspectImage(image).then(() => {
      if (!active) return;
      objectUrl = URL.createObjectURL(file);
      setUrl(objectUrl);
    }).catch(() => {});
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file]);
  if (!url) return null;
  const area = crop && dimensions ? (passport ? photoArea : cropRegion)(dimensions.width, dimensions.height, crop) : undefined;

  function begin(event: PointerEvent<HTMLElement>, resize: boolean) {
    if (!area || !changeCrop || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { ...area, clientX: event.clientX, clientY: event.clientY, resize };
  }

  function move(event: PointerEvent<HTMLElement>) {
    const start = gesture.current;
    const bounds = frame.current?.getBoundingClientRect();
    if (!start || !dimensions || !changeCrop || !bounds?.width || !bounds.height) return;
    const dx = (event.clientX - start.clientX) / bounds.width * dimensions.width;
    const dy = (event.clientY - start.clientY) / bounds.height * dimensions.height;
    const x = start.resize ? start.x : Math.max(0, Math.min(dimensions.width - start.width, start.x + dx));
    const y = start.resize ? start.y : Math.max(0, Math.min(dimensions.height - start.height, start.y + dy));
    let width = start.resize ? Math.min(dimensions.width - x, Math.max(1, start.width + dx)) : start.width;
    let height = start.resize ? Math.min(dimensions.height - y, Math.max(1, start.height + dy)) : start.height;
    const aspect = Number(crop?.ratio);
    if (start.resize && aspect > 0) {
      const scaleX = width / start.width;
      const scaleY = height / start.height;
      const scale = Math.abs(scaleX - 1) >= Math.abs(scaleY - 1) ? scaleX : scaleY;
      width = Math.min(dimensions.width - x, (dimensions.height - y) * aspect, start.width * scale);
      height = width / aspect;
    }
    const percent = (value: number, total: number) => String(Math.round(value / total * 1e8) / 1e6);
    changeCrop({ x: percent(x, dimensions.width), y: percent(y, dimensions.height),
      width: percent(width, dimensions.width), height: percent(height, dimensions.height) });
  }

  return (
    <figure className="file-preview">
      <div ref={frame} className="image-frame">
        {/* A private local Blob URL is ready to decode in the browser. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={label} onLoad={(event) => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} />
        {area && dimensions && <span className={`crop-outline${changeCrop ? " crop-interactive" : ""}`} aria-hidden="true" style={{
          left: `${area.x / dimensions.width * 100}%`, top: `${area.y / dimensions.height * 100}%`,
          width: `${area.width / dimensions.width * 100}%`, height: `${area.height / dimensions.height * 100}%`,
        }} onPointerDown={(event) => begin(event, false)} onPointerMove={move}
          onLostPointerCapture={() => { gesture.current = undefined; }}>
          {changeCrop && <span className="crop-resize" onPointerDown={(event) => begin(event, true)} />}
        </span>}
      </div>
      <figcaption className="muted">{label} · {formatSize(file.size)}{dimensions && ` · ${dimensions.width} × ${dimensions.height} px`}</figcaption>
      {area && changeCrop && <p className="muted">Crop output: {area.width} × {area.height} px</p>}
    </figure>
  );
}

