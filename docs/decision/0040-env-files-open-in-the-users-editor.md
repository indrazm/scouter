# 0040: `.env` files are edited by the user's own editor

## Context

0001 made Scouter read-only so that it is safe to point at any folder. In day-to-day use that promise gets in the way for one kind of file: while setting a project up, `.env` files are the ones you open _in order to change_ (copy `.env.example`, fill in a token), and leaving the viewer, opening an editor and finding the place again is the slowest part of that loop. A built-in editor was considered and rejected: it would add insert modes, dirty state and save prompts to a viewer whose rule is "no modes", and Scouter itself would write to a file it shows.

## Decision

Amends 0001. On a file whose name starts with `.env`, `i` hands the file to `$VISUAL` or `$EDITOR` (falling back to `vi`):

- The renderer is suspended (`suspend()`, which leaves raw mode, turns the mouse off and waits for the terminal hand-over), the editor runs as a child process with inherited stdin, stdout and stderr, and the renderer resumes with a full repaint. Nothing is buffered or interpreted by Scouter.
- Scouter never writes a byte. The editor does, as an explicit action by the user, the same as running it from a shell. `$EDITOR` is taken from the environment Scouter was started in; it is not read from the viewed folder (0008 stays).
- Only `.env*` for now. Widening this to every text file is a separate decision, and so is a setting (there is none, 0001).
- While the editor runs, the open file is re-read when Scouter regains the terminal (the browse refresh already re-reads a changed file, keeping the scroll position) and the changes screen reloads on its next poll.

## Consequences

- The viewer is still read-only in the sense that matters for trust: pointing Scouter at a folder cannot change it. The README's "it can't edit anything" becomes "it never writes to your files"; `i` is a shortcut for a shell command you typed yourself.
- A `.env` file holding secrets is opened in whatever `$EDITOR` names. That is the user's editor and their backup, swap and history settings; Scouter adds no copy of its own.
- Pressing `i` by habit on any other file does nothing, as before.
- If the editor exits non-zero or cannot be started, the status line says so and the file is left alone.
