# Export and research

Export turns the tree into a JSON file with the real ids of people. A research
that starts from this file can return its results into the same records.

## What the export holds {#contents}

| Part | Why |
| --- | --- |
| `meta`: format, version, id and name of the tree, date of the export | A research package refers to its base; Banyan can see that a package was made for this tree |
| People with their ids and `updatedAt` | A package finds the person; a change after the export is visible |
| Couples with their ids | A couple is matched by id, not by its members |
| Place of death | The field is in the interface |
| Statuses, versions, sources and other facts | The next research does not re-check what is confirmed |
| Where each version came from | It shows which research a record came from |
| Author and method of each version | The next research sees whose fact it is; names only, never email addresses |

The file imports back by the general rules: into the same tree people are
matched by id, into another tree by similarity. Statuses, versions and sources
are read with the values. Keys that Banyan does not know are skipped.

## How results come back {#round-trip}

1. Export the tree and give the file to the research.
2. The research works against it and produces a **research package**: a JSON file
   with `"format": "banyan-research"`. People of the tree carry their `banyanId`,
   so results land on the same records.
3. Import the package ([Import](import.md)). You see each change and decide each
   conflict.
4. A later package of the same research updates the records it entered before,
   and does not make copies.

Banyan does not read a research's registers directly. A converter on the
research side builds the package from them:

| Register | Part of the package |
| --- | --- |
| Person register | `people[]`; the tree's id becomes `banyanId`; unconfirmed candidates get the kind `candidate` |
| Claims register | `facts[]` |
| Relationship register | `links[]` |
| Artifact register | `sources[]`; the independence group becomes the chain |
| Search log | Not passed on |

A person of the kind `candidate` is not added to the tree by default and stays
in the import report. You can add one by choice, as a new person with a
hypothesis link.

The package format is in the developer pages: [research package](/docs/dev/research-package/).
