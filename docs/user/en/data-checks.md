# Data checks

The People tab marks each person with what the check found. Checks never change
the data; they point at it. There are three levels:

| Level | Meaning |
| --- | --- |
| Mistake | Something that cannot be right, or a status that breaks a rule |
| Missing | Something not filled in |
| Suggestion | An idea to improve the record |

Use the filter at the top of the tab to show one level, or "Needs attention" to
show people with a Conflict, an Unresolved fact or an accepted Hypothesis.

## What is checked {#what-is-checked}

A check runs over the accepted versions only. A hypothesis link is not counted
as a parent in the checks of dates and of the number of parents. Each check is
below, under the name that its hint links to.

### Mistakes

#### Death before birth {#death-before-birth}

The death year is before the birth year. Fix the date that is wrong.

#### Born before a parent {#born-before-parent}

The birth year is the same as, or earlier than, a parent's. Check both dates and
the link.

#### Parent too young {#parent-too-young}

A parent was under 12 at the birth. Check the dates, or whether the link is the
right one.

#### Born after a parent's death {#born-after-parent-death}

The birth is later than the death of the parent. A father may die up to a year
before the birth; a mother may not die before it.

#### Unlikely age {#too-old}

The age at death, or the age now for a person marked alive, is over 110. Check
the dates, or mark the person as no longer alive.

#### More than two parents {#too-many-parents}

A child has more than two biological parents. Change a link to adoptive or
step, or remove it.

#### A source contradicts {#contradicted-fact}

The accepted version has the status Conflict. Open the reasoning of the fact:
accept another version, or find a source that settles it.

#### Confirmed with one chain {#one-chain}

A version is marked Confirmed but its sources go back to one chain. Add a source
from another chain, or lower the status to One document.

### Missing

#### No given name {#no-name}

The given name is empty.

#### No surname {#no-surname}

The surname is empty.

#### No gender {#no-gender}

The gender is not set.

#### No birth date {#no-birth}

The birth date is empty.

#### No death date {#no-death}

The person is not marked alive and has no death date.

#### Not connected to anyone {#no-relatives}

The person has no parent, child or partner, while the tree has other people.

#### A status without a source {#no-source}

A version has a status above "No source" (or "Family testimony" without a
family-testimony source) and no source to support it. Add the source, or set the
status to "No source".

### Suggestions

#### Add the patronymic {#add-patronymic}

The father is known and the person has no patronymic. The suggestion shows the
patronymic that follows from the father's name.

#### Check the patronymic {#check-patronymic}

The patronymic differs from the one that follows from the father's name.

#### Only one parent {#one-parent}

One parent is recorded.

#### Possible duplicate {#possible-duplicate}

Another person has the same name and birth year. Banyan does not merge people;
if they are one, delete one of them.

#### Several versions, none chosen {#unresolved-fact}

A fact has the status Unresolved. Choose a version with a reason, or keep it as
a mark.

#### The accepted version is a hypothesis {#hypothesis-fact}

A hypothesis is the version the tree draws. Find a source, or keep it knowingly.
