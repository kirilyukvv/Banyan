"use client";

import { InfoIcon } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { getHint, hintUrl } from "@/lib/help";
import { fill, useLocale, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * A short explanation beside an element, with a "Learn more" link to the user
 * documentation. It opens on hover, on keyboard focus and on touch, and closes
 * on Esc and on a click outside. `hintKey` is a key from `src/lib/help.ts`,
 * the single list of hints. Not a Tooltip: a tooltip labels an icon button and
 * holds no links.
 */
export function HelpHint({
  hintKey,
  className,
}: {
  hintKey: string;
  className?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const hint = getHint(hintKey);
  const title = hint.title[locale];
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={200}
        closeDelay={150}
        aria-label={fill(t.helpAbout, { name: title })}
        className={cn(
          "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
          className,
        )}
      >
        <InfoIcon className="size-3.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64">
        <PopoverHeader>
          <PopoverTitle>{title}</PopoverTitle>
          <PopoverDescription>{hint.text[locale]}</PopoverDescription>
        </PopoverHeader>
        <a
          href={hintUrl(hint)}
          target="_blank"
          rel="noopener"
          className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:underline"
        >
          {t.helpLearnMore}
        </a>
      </PopoverContent>
    </Popover>
  );
}
