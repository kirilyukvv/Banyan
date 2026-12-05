import { cn } from "@/lib/utils";

/** A titled part of the reference page, linked from its table of contents. */
export function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6">
      <h2
        id={`${id}-title`}
        className="font-heading text-xl font-semibold tracking-tight"
      >
        {title}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        {description}
      </p>
      <div className="mt-5 flex flex-col gap-6">{children}</div>
    </section>
  );
}

/** A small uppercase label, the same one the person card uses for its groups. */
export function Eyebrow({
  className,
  ...props
}: React.ComponentProps<"h3">) {
  return (
    <h3
      className={cn(
        "text-xs font-medium tracking-wide text-muted-foreground uppercase",
        className,
      )}
      {...props}
    />
  );
}

/** A framed example of one component. */
export function Demo({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground">
      <Eyebrow>{title}</Eyebrow>
      <div className={cn("flex flex-wrap items-center gap-3", className)}>
        {children}
      </div>
    </div>
  );
}
