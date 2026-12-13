import Link from "next/link";
import type { Block, Inline } from "@/lib/markdown";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

const linkClass = "text-primary underline underline-offset-4";

function InlineView({ items }: { items: Inline[] }) {
  return (
    <>
      {items.map((x, i) => {
        switch (x.t) {
          case "text":
            return x.v;
          case "code":
            return (
              <code
                key={i}
                className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[0.85em] break-words"
              >
                {x.v}
              </code>
            );
          case "strong":
            return (
              <strong key={i} className="font-semibold text-foreground">
                <InlineView items={x.c} />
              </strong>
            );
          case "em":
            return (
              <em key={i}>
                <InlineView items={x.c} />
              </em>
            );
          case "link":
            // Pages of the site go through the router (it adds the base
            // path); anchors and other sites are plain links.
            return x.href.startsWith("/") ? (
              <Link key={i} href={x.href} className={linkClass}>
                <InlineView items={x.c} />
              </Link>
            ) : x.href.startsWith("#") ? (
              <a key={i} href={x.href} className={linkClass}>
                <InlineView items={x.c} />
              </a>
            ) : (
              <a
                key={i}
                href={x.href}
                className={linkClass}
                target="_blank"
                rel="noreferrer"
              >
                <InlineView items={x.c} />
              </a>
            );
        }
      })}
    </>
  );
}

const headingClass: Record<number, string> = {
  1: "font-heading text-2xl font-semibold tracking-tight",
  2: "mt-8 border-b pb-2 font-heading text-lg font-semibold leading-snug",
  3: "mt-6 font-heading text-base font-semibold leading-snug",
  4: "mt-4 text-sm font-semibold",
  5: "mt-4 text-sm font-semibold",
  6: "mt-4 text-sm font-semibold",
};

/** Draws parsed Markdown (src/lib/markdown.ts) with the design system's tokens. */
export function Markdown({ blocks }: { blocks: Block[] }) {
  return (
    <div className="flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "heading": {
            const Tag = `h${b.level}` as "h1";
            return (
              <Tag
                key={i}
                id={b.id}
                className={cn("scroll-mt-20 text-foreground", headingClass[b.level])}
              >
                <InlineView items={b.c} />
              </Tag>
            );
          }
          case "p":
            return (
              <p key={i}>
                <InlineView items={b.c} />
              </p>
            );
          case "ul":
          case "ol": {
            const Tag = b.t;
            return (
              <Tag
                key={i}
                className={cn(
                  "flex flex-col gap-1.5 pl-5",
                  b.t === "ul" ? "list-disc" : "list-decimal",
                )}
              >
                {b.items.map((item, j) => (
                  <li key={j}>
                    <InlineView items={item} />
                  </li>
                ))}
              </Tag>
            );
          }
          case "code":
            return (
              <pre
                key={i}
                tabIndex={0}
                className="overflow-x-auto rounded-lg border bg-muted p-3 font-mono text-xs leading-relaxed text-foreground"
              >
                <code>{b.v}</code>
              </pre>
            );
          case "table":
            return (
              <div key={i} className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {b.head.map((cell, j) => (
                        <TableHead key={j} className="h-auto py-2 whitespace-normal">
                          <InlineView items={cell} />
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {b.rows.map((row, j) => (
                      <TableRow key={j}>
                        {row.map((cell, k) => (
                          <TableCell key={k} className="align-top whitespace-normal">
                            <InlineView items={cell} />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            );
          case "quote":
            return (
              <blockquote key={i} className="border-l-2 pl-4">
                <InlineView items={b.c} />
              </blockquote>
            );
          case "hr":
            return <hr key={i} className="my-2 border-border" />;
        }
      })}
    </div>
  );
}
