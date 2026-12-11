---
name: open
description: Opens this project's read-only Drillmaster viewer in Owner's browser and gives its address as a link, starting the project's server when it isn't running. Use when Owner asks to open the viewer, or for its address or URL.
---

# Opening the viewer

1. Call `viewer_open({})`.
2. Tell Owner what it said, in a line or two:
   - the viewer's address, as a markdown link (`[http://127.0.0.1:<port>/](http://127.0.0.1:<port>/)`),
     so Owner can click it when no browser came up;
   - that the project's server was started, when it says so;
   - or, when the folder is not a Drillmaster project, that `/devops-drillmaster:setup` makes it one.
     Don't set it up unasked.
3. Nothing else: don't read the viewer or describe it.
