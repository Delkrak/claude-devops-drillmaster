---
name: upgrade
description: Moves this project's Drillmaster pin to the version of the plugin this session runs, so that version serves the project and writes to its Drillmaster repository. Only Owner starts it, by typing /devops-drillmaster:upgrade; never call it on your own, also not when session start says the pin is behind.
---

# Moving the project's pin

The pin (`drillmaster.json` in the project's Drillmaster repository) says which Drillmaster
version runs the project. This skill moves it to the version of the plugin this session runs. It
does not update the plugin itself: that is the README's "Upgrading" steps, done first in every
worktree and on every machine that works on the project.

1. Call `drillmaster_upgrade({})`. It moves the pin only when Owner's latest message is
   `/devops-drillmaster:upgrade`, so call it straight away, before anything else.
2. Tell Owner what it said, in a line or two:
   - moved: from which version to which, that no restart is needed, and that sessions or machines
     still on an older plugin must update it;
   - nothing to move: the pin is already this version;
   - refused, because Owner's latest message wasn't the command: ask Owner to type
     `/devops-drillmaster:upgrade` again;
   - a pin this plugin can't serve (newer, or another major): relay what to do, as it says.
3. Nothing else: run no `claude plugin` command and change no file.
