"use client";

import { ImagePlusIcon, Trash2Icon, UserRoundIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AvatarCropper } from "./AvatarCropper";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { fill, useT } from "@/lib/i18n";
import { shrinkPhoto } from "@/lib/image";
import type { Photo, PhotosApi } from "@/lib/supabase/data";

/**
 * A person's photos: a grid of them, a larger view of one, and for someone
 * who may edit, adding, deleting and choosing the profile picture.
 */
export function PersonPhotos({
  personId,
  name,
  hasAvatar,
  api,
  canEdit,
}: {
  personId: string;
  name: string;
  hasAvatar: boolean;
  api: PhotosApi;
  canEdit: boolean;
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [viewing, setViewing] = useState<Photo | null>(null);
  const [cropping, setCropping] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);

  const report = (error: unknown) =>
    toast.error(t.somethingWrong, { description: (error as Error).message });

  useEffect(() => {
    let stale = false;
    api.list(personId).then(
      (list) => !stale && setPhotos(list),
      (error: Error) => {
        if (stale) return;
        setPhotos([]);
        toast.error(t.somethingWrong, { description: error.message });
      },
    );
    return () => {
      stale = true;
    };
  }, [api, personId, t]);

  const add = async (files: File[]) => {
    setBusy(true);
    let first: Blob | null = null;
    for (const file of files) {
      let image: Blob;
      try {
        image = await shrinkPhoto(file);
      } catch {
        toast.error(fill(t.photoUnreadableNamed, { file: file.name }));
        continue;
      }
      try {
        const photo = await api.add(personId, image);
        setPhotos((list) => [...(list ?? []), photo]);
        first ??= image;
      } catch (error) {
        report(error);
      }
    }
    setBusy(false);
    // The first photo of someone without a picture is offered as one.
    if (first && !hasAvatar) setCropping(first);
  };

  if (photos === null) return null;
  if (!canEdit && photos.length === 0) return null;

  return (
    <section data-photos>
      <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {t.photos}
      </h3>
      {photos.length > 0 && (
        <ul className="mb-2 grid grid-cols-3 gap-1.5">
          {photos.map((photo, i) => (
            <li key={photo.id}>
              <button
                type="button"
                onClick={() => setViewing(photo)}
                aria-label={fill(t.photoOpen, { n: String(i + 1) })}
                className="block aspect-square w-full cursor-pointer overflow-hidden rounded-md bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              if (files.length > 0) void add(files);
            }}
          />
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            {busy ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <ImagePlusIcon data-icon="inline-start" />
            )}
            {t.photoAdd}
          </Button>
          {hasAvatar && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => api.setAvatar(personId, null).catch(report)}
            >
              {t.avatarRemove}
            </Button>
          )}
        </div>
      )}

      <Dialog
        open={viewing !== null}
        onOpenChange={(open) => !open && setViewing(null)}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{name}</DialogTitle>
          </DialogHeader>
          {viewing && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={viewing.url}
              alt={fill(t.photoOf, { name })}
              className="max-h-[65dvh] w-full rounded-md object-contain"
            />
          )}
          {canEdit && viewing && (
            <DialogFooter>
              <Button
                variant="outline"
                onClick={async () => {
                  const photo = viewing;
                  try {
                    await api.remove(photo);
                    setPhotos((list) =>
                      (list ?? []).filter((p) => p.id !== photo.id),
                    );
                    setViewing(null);
                  } catch (error) {
                    report(error);
                  }
                }}
              >
                <Trash2Icon data-icon="inline-start" />
                {t.photoDelete}
              </Button>
              <Button
                onClick={async () => {
                  try {
                    setCropping(await api.image(viewing));
                    setViewing(null);
                  } catch (error) {
                    report(error);
                  }
                }}
              >
                <UserRoundIcon data-icon="inline-start" />
                {t.avatarUse}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <AvatarCropper
        image={cropping}
        onClose={() => setCropping(null)}
        onSave={async (avatar) => {
          try {
            await api.setAvatar(personId, avatar);
            setCropping(null);
          } catch (error) {
            report(error);
          }
        }}
      />
    </section>
  );
}
