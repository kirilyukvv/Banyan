"use client";

import { HelpHint } from "@/components/HelpHint";
import { StatusMark } from "@/components/StatusMark";
import { ALL_STATUSES } from "@/lib/reliability";
import { statusDescription, statusName } from "@/lib/help";
import { useLocale } from "@/lib/i18n";
import { Demo, Eyebrow, Section } from "./section";

const sizes = ["sm", "md", "lg"] as const;

export function Reliability() {
  const locale = useLocale();
  return (
    <Section
      id="reliability"
      title="Reliability"
      description={
        <>
          Every fact has one of seven statuses. The mark is a shape, a label
          and a text for screen readers; color only adds to it. The first
          three use the <code>reliability-strong</code>,{" "}
          <code>reliability-medium</code> and <code>reliability-weak</code>{" "}
          tokens, the next three <code>muted-foreground</code>, and a conflict{" "}
          <code>destructive</code>. Always draw a status with{" "}
          <code>StatusMark</code>.
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Eyebrow>The seven marks</Eyebrow>
        <ul className="grid gap-3 sm:grid-cols-2">
          {ALL_STATUSES.map((status) => (
            <li
              key={status}
              className="flex items-start gap-3 rounded-xl border bg-card p-3 text-card-foreground"
            >
              <StatusMark status={status} size="lg" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-medium">
                  {statusName(status, locale)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {statusDescription(status, locale)}
                </span>
              </div>
              <HelpHint hintKey={`status.${status}`} />
            </li>
          ))}
        </ul>
      </div>
      <Demo title="With a label">
        {ALL_STATUSES.map((status) => (
          <StatusMark key={status} status={status} showLabel />
        ))}
      </Demo>
      <Demo title="Icon only, in three sizes (the name is read out)">
        {sizes.map((size) => (
          <span key={size} className="flex items-center gap-2">
            {ALL_STATUSES.map((status) => (
              <StatusMark key={status} status={status} size={size} />
            ))}
          </span>
        ))}
      </Demo>
      <Demo title="Hint with a link">
        <span className="flex items-center gap-1 text-sm">
          Status <HelpHint hintKey="status.corroborated" />
        </span>
        <p className="max-w-prose text-xs text-muted-foreground">
          Opens on hover, on keyboard focus and on touch; Esc and a click
          outside close it. For labels of icon buttons use Tooltip instead.
        </p>
      </Demo>
    </Section>
  );
}
