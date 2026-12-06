/** The side of a stored profile picture, and the longest side of a stored photo. */
export const AVATAR_SIZE = 256;
const PHOTO_MAX = 1600;

/** The part of an image to keep: a square, in the image's own pixels. */
export type Crop = { x: number; y: number; size: number };

/** Decodes an image file. Rejects for a file the browser cannot read. */
export function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable image"));
    };
    img.src = url;
  });
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("no image"))),
      "image/jpeg",
      quality,
    ),
  );
}

/** How large an image is drawn so that its longest side is at most `max`. */
export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** A photo as it is stored: a JPEG no larger than it needs to be. */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const img = await loadImage(file);
  const { width, height } = fitWithin(
    img.naturalWidth,
    img.naturalHeight,
    PHOTO_MAX,
  );
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(img, 0, 0, width, height);
  return toJpeg(canvas, 0.85);
}

/** The cropped square as a small JPEG, ready to be a profile picture. */
export function cropAvatar(img: HTMLImageElement, crop: Crop): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  canvas
    .getContext("2d")!
    .drawImage(
      img,
      crop.x,
      crop.y,
      crop.size,
      crop.size,
      0,
      0,
      AVATAR_SIZE,
      AVATAR_SIZE,
    );
  return toJpeg(canvas, 0.9);
}

export const MAX_ZOOM = 4;

/**
 * The square shown by the cropper for a zoom and a center, kept inside the
 * image. At zoom 1 the square is as large as the image allows.
 */
export function cropFor(
  width: number,
  height: number,
  zoom: number,
  cx: number,
  cy: number,
): Crop {
  const size = Math.min(width, height) / Math.min(MAX_ZOOM, Math.max(1, zoom));
  const clamp = (v: number, max: number) =>
    Math.min(Math.max(v - size / 2, 0), max - size);
  return { x: clamp(cx, width), y: clamp(cy, height), size };
}
