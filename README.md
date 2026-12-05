# DSA Step by Step

A 6-month, step-by-step DSA tracker with a terminal look.

**Live site:** https://sycoraxx.github.io/dsa-step-by-step/

## What's inside

- 20 steps, from a C++ strings warm-up to mixed timed OA practice
- Each step has a short "learn first" section, a C++ template, and an ordered problem list that starts with an easy win
- A **Today** view that always shows your next 2 problems, so you never have to choose
- Streak, practice heatmap and a **Revisit** list for problems you solved with help

## How progress is saved

- Every tick saves instantly in your browser (localStorage).
- **Optional sync:** on the Sync tab, paste a GitHub token that has *only* the Gists permission. Your progress is then kept in a secret gist that only you can edit, so it follows you to other devices.
- Visitors to the site only ever see their own empty tracker. Nothing about your progress is stored in this repo.

### Making the token (fine-grained)

1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token
2. Under **Account permissions**, set **Gists** to *Read and write*. Leave everything else off.
3. Copy the token and paste it into the Sync tab on each device you use.

## Files

- `index.html` — the whole app (HTML, CSS, JS)
- `curriculum.json` — topics, notes, templates and problems
