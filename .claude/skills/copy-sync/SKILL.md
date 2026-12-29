---
name: copy-sync
description: Check or update a site's words against the Google Docs they are written in. Use when asked to check, compare, sync or update the copy, text or wording of a page. The Doc is the source of truth and the HTML follows it.
---

# Copy sync: Google Docs → HTML

The owner writes in Google Docs. Change the HTML to match the Doc, never the
other way round unless asked.

## Set up once per site

Fill this in when copying the skill to a site, and **ask** for what you don't
know:

- Drive folder: `FOLDER_ID`
- | Doc title | File |
  |---|---|
  | `home` | `ui/home.html` |
  | an article | `ui/articles/<title>.html` |

A `File:` line in a Doc wins over the table. Where a page writes out both theme
layers, both must match; where the night layer is a copy, there is only one.

## What is copy and what is an instruction

- **A plain paragraph is copy**: it must appear word for word.
- `Label: value` fills a slot. The value is copy, the label isn't: `Title:` the
  `h1`, `Description:` the blurb, `Eyebrow:`, `Heading:` a section's `h2`,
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

1. Read the Doc and the HTML, top to bottom, side by side.
2. List what differs: words changed, words missing, words only in the HTML.
3. To update, change only the words. Keep the markup.

**Ask** when a Doc has no clear file, a marker is new to you, a value has no slot,
or the HTML has copy the Doc lacks (it may be meant to go, or to stay).
