"use client";

import { UserPlusIcon, UsersIcon } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";
import { BirthdaysView } from "./BirthdaysView";
import { FamilyColorsProvider } from "./FamilyColors";
import { Header } from "./Header";
import { PeopleList } from "./PeopleList";
import {
  type FormTarget,
  PersonForm,
  type Relation,
  type RelativeChoice,
} from "./PersonForm";
import { PersonPanel } from "./PersonPanel";
import { TimelineChart } from "./TimelineChart";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useMediaQuery, useT } from "@/lib/i18n";
import { assignFamilyColors } from "@/lib/families";
import { findIssues } from "@/lib/checks";
import { buildRelations, layoutTimeline } from "@/lib/layout";
import type { PersonDraft, PhotosApi } from "@/lib/supabase/data";
import type { FuzzyDate, Person, TreeData } from "@/lib/types";

// The map and its country outlines load only when the Map tab is opened.
const MapView = lazy(() =>
  import("./MapView").then((m) => ({ default: m.MapView })),
);

type ViewId = "timeline" | "people" | "map" | "birthdays";

/**
 * Changes a person with edit rights can make. Saving resolves to the saved
 * person's id, or null when it failed; the others to whether they worked.
 */
export type TreeEditor = {
  savePerson: (id: string | null, draft: PersonDraft) => Promise<string | null>;
  saveRelative: (
    of: Person,
    relation: Relation,
    choice: RelativeChoice,
  ) => Promise<string | null>;
  deletePerson: (id: string) => Promise<boolean>;
  unlinkParent: (childId: string, parentId: string) => Promise<boolean>;
  unlinkPartnership: (partnershipId: string) => Promise<boolean>;
  /** Marks a partnership as over (divorce, separation) or going on again. */
  endPartnership?: (
    partnershipId: string,
    ended: boolean,
    end?: FuzzyDate,
  ) => Promise<boolean>;
  /** Changes the color of a family, by its key from `lib/families.ts`. */
  setFamilyColor?: (family: string, color: number) => Promise<boolean>;
};

/** The workspace, with the tree's family colors on hand for every view. */
export function TreeWorkspace(props: React.ComponentProps<typeof Workspace>) {
  const { people, familyColors } = props.tree;
  const colors = useMemo(
    () => assignFamilyColors(people, familyColors).colors,
    [people, familyColors],
  );
  return (
    <FamilyColorsProvider value={colors}>
      <Workspace {...props} />
    </FamilyColorsProvider>
  );
}

