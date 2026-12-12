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

Review agents read four versions against the code; their findings are folded in below, and the
fourth review approved it.

## What changes for Owner

- 🟥 A work item has a **title** (a short name, "CI runner speed switch") and a **key**
  (`KEE-2132`, `#12`, `owner/repo#12`), next to the description it has today. The key is how
  Owner and Agent refer to it fast; the title says what it is.
- 🟥 Agent starts with a title, and with the key when the ticket exists. When it doesn't yet,
  Agent creates the ticket in the work item (as Keeper's step 1.1 does) and then sets the key with
  the new `work_edit`, a patch: `work_edit({token, patch: {key: "KEE-2132"}})`. A work item can't
  be delivered without a key; with no ticket, Agent asks Owner for one.
- 🟥 Where an item is named next to its id, the brackets read the key and title:
  `wi_1454a89a (KEE-2132 CI runner speed switch)`, or `wi_1454a89a (CI runner speed switch)`
  before it has a key. Where only the name is shown (the viewer's lists and headings), the key is
  shown, or the id when there is none, with the title beside it.
- 🟥 A project can set its own key pattern in its workflow, for example `^KEE-\d+$`.
- 🟥 Keeper's open items keep working: an old issue that is exactly a key becomes the key, one
  that starts with `#n` and then text (`#1 CSV export`) becomes key and title, and any other
  becomes the title, with no key yet. "UTF-8 handling" stays a title.

## Decisions

- 🟥 **Key formats.** Built in, matched whole after trimming:
  - tracker key `^[A-Z][A-Z0-9_]*-[1-9]\d*$` (Linear, Jira), stored uppercased, so `kee-12` is
    `KEE-12`;
  - GitHub `^#[1-9]\d*$`;
  - `^[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9._-]{1,100}#[1-9]\d*$`.

  `#12` and `owner/repo#12` are different keys. A URL is refused like any non-key. Owner's word:
  no special case for projects without a tracker: a key is needed, and Agent asks Owner for one.
- 🟥 **A project's own pattern.** The workflow gets an optional `key_pattern`, a regular
  expression, set like any workflow change: a new workflow op `set_key_pattern {pattern}` (an
  empty pattern removes the field, as `if: ""` does on `change_stage`), staged with Owner's words and
  applied as a version. Owner's word: it is a **patch** level change and opens no workflow
  experiment. When it is set, new keys must match it instead of the built-in formats, whole
  (`new RegExp('^(?:' + pattern + ')$')`, no flags) after trimming, with no change of case; keys already on items are never
  re-checked. The pattern that counts is always the project's latest workflow's, also for an open
  item on an older version. The workflow document refuses a pattern that doesn't compile, so
  every path that parses a workflow does. `workflow_get`, the workflow page (now and staged) and
  the staged change's comparison and rebase check show it, and the viewer's workflow page and
  changes page show it as an edit ("key pattern set to ..." / "removed"). The texts that say a
  change opens no experiment because it "only ends experiments or changes what is measured" also
  name setting the key pattern.
- 🟥 **The refusal of a non-key** shows the formats (or the project's pattern), says the title goes
  in `title`, and says: when no ticket exists yet, start without a key, create the ticket, and
  set its key with `work_edit`; or ask Owner for its key. Never invent a key. The refusal texts
  live in `core/issueKey.ts`, pinned by tests.
- 🟧 **`work_start({title, key?, description, stages, inputs})`.** `title` is required: trimmed,
  one line, at most 80 characters. It may not be exactly a key, nor start with the key given
  (or, in `work_edit`, the item's key): its first word, cut at whitespace or `:`, is `sameKey` to
  it. When a `work_edit` patch sets the key, the item's resulting title is checked against it as
  well, so a name never reads `KEE-2132 KEE-2132 ...`. A title may not contain `work_item_id:`.
  It refuses nothing else, so "UTF-8 handling" is a title. These checks apply only to titles given in a
  call, never to old titles folded from events. `issue` is gone from `work_start` and `work_resume`; a
  call that still passes it is refused before the strict parse, naming `title` and `key`, or `key`
  and `work_item_id`.
- 🟥 **Starting is a publish moment** (Owner's word), as `work_edit` is: the new item and its key
  reach the other machines at once. The server publishes once after the whole start (the started,
  input and move events), not on the first event.
- 🟥 **`work_edit({token, patch: {key?, title?, description?}, why?})`**, a patch: only the fields
  given change, each with the checks of `work_start`; an empty patch is refused, and a key can be
  replaced but not cleared. It works while the item is open (active, or delivered without Agent's
  post mortem). Each edit is one `work_item_edited` event with the old and new values, and a
  publish moment, so a key set on one machine reaches the others. Inputs stay with `work_input`.
- 🟥 **"Open" is what `work_resume` already means by it:** active, or delivered without Agent's
  post mortem. That keeps a key pointing at one resumable item. (Owner: whether a ticket may
  start again while its delivered item waits for the post mortem is not this issue.)
- 🟧 **A key is unique among open items, as far as this server knows.** `work_start` and
  `work_edit` refuse a key another open item holds (compared by one function, `sameKey`: trimmed,
  without case), naming each open item that holds it and saying
  to resume it instead. The hook binds a session to the item a `work_start`/`work_resume` result
  names by matching `work_item_id:` in its text, and a refused call can't be told apart by its
  shape in every case, so both hold: the hook skips a result it can see is an error
  (`toolResponseIsError`), and no refusal text of these tools contains `work_item_id:` (it says
  "the work item wi_..."), nor the titles it lists in a form that could; a test checks every
  refusal text against the hook's pattern. The sandbox records a
  refused call's hook payload to see how it arrives.
  Two machines can still start the same key before they see each other's events, and old data may
  already hold duplicates, so nothing assumes uniqueness.
- 🟧 **`work_resume({key} or {work_item_id}, stages)`**, exactly one of the two, checked by the
  server (the tool schema lists both as optional, with no `oneOf`, which tool schemas can't
  have). A key is compared with `sameKey` and never checked against the formats, so the old
  `#118` item resumes by key after a project sets `^KEE-\d+$`; by id works for
  any open item, with or without a key, and a closed item's id is refused as today. A key that matches several open items is refused, listing each one's id, title and step,
  to resume by id. A key or id that matches nothing is refused with the list of open items (id,
  key or "no key", title, where each stands). The start result and the "go on later" line
  (render.ts:89, in every result that renders the next move, so the item's key and id are a
  required argument; and the same words in questions.ts `nextLine` and work.ts's refusal of a
  step outside the session's stages) say plainly how to resume: by key X, or by the work item id
  wi_..., never "the issue".
- 🟧 **`work_deliver` refuses an item without a key**, telling Agent to set the ticket's key with
  `work_edit` first. When every gate has passed and the item has no key, the "deliver with
  `work_deliver`" line says to set the key first (render.ts, including the start of a workflow
  with no work stages yet, and questions.ts).
- 🟥 **A key Owner supplies in chat counts as Owner friction**, as any other step-in does today
  (Owner's word): the measure shows how often an item starts without a ticket.
- 🟥 **Old events stay as they are, and new ones stay readable by an older server.** New
  `work_item_started` events carry `title` and `key`, and `issue` too (the name at start), so a
  0.14 server that imports them still works. An event is new when it has `title` (checked as
  `title !== undefined`), and then its `title`/`key` count; an old event's `issue` is split as
  above: exactly a built-in key (tracker keys only in capitals), or a `#n` prefix followed by
  whitespace or `:`, with `[\s:-]+` stripped from the title. Never by the project's pattern, so
  state and measures always agree. An old item whose issue was a bare key has an empty title; it shows the
  key alone. A server behind the project's pin writes nothing until Owner runs the upgrade, as
  today.
- 🟥 **One name, in one function.** `nameOf(item)` gives key and title, or the title alone; the
  state's `issue` field holds it, so the places that print `${id} (${issue})` keep their shape.
  Measures fold `work_item_edited` with the same function. The viewer API gets `key` and `title`
  as well; the viewer's find box matches a key (all three forms) and the `wi_` id. The trace
  label of a start or resume call uses `key`, then `title`, then `work_item_id`, then the old
  `issue`; of a `work_edit` call, `patch.key`, then `patch.title`.

## Build order

Tests first in each phase.

1. 🟥 Core: `core/issueKey.ts` (formats, the project pattern, trimming and case, the title check,
   splitting an old issue, `nameOf`, the refusal texts). State folding of old and new
   `work_item_started` and of `work_item_edited`; measures likewise.
1b. 🟥 The workflow's `key_pattern`: the field and its compile check in `WorkflowDocument`, the
   `set_key_pattern` op at patch level without an experiment (both lists in retro.ts), its line
   in the op reference, the "nothing to measure" texts, the staged change's parts (comparison and
   rebase), the version edits (`workflowEdits`) and the staged-change fallback text,
   `workflow_get`'s overview and the workflow page.
2. 🟥 Tools: `work_start` (title, key, the leftover `issue` refusal, uniqueness), `work_edit` and
   its publish moment, `work_resume` by key or id with its refusals, `work_deliver`'s refusal, the
   hook skipping refused calls, the trace label, the resume line. Tool descriptions say what a
   key is. Starting is a publish moment. A test that no refusal text matches the hook's
   `work_item_id` pattern. Title and split tests include "UTF-8 handling". A committed fixture shaped like Keeper's history: open items with `KEE-n`, `#118`,
   `new: ...` and `#1 CSV export`, one delivered awaiting the post mortem, and two open items
   with the same old issue. Update the tool lists in `test/api/api.test.ts`,
   `test/mcp/shim.test.ts` and `test/mcp/marketplace-install.test.ts`, and the field lists of
   `test/unit/markdown-descriptions.test.ts` (`title`, `key`, `work_item_id` and `patch.key`,
   `patch.title` literal; `patch.description`, `why` markdown; `work_edit` among prose tools).
2b. 🟥 Server tests: the about 40 calls that pass `issue` start through one helper with a title and
   a key unique per project; tests that resume use the key or id; the tests that pin the old
   "No open work item has issue" text pin the new refusals.
3. 🟥 Viewer: key and title on the item page and list, the filter and the find box, measure trends,
   complaints; the key pattern on the workflow page and changes page; the API types; fixtures and specs (`test/viewer/global-setup.ts`, `viewer.spec.ts`,
   `screens.spec.ts`) start items with a title and a key.
4. 🟥 Skill and README: `skills/work/SKILL.md` section 1 (title, key, no ticket yet,
   `work_edit`), the resume line, "separate issue"; the README's work loop and its tools table.
5. 🟥 Version 0.15.0, typecheck, full suite, viewer tests, `npm run bundle`.
6. 🟥 Sandbox with `--reviewer claude` and a test guide: "work on the CI runner speed switch" with
   no ticket starts with that title and no key, can't deliver, and Agent asks Owner for a key;
   Owner gives `KEE-2132` and Agent sets it with `work_edit`; starting with `KEE-2132` works; a
   second start with `KEE-2132` while the first is open is refused. Record the hook payload of a
   refused `work_start` as a fixture.

## Done when

- 🟥 No new work item can be named by a title in the key's place, and no item is delivered
  without a key.
- 🟥 The Keeper-shaped fixture's items resume by key or id, its duplicate is refused with the
  list, and its keyless item delivers only after `work_edit`. The copy of Keeper's repository is
  an extra manual check, outside the suite.
- 🟥 The suite, viewer tests, typecheck and bundle pass, and the sandbox shows the guide's steps.
