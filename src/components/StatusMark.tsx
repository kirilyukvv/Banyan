"use client";

import {
  CheckCheckIcon,
  CircleIcon,
  CircleQuestionMarkIcon,
  FileTextIcon,
  MessageSquareQuoteIcon,
  ScaleIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react";
import { fill, useLocale, useT } from "@/lib/i18n";
import { statusName } from "@/lib/help";
import type { Status } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * One distinct shape per status, so the mark is never read by color alone.
 * The color follows the spec: a three-step confirmation scale for the first
 * three, muted for the quiet ones, destructive for a conflict.
 */
export const STATUS_VISUALS: Record<
  Status,
  { icon: LucideIcon; className: string }
> = {
  corroborated: { icon: CheckCheckIcon, className: "text-reliability-strong" },
  "single-source": { icon: FileTextIcon, className: "text-reliability-medium" },
  "family-testimony": {
    icon: MessageSquareQuoteIcon,
    className: "text-reliability-weak",
  },
  unassessed: { icon: CircleIcon, className: "text-muted-foreground" },
  hypothesis: {
    icon: CircleQuestionMarkIcon,
    className: "text-muted-foreground",
  },
  unresolved: { icon: ScaleIcon, className: "text-muted-foreground" },
  contradicted: { icon: TriangleAlertIcon, className: "text-destructive" },
};

const sizes = {
  sm: "size-3.5",
  md: "size-4",
  lg: "size-5",
} as const;

/**
 * The mark of a status. Use it everywhere a status is drawn: timeline,
 * person card, list, import preview. With `showLabel` the name is written
 * beside the icon; without it the name still reaches screen readers.
 * Put it inside a button when it opens the reasoning; the mark itself is
 * not interactive.
 */
export function StatusMark({
  status,
  size = "md",
  showLabel = false,
  className,
}: {
  status: Status;
  size?: keyof typeof sizes;
  showLabel?: boolean;
  className?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const { icon: Icon, className: color } = STATUS_VISUALS[status];
  const name = statusName(status, locale);
  return (
    <span
      className={cn("inline-flex items-center gap-1 align-middle", color, className)}
      data-status={status}
    >
      <Icon className={cn("shrink-0", sizes[size])} aria-hidden="true" />
      {showLabel ? (
        <span className="text-xs font-medium text-foreground">{name}</span>
      ) : (
        <span className="sr-only">{fill(t.statusMarkLabel, { name })}</span>
      )}
    </span>
  );
}