function Workspace({
  tree,
  treeId,
  editor,
  photos,
  title,
  actions,
  emptyActions,
  notice,
}: {
  tree: TreeData;
  /** Keys what the app remembers about this tree, such as the timeline's color mode. */
  treeId: string;
  /** Left out when the tree is read-only. */
  editor?: TreeEditor;
  /** Photos of the people; left out where there is nowhere to keep them. */
  photos?: PhotosApi;
  /** Shown beside the app name, such as the tree menu. */
  title?: React.ReactNode;
  /** Shown in the app bar after the add button, such as the account menu. */
  actions?: React.ReactNode;
  /** Shown beside the add button while the tree has nobody in it. */
  emptyActions?: React.ReactNode;
  /** A strip under the app bar. */
  notice?: React.ReactNode;
}) {
  const t = useT();
  const wide = useMediaQuery("(min-width: 768px)");
  // Phones open on the list; larger screens open on the timeline.
  const [chosenView, setChosenView] = useState<ViewId | null>(null);
  const view = chosenView ?? (wide ? "timeline" : "people");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<FormTarget | null>(null);

  const relations = useMemo(() => buildRelations(tree), [tree]);
  const issues = useMemo(
    () => findIssues(tree, relations, new Date().getFullYear()),
    [tree, relations],
  );
  const layout = useMemo(
    () => layoutTimeline(tree, new Date().getFullYear()),
    [tree],
  );
  const people = useMemo(
    () => new Map(tree.people.map((p) => [p.id, p])),
    [tree],
  );
  const selected = selectedId ? layout.byId.get(selectedId) : undefined;

  // For a new relative: who may not be picked, and who the other parent may be.
  const relativeOf = form?.kind === "relative" ? form.of.id : null;
  const excludedIds = relativeOf
    ? [
        relativeOf,
        ...(relations.parents.get(relativeOf) ?? []),
        ...(relations.children.get(relativeOf) ?? []),
        ...(relations.partners.get(relativeOf) ?? []),
      ]
    : [];
  const partnerIds = relativeOf
    ? (relations.partners.get(relativeOf) ?? [])
    : [];
  // A child is linked to the person's partner too, unless they have parted.
  const currentPartnerIds = tree.partnerships
    .filter((p) => !p.ended && (p.a === relativeOf || p.b === relativeOf))
    .map((p) => (p.a === relativeOf ? p.b : p.a));
  const otherParentId =
    currentPartnerIds.length === 1 ? currentPartnerIds[0] : undefined;

  const addButton = editor && (
    <Button onClick={() => setForm({ kind: "create" })}>
      <UserPlusIcon data-icon="inline-start" />
      {t.addPerson}
    </Button>
  );

  return (
    <Tabs
      value={view}
      onValueChange={(next: ViewId) => setChosenView(next)}
      className="min-h-0 flex-1 gap-0"
    >
      <Header
        title={title}
        actions={
          <>
            {tree.people.length > 0 && editor && (
              <Button
                onClick={() => setForm({ kind: "create" })}
                aria-label={t.addPerson}
              >
                <UserPlusIcon data-icon="inline-start" />
                <span className="hidden lg:inline">{t.addPerson}</span>
              </Button>
            )}
            {actions}
          </>
        }
      />
      {notice && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b bg-muted/50 px-4 py-1.5 text-xs text-muted-foreground">
          {notice}
        </div>
      )}
      <main className="flex min-h-0 flex-1 flex-col md:flex-row">
        {tree.people.length === 0 ? (
          <Empty className="flex-1">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <UsersIcon />
              </EmptyMedia>
              <EmptyTitle>{t.noPeopleTitle}</EmptyTitle>
              <EmptyDescription>
                {editor ? t.noPeopleIntro : t.noPeopleViewer}
              </EmptyDescription>
            </EmptyHeader>
            {addButton && (
              <EmptyContent className="flex-row flex-wrap justify-center">
                {addButton}
                {emptyActions}
              </EmptyContent>
            )}
          </Empty>
        ) : (
          <>
            <TabsContent value="timeline" className="flex min-h-0 min-w-0">
              <TimelineChart
                layout={layout}
                relations={relations}
                partnerships={tree.partnerships}
                tree={tree}
                treeId={treeId}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            </TabsContent>
            <TabsContent value="people" className="flex min-h-0 min-w-0">
              <PeopleList
                people={tree.people}
                issues={issues}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onEdit={
                  editor &&
                  ((id) => {
                    const person = tree.people.find((p) => p.id === id);
                    if (!person) return;
                    setSelectedId(id);
                    setForm({ kind: "edit", person });
                  })
                }
              />
            </TabsContent>
            <TabsContent value="map" className="flex min-h-0 min-w-0">
              <Suspense fallback={null}>
                <MapView
                  people={tree.people}
                  canEdit={Boolean(editor)}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                />
              </Suspense>
            </TabsContent>
            <TabsContent value="birthdays" className="flex min-h-0 min-w-0">
              <BirthdaysView
                people={tree.people}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            </TabsContent>
          </>
        )}
        {selected && (
          <PersonPanel
            row={selected}
            people={people}
            relations={relations}
            partnerships={tree.partnerships}
            parentLinks={tree.parentLinks}
            photos={photos}
            editor={
              editor && {
                onEdit: () =>
                  setForm({ kind: "edit", person: selected.person }),
                onAddRelative: (relation) =>
                  setForm({ kind: "relative", of: selected.person, relation }),
                onFamilyColor: editor.setFamilyColor,
                onEndPartnership: editor.endPartnership,
                onUnlinkParent: editor.unlinkParent,
                onUnlinkPartner: (otherId) => {
                  const id = selected.person.id;
                  for (const p of tree.partnerships) {
                    if (
                      (p.a === id && p.b === otherId) ||
                      (p.b === id && p.a === otherId)
                    ) {
                      void editor.unlinkPartnership(p.id);
                    }
                  }
                },
              }
            }
            onSelect={setSelectedId}
            onClose={() => setSelectedId(null)}
          />
        )}
      </main>
      {editor && (
        <PersonForm
          target={form}
          onOpenChange={(open) => {
            if (!open) setForm(null);
          }}
          people={tree.people}
          partnerIds={partnerIds}
          otherParentId={otherParentId}
          excludedIds={excludedIds}
          onSave={async (id, draft) => {
            const saved = await editor.savePerson(id, draft);
            if (saved) setSelectedId(saved);
            return saved !== null;
          }}
          onSaveRelative={async (of, relation, choice) => {
            const saved = await editor.saveRelative(of, relation, choice);
            if (saved) setSelectedId(saved);
            return saved !== null;
          }}
          onDelete={async (id) => {
            const ok = await editor.deletePerson(id);
            if (ok) setSelectedId(null);
            return ok;
          }}
        />
      )}
    </Tabs>
  );
}
