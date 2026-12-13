# How the tree works

Banyan keeps a family tree as people, the links between them, and the facts
about each of them. This page names the pieces; the pages that follow go into
each. All names in the examples are made up.

## People {#people}

A person has a name (given name, patronymic, surname, maiden name), a gender,
the dates and places of birth and death, a place of residence, notes and
photos, and a mark that says whether they are alive. The timeline draws one bar
per person from birth to death; the colour of the bar follows the surname.

To find someone on the timeline, type any part of their name in the search
field above it: the given name, the patronymic, the surname or the maiden
name, in Cyrillic or Latin letters ("Ivan" finds Иван too). Pick them from the
list and the timeline moves to their bar and selects it. A click on the empty
chart or on another person moves the selection on; the name stays in the field
until you clear it with the cross.

The same search works when you add a relative: in the "Who" field, type any
part of the name to find someone already in the tree, or keep "A new person".

## Parent and child links {#parent-links}

A link joins a child to a parent. A child has at most two biological parents;
adoptive and step links are kept apart from them. The timeline draws a
line from the parents to the child. A link can be marked as a hypothesis (see
[Reliability statuses](statuses.md#hypothesis)): it is then drawn dotted and
left out of the checks of dates and of the number of parents.

## Siblings {#siblings}

A person's card finds their brothers and sisters from the parent links and
puts them in groups:

- **Full siblings**: both parents shared.
- **Half siblings**: one parent shared, and both have a different second
  parent recorded. They are grouped by the shared parent: "father's
  side" or "mother's side", with the parent's name.
- **Step siblings**: no parent shared; they are joined by a step-parent, that
  is, by their parents' marriage or couple.
- **Siblings** with no qualifier: one parent shared, but one of the two has no
  second parent recorded, so whether they are full or half siblings is not
  known.

An adoptive parent counts as a parent; a step link does not. Links and couples
marked as hypotheses are left out.

## Couples {#couples}

A couple joins two people, with an optional start and end. A couple that has
separated is drawn with a dashed double line.

## Facts, versions and the accepted version {#facts}

A **fact** is one statement about a person or a link: a birth date, a place of
death, "A is the father of B". A fact may have several **versions**: the values
that sources give for it. Exactly one version is **accepted**, and the tree
draws that one. The other versions are kept next to it with their sources and
the reasoning behind them.

Every version has a [status](statuses.md) and may have [sources](sources.md).
It also records [who entered it and how](authorship.md).

Facts that carry a status:

| Belongs to | Facts |
| --- | --- |
| A person | Name (given name, patronymic, surname and maiden name each), birth date, birth place, death date, death place, residence |
| A parent and child link | The link itself |
| A couple | The link itself, the start date, the end date |
| Other facts | A free entry about a person: service, work, address, burial. Text, date, place |

Gender, the alive mark, notes and photos have no status.

## Editing a value {#editing}

Typing a new value creates a new accepted version with the status "No source".
The earlier version stays in the list of versions with its sources. To go back,
open the person's card, open the reasoning of the fact and choose "Make
accepted" on the version you want.

## Trees that existed before {#existing-trees}

Nothing in a tree entered before statuses existed changes. All of it has the
status "No source" and looks as it did.

## The sample tree {#sample}

Without signing in you can open a sample family. It has statuses, sources, one
conflict and one hypothesis link, so that the "Reliability" mode can be seen
without an account.
