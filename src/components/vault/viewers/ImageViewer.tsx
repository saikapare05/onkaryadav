import { useState } from "react";
import { Minus, Plus, Maximize } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ImageViewer({ url, name }: { url: string; name: string }) {
  const [scale, setScale] = useState(1);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-center gap-2 border-b bg-card px-3 py-2">
        <Button size="icon" variant="ghost" onClick={() => setScale((s) => Math.max(0.25, +(s - 0.25).toFixed(2)))} aria-label="Zoom out"><Minus /></Button>
        <span className="w-12 text-center font-mono text-xs text-muted-foreground">{Math.round(scale * 100)}%</span>
        <Button size="icon" variant="ghost" onClick={() => setScale((s) => Math.min(5, +(s + 0.25).toFixed(2)))} aria-label="Zoom in"><Plus /></Button>
        <Button size="icon" variant="ghost" onClick={() => setScale(1)} aria-label="Fit to screen"><Maximize /></Button>
        {dims && <span className="ml-2 font-mono text-xs text-muted-foreground">{dims.w} × {dims.h}px</span>}
      </div>
      <div className="grid flex-1 place-items-center overflow-auto bg-surface bg-grid p-4">
        <img
          src={url}
          alt={name}
          onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="max-h-full max-w-full rounded-lg object-contain shadow-lift transition-transform duration-200"
          style={{ transform: `scale(${scale})`, transformOrigin: "center" }}
        />
      </div>
    </div>
  );
}
