# Import

Banyan imports one file at a time: a research package, GEDCOM, CSV or JSON. A
file of any format goes through the same five steps, and **nothing is written to
the tree until the last one**. The file is read in your browser; its contents
are not sent anywhere before you press "Apply". Only editors and the owner can
import.

The formats themselves are described for developers in the
[file formats](/docs/dev/file-formats/).

## The five steps {#steps}

1. **Check.** The file is read. A file that cannot be read, has the wrong format
   or version, has no people or has more than 5,000 people is refused, with the
   reason. Records that point nowhere and dates that cannot be read are counted.
2. **Match people.** Each person in the file is matched with a person in the tree.
3. **Preview.** A full-screen list shows every change, person by person: what is
   in the tree, what is in the file, the status and sources on each side.
4. **Decide.** You resolve each conflict. "Apply" is disabled while one is open.
5. **Apply.** The changes are written in one database transaction: all of them
   or none. The import is recorded in the history, and a report opens.

You can close the import at any step: the tree does not change.

## What each format carries {#formats}

| Format | How people are matched | What the file carries |
| --- | --- | --- |
| Research package | By the tree's own id; new people of the package are checked for similarity | Values, statuses, sources, hypotheses |
| JSON exported from Banyan | By id when the person is in the open tree; others by similarity | Values, and statuses and sources when the export has them |
| GEDCOM, CSV, JSON without ids | By similarity only | Values, with the status "No source" |

## Matching people {#matching}

If the file carries the id of a person of this tree, the person is matched
without questions. If that id is not in the tree (the person was deleted, or the
file was made for another tree), or the file has no ids, Banyan looks for
similar people and asks.

Similarity uses the full name (ignoring case and the letter "ё"), a birth year
within two years, and a shared parent or partner. For each similar person you
choose "This is them", "New person" or "Skip".

Banyan proposes a choice for each person. It proposes "This is them" when there
is one similar person and, besides the name, the birth year or an
already-matched relative agrees. It proposes "New person" when nothing similar
exists. Otherwise there is no proposal and you choose. The proposals are listed
before the preview and confirmed with one action; any row can be changed. No
one is merged or added without that confirmation.

A confirmed match sharpens the others: parents, children and partners of a
person are looked for among their relatives in the tree. In an empty tree
there is nobody to match, and the preview shows only additions. Choosing "New
person" for every row adds the file next to what is already there.

A person named only by a similar name is never merged automatically.

## Kinds of change {#kinds}

Every change gets one of ten kinds. "Package" below means the file, of any
format. Only changes that do not replace an existing value with an incompatible
one are applied without a question.

### Match {#kind-match}

The value in the file equals the value in the tree. Nothing changes; if the file
brings a status or sources, they are added to the accepted version.

### New person {#kind-new-person}

No one in the tree matches, or you chose "New person". The person is added whole,
including the alive mark.

### New link {#kind-new-link}

A parent or partner link the tree does not have yet. It is added; a hypothesis
link is added with its mark, and only if you tick it.

### New fact {#kind-new-fact}

The field is empty in the tree. It is filled in. A hypothesis is stored as a
version and the field stays empty.

### Refinement {#kind-refinement}

The file gives a more exact value that agrees with the tree. It becomes
accepted and the earlier value is kept as a version.

### Value conflict {#kind-value-conflict}

The file and the tree disagree. There is no default: you decide, see
[Conflicts](#conflicts).

### Link conflict {#kind-link-conflict}

The file links people differently from the tree: a child already has two
biological parents, a link would make a person their own ancestor, or a couple
already exists with other dates. You decide which link stays accepted.

### Living person {#kind-living-person}

The file changes a fact of a person marked alive, or the mark itself. Such a
change is confirmed separately, in any format, because the data of a living
person is visible to all members of the tree. The mark itself is never changed
without a decision.

### Missing from the file {#kind-deleted-person}

A person the earlier import added is not in the new file, or the id in the file
is not found in the tree. By default the person is kept (or skipped); you can
add them as new or remove them.

### Status only {#kind-status-only}

A record entered by an earlier import of the same research changed only its
status or sources, not the value. The status is updated. This kind exists for
research packages only.

## Compatible values {#compatible}

| Fact | Refinement | Conflict |
| --- | --- | --- |
| Date | Year and month, or a full date in the same year; "about 1895" and an exact date within two years | Different exact years, months or days |
| Place | The tree's name is wholly part of the file's name | Any other difference |
| Name | An empty part of the name is filled in; a difference only in "ё", case and spaces counts as a match | A different non-empty part |

## Conflicts {#conflicts}

Each conflict shows the status and sources of both sides. When a document and a
family testimony disagree, the document's version is marked; the choice is
still yours.

| Choice | What is kept |
| --- | --- |
| Keep mine | The tree's value stays accepted. The file's value is stored as a version, with its sources if the file has them |
| Accept from file | The file's value becomes accepted. The tree's value is stored as a version |
| Skip | Nothing is written. The decision is remembered |

For refinements and conflicts there is "Apply to all of this kind"; it shows
how many facts it touches and asks for confirmation.

Rules that always hold:

- An import never deletes people, links or versions.
- A value of the tree is not replaced by one with a weaker status without a
  separate warning.
- A hypothesis about a field never becomes the accepted version in an import.
- A value you edited by hand after an import is not lost: a repeated import shows
  it as a conflict.
- A conflict is marked "the tree changed after the export" when the tree's value
  differs from the value the research started from.

## Remembered decisions {#remembered}

A decision is remembered by the triple research, record, value for a research
package, and by tree person, field, value for the other formats. The same
question is not asked again until the value in the file changes.

## Importing again {#repeat}

Importing the same file twice gives a preview with no changes. A new package of
the same research updates the records it entered earlier:

| In the new file | What happens |
| --- | --- |
| The record did not change | Skipped |
| Status or sources changed | "Status only": updated |
| The value changed | The usual rules: refinement or conflict |
| The record is gone | A question: keep (default) or remove the version |
| A person created by the last import | Found by its origin, not created again |

## Report and undo {#undo}

After applying, a report lists what was added, updated and skipped, and why.
You can download it. An import can be undone as a whole from the import
history: rows changed since are not touched, and their list is shown.
