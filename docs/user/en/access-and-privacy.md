# Access and privacy

A tree is private. Only the people you invite can open it.

## Roles {#roles}

| Role | Sees the tree, statuses and sources | Changes the tree | Imports and undoes imports | Invites and removes people |
| --- | --- | --- | --- | --- |
| Viewer | Yes | No | No | No |
| Editor | Yes | Yes | Yes | No |
| Owner | Yes | Yes | Yes | Yes |

## Invitations {#invitations}

The owner creates an invitation link in the share dialog and chooses the role
it gives. Anyone who opens the link while signed in joins the tree with that
role. The owner can change a role or remove a member at any time.

## What members see {#visibility}

- All members see the people, statuses, versions and sources of the tree.
- All members see the **names** of authors and of other members, as each one has
  set them in this tree ([Who entered it and how](authorship.md#member-name)).
- **Email addresses** are visible to the owner only. Viewers and editors never
  see one, and an export contains none.
- Data of people marked alive is visible to every member, so a living person in
  an import needs a separate confirmation.

## Where the data is {#where}

Banyan has no server of its own: the browser works with a Supabase database
directly, and the access rules of the database are what keeps a tree private.
A file you import is read in the browser and sent only when you press "Apply".

The full statement of what is stored and where, and how to have it removed, is
on the [privacy page](/privacy/).
