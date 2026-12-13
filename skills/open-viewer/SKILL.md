---
name: open-viewer
description: Opens this project's read-only Drillmaster viewer inside Claude, in the desktop app's browser pane, when the agent has it, and otherwise in Owner's browser; gives its address as a link, starting the project's server when it isn't running. Use when Owner asks to open the viewer, or for its address or URL.
---

# Opening the viewer

## Where it opens

Only tools named `mcp__Claude_Browser__*` count: the browser pane of the Claude desktop app, which
Owner sees beside the chat. Nothing else counts as inside Claude: not `mcp__remote-devices__Claude_Browser__*`
(a pane on another computer than this session), not Claude in Chrome (`mcp__claude-in-chrome__*`,
Owner's own Chrome), not any other browser tool. Without the pane, open the viewer as in
"Without the pane".

## With the pane

When the `mcp__Claude_Browser__*` tools are only listed as deferred, load them first, in one
ToolSearch call with this query:
`select:mcp__Claude_Browser__tabs_context,mcp__Claude_Browser__tabs_select,mcp__Claude_Browser__navigate,mcp__Claude_Browser__preview_start,mcp__ccd_view__show_pane`

1. Call `viewer_open({system_browser: false})`. It starts the project's server when needed and
   gives the address, without opening the system browser.
2. When it gives an address, call `tabs_context`. When a tab is already at that address's origin,
   front it with `tabs_select` and `navigate` it to the address. Otherwise call
   `preview_start({url: <the address>})`.
3. When `tabs_context` or `preview_start` says the pane is not displayed (closed, hidden or
   covered), call `show_pane({pane: "preview"})`: Owner asked to see the viewer. `tabs_select`
   alone doesn't bring the pane on screen.
4. When the pane can't open it (a tool error, a refused site), call `viewer_open({})`, which opens
   the system browser, and tell Owner the pane couldn't.

## Without the pane

Call `viewer_open({})`. It opens the system browser.

## Then

Tell Owner what happened, in a line or two:

- the viewer's address, as a markdown link (`[http://127.0.0.1:<port>/](http://127.0.0.1:<port>/)`),
  either way;
- where it opened: Claude's browser pane, or the system browser;
- that the project's server was started, when `viewer_open` says so;
- or, when the folder is not a Drillmaster project, that `/drillmaster:setup` makes it one, and
  open nothing. Don't set it up unasked.

Nothing else: don't read the viewer or describe it.
