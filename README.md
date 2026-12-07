# DSA Step by Step

A DSA coach for people who don't love DSA. Synthwave look, 539 problems (535 on LeetCode), built to keep you coming back.

**Live site:** https://sycoraxx.github.io/dsa-step-by-step/

## What's inside

- **35 steps, 539 problems** in 7 zones, from a C++ strings warm-up to timed mock OA rounds, all on
  LeetCode except 4 essentials that have no free LeetCode version (Alien Dictionary, Min Cost to Connect
  Ropes, Tree Boundary Traversal, Binary Heap Operations), which link to GeeksforGeeks. Covers every free Blind 75, NeetCode 150 and Sean Prashad problem, every free LeetCode
  problem in Striver's A2Z, the GfG/Coding Ninjas problems from A2Z and Love Babbar 450 that teach
  something new (mapped to LeetCode), the problems from Fraz's Interview Sheet (LearnYard) that add a new
  pattern or are frequently asked right now, and the most-asked problems across product companies.
- **A flow designed for learning:** one new idea per problem, small named clusters, a quick win
  at the start of every topic, no difficulty cliffs. 24 essential Hards (Trapping Rain Water, Median of
  Two Sorted Arrays, Merge k Sorted Lists, LFU Cache, Alien Dictionary…) are core, but each comes back in your
  queue only after its topic's checkpoint, spaced out, so a Hard never blocks progress. Other Hards are optional.
- **A coach, not a checklist:**
  - every topic opens with a short intro and a worked example
  - a focus timer with a stuck ladder: hint → approach (10 min) → template (20 min) → solutions (25 min)
  - one-tap reflection after each problem, which schedules spaced reviews at 1 → 3 → 7 → 21 days
  - "Unlock early" when you're truly stuck: write one line about what you tried, and the problem comes back sooner
  - one-tap reflection with optional failure tags (missed pattern, edge case, too slow, bug) and a Weak spots view
  - adaptive spaced reviews (SM-2 style) with a daily cap and a "Spread them out" button, so missed days don't pile up
  - a two-problem checkpoint gate per topic (one canonical problem plus a twist) that unlocks a pattern badge
  - confidence ratings before and after each topic
- **Gamified, kindly:** XP and levels, daily floor/goal/bonus, combos, daily quests and a chest,
  a weekly boss, streaks with freezes, about 30 achievements, a level-map roadmap, and Quack, the
  rubber-duck companion with unlockable outfits.
- **Company tags:** "Asked at" chips with recency, "hot 2026" badges, a company filter, and up to
  3 pinned target companies plus an interview-date countdown on Today.
- **Markdown notes on every problem,** with a "My notes" page (search, filters, export to .md).
- **Side track: AtCoder Educational DP Contest** (26 problems, A–Z), kept separate from the main path:
  recommended A–L for DP intuition, M–Z as optional contest-level practice, each linked to the
  LeetCode problems in the main sheet that use the same idea.
- **Extras:** a command palette (`/`), a Help (`?`) panel, four themes (Sunset, Midnight, low-glare
  Focus, Light), battery saver for the 3D effects, installable on your home screen, and works offline
  after the first visit.

## How progress and notes are saved (and kept private)

- Everything saves instantly in your browser (localStorage). Progress from earlier versions carries
  over automatically.
- **Optional sync:** in Settings, paste a GitHub token that has *only* the Gists permission.
  Progress (`dsa-progress.json`) and notes (`dsa-notes.json`, plus a readable `dsa-notes.md`) are
  then kept in a secret gist in *your* GitHub account, so they follow you to every device. Sync
  merges per problem and per note, so changes made on two devices are both kept.
- **Privacy:** this site has no server or database, so nobody else can see your data. Each person's
  data lives in their own browser and their own gist. On a shared computer, use *Sign out on this
  device*. A secret gist is unlisted, not encrypted; turn on *Encrypt my notes* if you want notes
  unreadable even to someone with its link. The page runs under a strict Content Security Policy
  and only ever talks to GitHub's API.

### Making the token (fine-grained)

1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token
2. Under **Account permissions**, set **Gists** to *Read and write*. Leave everything else off.
3. Paste the token into Settings → Sync on each device you use.

## Files

- `index.html`, `app.js`, `core.js`, `md.js`: the app (`core.js` holds the pure learning, sync and game logic; `md.js` is the safe Markdown renderer)
- `fx3d.js`: the three.js effects (synthwave world, Quack, crystals, celebrations), with 2D fallbacks in the app
- `curriculum.json`: topics, worked examples, hints, approaches, templates, problems and company tags
- `vendor/`: self-hosted three.js r180 (MIT) and fonts (JetBrains Mono, Orbitron; SIL OFL)
- `sw.js`, `manifest.webmanifest`, `icons/`: offline support and home-screen install

Everything is static. The only network calls, apart from loading the site itself, are the optional GitHub Gist sync.

## Credits

- Company tags: LeetCode company data via [liquidslr/leetcode-company-wise-problems](https://github.com/liquidslr/leetcode-company-wise-problems) and [Sean Prashad's LeetCode Patterns](https://seanprashad.com/leetcode-patterns/)
- Problem lists that inspired the selection: Blind 75, NeetCode 150/250, Striver's A2Z, Love Babbar 450
- Problem facts (titles, difficulty, free/premium) checked against the [doocs/leetcode](https://github.com/doocs/leetcode) dataset
