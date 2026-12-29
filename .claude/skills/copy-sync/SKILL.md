---
name: copy-sync
description: Check or update a site's words against the Google Docs they are written in. Use when asked to check, compare, sync or update the copy, text or wording of a page. The Doc is the source of truth and the HTML follows it.
---

# Copy sync: Google Docs → HTML

The owner writes in Google Docs. Change the HTML to match the Doc, never the
other way round unless asked.

## Which Doc

The user says which Doc, by link or by title, and which page it is for. This skill
names none. If they haven't said, **ask**; don't go looking through their Drive
and pick one that seems to fit.

It needs a way to read Google Docs, such as the Google Docs or Google Drive
connector. Without one, ask the user to connect it or to paste the text.

To save saying it each time, offer to keep a list in the site's own `README.md`,
under "Copy". A public repository shows those links to everyone, so ask first.

| Doc | Page |
|---|---|
| link or title | `ui/home.html` |

A `File:` line in a Doc wins over the list.

## Using it in another repository

It works from here while Unframe is in the session. To keep it with a site, copy
this one file to `.claude/skills/copy-sync/SKILL.md` there. Leave the copy as
general as this one: Docs go in the site's list, not in the skill.

## What is copy and what is an instruction

These are the usual markers. A Doc may use none of them.

- **A plain paragraph is copy**: it must appear word for word.
- `Label: value` fills a slot. The value is copy, the label isn't: `Title:` the
  `h1`, `Description:` the introduction, `Heading:` a section's `h2`,
  `Caption:`, `CTA:` a button, `ID:` an element's id.
- `# Heading` starts a section, `## Heading` a part of one.
- `%emphasize X%` puts X in `<em>`. `%class ref num%` puts classes on the element.
- `%Start of X block%` … `%End of X block%`: a callout. What is inside is copy.
- `%% … %%` is the author's note to themselves. Ignore it.
- `<ref figure x>` is a reference:
  `<span class="figure-number" data-fid="x">figure</span>`. The number is filled
  in by the page.
- `Insert …` with a `Description:` says what to build there. It isn't copy.

## Steps

1. Settle which Doc and which page, then read the Doc and the HTML, top to bottom, side by side.
2. List what differs: words changed, words missing, words only in the HTML.
3. To update, change only the words. Keep the markup.

**Ask** when a Doc has no clear file, a marker is new to you, a value has no slot,
or the HTML has copy the Doc lacks (it may be meant to go, or to stay).
