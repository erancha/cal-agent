# Features

This document details what a person sees on the statements page that the
[README](../README.md#overview) summarizes, surface by surface. How the page is built and what the
agent does with a file is in [The statements page](architecture/statements.md#the-statements-page);
the routes it calls are in [API endpoints](api.md#the-statements-page).

**Contents:** [Languages](#languages) · [Sign-in landing](#sign-in-landing) ·
[Statements](#statements)

## Languages

The page opens in Hebrew, laid out right to left. Two joined buttons at the bottom of the page,
EN and עב, switch the language, on the sign-in landing and on a signed-in page alike; the current
language's button is filled. The choice is kept in the browser under `cal-agent.language`, so the
next visit opens in it. Switching changes `<html lang dir>`, the tab's title and the number and
date formats, as well as every text of the page, the status line included.

- **Page texts** come from one locale file per language in `frontend/src/i18n/`; the server never
  sends a page text.
- **Refusals** arrive as a type with the file or month it names, and the page words the type in the
  current language ([Refusal types](api.md#refusal-types)). A refusal type the page has no wording
  for shows the agent's own English detail.

## Sign-in landing

Signed out, the page shows one card, the same as the author's other apps that sign in with Google:
the agent's name under the tab's icon, a tagline, a pitch, three numbered steps (sign in, load the
statement PDFs, charges are categorized on request) and a "More" toggle that adds the details. The
sign-in area has Google's own button, and a "Why sign in with Google?" toggle that explains why it
is safe. Under the card, links invite a friend on WhatsApp and open the source on GitHub.

## Statements

Signed in, the page shows the person's address with a sign-out button, and three parts.

- **Load a statement.** A file picker for a PDF under any name and a Load button. The statement is
  stored under its billing month, such as `2026-10.pdf`.
- **Loaded statements.** A table of each file's name, size in KB and modified time, formatted for
  the page's language, with a delete button per row that asks for confirmation. An empty folder
  says so.
- **The status line.** One line says that a file is loading, loaded or deleted, or why a call was
  refused.

With authentication off the page shows the folder at once, without the sign-in or sign-out. An
answer of 401 to a signed-in call returns the person to the landing.
