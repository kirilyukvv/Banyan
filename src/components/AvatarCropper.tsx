"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/lib/i18n";
import { cropAvatar, cropFor, loadImage, MAX_ZOOM } from "@/lib/image";

/** The side of the square the picture is cropped in, in CSS pixels. */
const VIEW = 272;

/** Mounted afresh for each picture, so every crop starts centered. */
function CropBody({
  image,
  onSave,
}: {
  image: Blob;
  onSave: (avatar: Blob) => Promise<void>;
}) {
  const t = useT();
  const [loaded, setLoaded] = useState<{
    img: HTMLImageElement;
    url: string;
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  // The middle of the crop, in the picture's own pixels.
  const [center, setCenter] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let stale = false;
    const url = URL.createObjectURL(image);
    loadImage(image).then(
      (img) => {
        if (stale) return;
        setCenter({ x: img.naturalWidth / 2, y: img.naturalHeight / 2 });
        setLoaded({ img, url });
      },
      () => !stale && setFailed(true),
    );
    return () => {
      stale = true;
      URL.revokeObjectURL(url);
    };
  }, [image]);

  const width = loaded?.img.naturalWidth ?? 1;
  const height = loaded?.img.naturalHeight ?? 1;
  const crop = cropFor(width, height, zoom, center.x, center.y);
  const scale = VIEW / crop.size;

  // Moves the crop by a distance on screen; the picture follows the finger.
  const moveBy = (dx: number, dy: number) =>
    setCenter({
      x: crop.x + crop.size / 2 - dx / scale,
      y: crop.y + crop.size / 2 - dy / scale,
    });
  const zoomTo = (next: number) => {
    // Keep what is in the middle in the middle.
    setCenter({ x: crop.x + crop.size / 2, y: crop.y + crop.size / 2 });
    setZoom(Math.min(MAX_ZOOM, Math.max(1, next)));
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t.avatarTitle}</DialogTitle>
        <DialogDescription>{t.avatarIntro}</DialogDescription>
      </DialogHeader>

      {failed ? (
        <p className="text-sm text-destructive">{t.photoUnreadable}</p>
      ) : !loaded ? (
        <Spinner aria-label={t.loading} className="self-center" />
      ) : (
        <div className="flex flex-col items-center gap-4">
          <div
            role="img"
            aria-label={t.avatarArea}
            tabIndex={0}
            data-crop={`${Math.round(crop.x)},${Math.round(crop.y)},${Math.round(crop.size)}`}
            className="relative cursor-grab touch-none overflow-hidden rounded-lg bg-muted outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
            style={{ width: VIEW, height: VIEW }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              moveBy(e.clientX - drag.current.x, e.clientY - drag.current.y);
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onWheel={(e) => zoomTo(zoom * Math.exp(-e.deltaY * 0.002))}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 40 : 10;
              if (e.key === "ArrowLeft") moveBy(step, 0);
              else if (e.key === "ArrowRight") moveBy(-step, 0);
              else if (e.key === "ArrowUp") moveBy(0, step);
              else if (e.key === "ArrowDown") moveBy(0, -step);
              else if (e.key === "+" || e.key === "=") zoomTo(zoom * 1.1);
              else if (e.key === "-") zoomTo(zoom / 1.1);
              else return;
              e.preventDefault();
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={loaded.url}
              alt=""
              draggable={false}
              className="pointer-events-none absolute max-w-none"
              style={{
                width: width * scale,
                height: height * scale,
                left: -crop.x * scale,
                top: -crop.y * scale,
              }}
            />
            {/* The round frame: what is outside it will not be in the picture. */}
            <div className="pointer-events-none absolute inset-0 rounded-full [box-shadow:0_0_0_999px_color-mix(in_oklab,var(--background)_65%,transparent)] ring-2 ring-background" />
          </div>
          <Slider
            aria-label={t.avatarZoom}
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={[zoom]}
            onValueChange={(value) =>
              zoomTo(Array.isArray(value) ? value[0] : value)
            }
            style={{ width: VIEW }}
          />
        </div>
      )}

      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>
          {t.cancel}
        </DialogClose>
        <Button
          disabled={!loaded || busy}
          onClick={async () => {
            if (!loaded) return;
            setBusy(true);
            await onSave(await cropAvatar(loaded.img, crop));
            setBusy(false);
          }}
        >
          {busy && <Spinner data-icon="inline-start" />}
          {t.save}
        </Button>
      </DialogFooter>
    </>
  );
}

/** Crops a picture to a square for a profile photo: drag to move, slide to zoom. */
export function AvatarCropper({
  image,
  onClose,
  onSave,
}: {
  /** The picture to crop; `null` keeps the dialog closed. */
  image: Blob | null;
  onClose: () => void;
  onSave: (avatar: Blob) => Promise<void>;
}) {
  return (
    <Dialog open={image !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        {image && <CropBody image={image} onSave={onSave} />}
      </DialogContent>
    </Dialog>
  );
}
