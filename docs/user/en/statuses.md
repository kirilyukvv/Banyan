# Reliability statuses

Every version of a fact has one of seven statuses. Five of them form a scale
of confirmation, from the strongest to the weakest. The other two are marks
that something needs a look: they are not on the scale.

The names and short descriptions below are the same as in the hints in the
interface.

| Status | Code | When it is set |
| --- | --- | --- |
| Confirmed | `corroborated` | Two or more independent chains of sources say the same thing. |
| One document | `single-source` | One chain of sources: a document, a database record, a publication. |
| Family testimony | `family-testimony` | Only the family's word: a relative's story, a questionnaire the family filled in. |
| No source | `unassessed` | Entered by hand or imported from GEDCOM, CSV or JSON, with no source. The default status. |
| Hypothesis | `hypothesis` | A guess that the sources do not support yet. |
| Unresolved | `unresolved` | There are several versions and none can be chosen with good reason. |
| Conflict | `contradicted` | A source contradicts this version. |

The scale, strongest first: Confirmed, One document, Family testimony, No
source, Hypothesis. "Unresolved" and "Conflict" are marks of attention.

Each status has its own mark, name and text for screen readers. The shape of
the mark tells the status; colour is never the only sign.

## Confirmed {#corroborated}

Two or more sources from **different chains** agree. Copies, indexes and
retellings of one record are one chain, so they do not confirm each other. If
fewer than two chains support the version, the People tab shows a check
([Confirmed with one chain](data-checks.md#one-chain)).

## One document {#single-source}

One chain of sources supports the version: an archive document, a record in a
database, a publication. The status is correct however many copies of that one
record you have added.

## Family testimony {#family-testimony}

The only sources are the family's own words: a relative's story, a
questionnaire. Such a source has the kind "family testimony" and records who
told it and when (see [Sources](sources.md#informant)).

## No source {#unassessed}

The default. A value entered by hand, or imported from a GEDCOM, CSV or JSON
file, has no source yet. Everything already in a tree before this feature has
this status.

## Hypothesis {#hypothesis}

A guess the sources do not support yet. A hypothesis about the value of a field
never becomes the accepted version on its own, only when a person decides so.
A hypothesis link between a parent and a child is stored and drawn as a dotted
link; it is left out of the estimate of years from relatives and of the checks
of dates and of the number of parents.

## Unresolved {#unresolved}

There are several versions and none can be chosen with good reason. The tree
still draws one accepted version; the mark tells you it is a choice made
without grounds.

## Conflict {#contradicted}

A source contradicts the accepted version. Look at the sources marked
"contradicts" in the reasoning of the fact, and either accept another version or
find a source that settles it.

## A person's overall mark {#summary-mark}

In "Reliability" mode a person has one mark in front of the name on the bar. It
shows the **strongest** status among the accepted versions of the person's
facts: how well the best-supported part of the record is confirmed. A fact
that is filled in but has no version counts as "No source".

Next to it a second mark appears when the person has a Conflict, an Unresolved
fact or an accepted Hypothesis, so that doubtful facts are always visible.

Links are not part of the overall mark. A person can be confirmed by documents
while their kinship with a family is still a hypothesis: the bar shows the first
and the line of the link shows the second.

## Confidence {#confidence}

Besides a status a version can carry a confidence: low, medium or high. It is
optional, shown in the person's card, and not drawn on the timeline.

## Where statuses are shown {#where}

| What | Normal mode | "Reliability" mode |
| --- | --- | --- |
| The person's overall mark | Not shown | A mark before the name; the bar is filled by status instead of family colour |
| A Conflict, Unresolved or Hypothesis on the person | A mark before the name | The same |
| A parent link that is a hypothesis | A dotted line and a question mark by the child's bar | The same |
| A parent link in Conflict or Unresolved | A status mark by the child's bar; a red line for a Conflict | The same |
| A confirmed link | As before | A status mark by the child's bar |
| A legend | None | The seven statuses with the number of people; click one to keep only those people bright |

The mode is switched with "Colour: families / reliability" above the scale, and
the choice is remembered for the tree. Hovering over a mark on the timeline
shows only the name of the status; the hint with a link to this page is in the
person's card and in the legend.

## Rules a status must follow {#rules}

- "Confirmed" needs at least two sources from different chains.
- Anything above "No source" needs at least one source.
- "Family testimony" needs a source of the kind "family testimony".
- The People tab reports a version that breaks a rule; see
  [Data checks](data-checks.md).
