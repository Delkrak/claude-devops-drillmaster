# Round 17: a work item has a title and a key; the key is how it is found (issue #39)

Legend: 🟥 not built, already in a version of the plan Owner has seen; 🟧 not built, new or
changed since the version Owner last saw; 🟩 built.

## Context

Owner: "issue, agent used long name, like "new: CI runner speed switch" - we need to only use a
key like "KEE-2132" there must be a standard for this, lets fix it :)"

`work_start` and `work_resume` take one free-text `issue`, described only as `e.g. "#12"`. It
names the work item everywhere: the commit subjects in the Drillmaster repository
(`wi_1454a89a (new: current headlines stay at the top while scrolling) at work step 2.1`), the
result headings, the viewer, the questions to Owner, the prompts of the gates, post mortems and
retrospectives, and `work_resume`'s lookup. Folders and branches use the work item id.

A copy of Keeper's Drillmaster repository holds six items named `new: ...` next to `KEE-n` and
one `#118`. They come from Keeper's own workflow: its step 1.1 "capture the issue" creates the
Linear ticket inside the work item, after `work_start`, so no key exists when the item starts.

Today `issue` is not unique: `work_start` accepts an issue an open item already holds, and
`work_resume` takes the newest open item with exactly that text.

## What changes for Owner

- 🟧 A work item has a **title** (a short name, "CI runner speed switch") and a **key**
  (`KEE-2132`, `#12`, `owner/repo#12`), next to the description it has today. The key is how
  Owner and Agent refer to it fast; the title says what it is.
- 🟧 Agent starts with a title, and with the key when the ticket exists. When it doesn't yet,
  Agent creates the ticket in the work item (as Keeper's step 1.1 does) and then sets the key with
  the new `work_edit`. A work item can't be delivered without a key.
- 🟧 Everywhere an item is named, it reads `KEE-2132 CI runner speed switch`; before it has a key,
  `wi_1454a89a CI runner speed switch`.
- 🟧 Keeper's open items keep working: an old `KEE-n` or `#n` issue becomes the key, any other
  old issue becomes the title, with no key yet.

## Decisions

- 🟧 **Key formats are built in, none configured:** a tracker key `[A-Z][A-Z0-9]*-\d+` (Linear,
  Jira), GitHub `#\d+` and `owner/repo#\d+`. Anything else is refused, with a message that shows
  the formats, says the title goes in `title`, and says: when no ticket exists yet, start without
  a key, create the ticket, and set its key with `work_edit`; or ask Owner for its key. Never
  invent a key.
- 🟧 **`work_start({title, key?, description, stages, inputs})`.** `title` is required, one line,
  at most 80 characters. `issue` is gone; a call that still passes it is refused, naming `title`
  and `key`.
- 🟧 **A new tool, `work_edit({token, key?, title?, description?, why?})`**, changes what the work
  item is called and about, while it is open (active, or delivered without Agent's post mortem).
  Each change is recorded as a `work_item_edited` event with the old and new values. Inputs stay
  with `work_input`, whose rules differ.
- 🟧 **A key is unique among open items.** `work_start` and `work_edit` refuse a key that another
  open item holds, naming it and telling Agent to `work_resume` it instead. A delivered ticket can
  be started again as a new item. (Owner asked how `issue` works today: see Context.)
- 🟧 **`work_resume({key} or {work_item_id}, stages)`.** Exactly one of the two. The item id is for
  an item without a key yet; the results, `work_status` and the viewer show it.
- 🟧 **`work_deliver` refuses an item without a key**, telling Agent to set the ticket's key with
  `work_edit` first.
- 🟧 **Old events stay as they are.** The state folds an old `issue`: a key becomes `key`,
  anything else becomes `title`. New `work_item_started` events carry `title` and `key`, never
  `issue`.
- 🟧 **One name for display.** The state's `issue` field stays, as the item's name: key and title,
  or the work item id and title before a key. The 30-odd places that print it keep working; the
  viewer gets `key` and `title` apart, showing the key as the heading and the title beside it.

## Build order

Tests first in each phase.

1. 🟧 Core: the key check and the name (`core/issueKey.ts`): formats, refusals, the display name.
   State folding of old and new `work_item_started` and of `work_item_edited`; measures read the
   new fields.
2. 🟧 Tools: `work_start` (title, key, uniqueness, the refusal texts), `work_edit`, `work_resume`
   by key or item id, `work_deliver`'s refusal. Tool descriptions say what a key is.
3. 🟧 Viewer: key and title on the item page and list; the filter matches both.
4. 🟧 Skill and README: `skills/work/SKILL.md` section 1 (title, key, no ticket yet,
   `work_edit`), the resume line, and the README's work loop.
5. 🟧 Version 0.15.0, typecheck, full suite, viewer tests, `npm run bundle`.
6. 🟧 Sandbox with `--reviewer claude` and a test guide: "work on the CI runner speed switch" with
   no ticket starts with that title and no key, and can't deliver until a key is set; starting
   with `KEE-2132` works; a second start with `KEE-2132` while the first is open is refused.

## Done when

- 🟧 No new work item can be named by a title in the key's place, and no item is delivered
  without a key.
- 🟧 Keeper's open items resume by their key or their item id, on a copy of its repository.
- 🟧 The suite, viewer tests, typecheck and bundle pass, and the sandbox shows the guide's steps.
