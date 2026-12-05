# DSA Step by Step

A 6-month DSA coach for people who don't love DSA. Synthwave look, 462 problems, built to keep you coming back.

**Live site:** https://sycoraxx.github.io/dsa-step-by-step/

## What's inside

- **35 steps, 462 problems** in 7 zones, from a C++ strings warm-up to timed mock OA rounds.
  Covers every free Blind 75, NeetCode 150 and Sean Prashad problem, most of NeetCode 250 and
  Striver's A2Z, and the most-asked problems across product companies.
- **A flow designed for learning:** one new idea per problem, small named clusters, a quick win
  at the start of every topic, no difficulty cliffs, hard problems optional.
- **A coach, not a checklist:**
  - every topic opens with a short intro and a worked example
  - a focus timer with a stuck ladder: hint → approach (10 min) → template (20 min) → solutions (25 min)
  - one-tap reflection after each problem, which schedules spaced reviews at 1 → 3 → 7 → 21 days
  - a checkpoint problem per topic that unlocks a pattern badge
  - confidence ratings before and after each topic
- **Gamified, kindly:** XP and levels, daily floor/goal/bonus, combos, daily quests and a chest,
  a weekly boss, streaks with freezes, about 30 achievements, a level-map roadmap, and Quack, the
  rubber-duck companion with unlockable outfits.
- **Company tags:** "Asked at" chips with recency, "hot 2026" badges, and a company filter.
- **Extras:** a command palette (`/`), installable on your home screen, and works offline after
  the first visit.

## How progress is saved

- Everything saves instantly in your browser (localStorage). Progress from the first version
  carries over automatically.
- **Optional sync:** in Settings, paste a GitHub token that has *only* the Gists permission.
  Progress is then kept in a secret gist that only you can edit, so it follows you to every device.
- Visitors only ever see their own empty tracker. Nothing about your progress is stored in this repo.

### Making the token (fine-grained)

1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token
2. Under **Account permissions**, set **Gists** to *Read and write*. Leave everything else off.
3. Paste the token into Settings → Sync on each device you use.

## Files

- `index.html`, `app.js`, `core.js`: the app (`core.js` holds the pure learning and game logic)
- `fx3d.js`: the three.js effects (synthwave world, Quack, crystals, celebrations), with 2D fallbacks in the app
- `curriculum.json`: topics, worked examples, hints, approaches, templates, problems and company tags
- `vendor/`: self-hosted three.js r180 (MIT) and fonts (JetBrains Mono, Orbitron; SIL OFL)
- `sw.js`, `manifest.webmanifest`, `icons/`: offline support and home-screen install

Everything is static. The only network calls, apart from loading the site itself, are the optional GitHub Gist sync.

## Credits

- Company tags: LeetCode company data via [liquidslr/leetcode-company-wise-problems](https://github.com/liquidslr/leetcode-company-wise-problems) and [Sean Prashad's LeetCode Patterns](https://seanprashad.com/leetcode-patterns/)
- Problem lists that inspired the selection: Blind 75, NeetCode 150/250, Striver's A2Z, Love Babbar 450
- Problem facts (titles, difficulty, free/premium) checked against the [doocs/leetcode](https://github.com/doocs/leetcode) dataset
