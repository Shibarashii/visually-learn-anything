# Token-efficient review

Idea one-pager, 2026-12-01. Status: built and measured (T19a–d). The critic stays on the session's model with half-res frames; only the mute test moved to Sonnet. Results are in ADR 0006 → "Result (T19d)".

## Problem statement

How might we halve the tokens a visually-learn run spends, which is mostly the review of rendered frames, without letting through more of the layout and teaching bugs the review loop catches today?

The baseline is the refrigerator test drive on 2026-12-01. Its subagents used about 250k tokens for critic round 1 (99 frames), 122k for critic round 2 (102 frames), 160k for the mute test (32 frames) and 48k for fetching sources. Images dominate. Under Anthropic's formula (⌈w/28⌉ × ⌈h/28⌉ visual tokens, capped at 1,568), one 1920×1080 frame costs about 1,560 tokens. This covers plugin users (the default run) and development test drives alike.

## Recommended direction: show less, smaller, to the right model

**1. The critic sees fewer, smaller frames.** It gets one `-end` frame per beat at half resolution (960×540, about 700 tokens). It also gets the `-start` frame for beats that move something or that lint flagged. The `-mid` frames are dropped, because they show the same settled state as `-end`. Round 2 sees only the beats whose storyboard changed, plus their neighbours. Remotion's built-in `--scale=0.5` produces the half-resolution frames, so no new rendering code is needed. Estimate: 75–85% fewer critic tokens.

**2. The mute test sees half-resolution frames.** About 55% fewer image tokens, with no new code. *(Changed 2026-12-01 while planning. The first idea was one 3×2 grid per scene, following IG-VLM (Kim et al. 2024, arXiv 2403.18406), but Remotion's bundled ffmpeg has no `tile`, `xstack` or `pad` filter. Grids would need a new composition or a new dependency.)*

**3. Each job gets a fixed model.** The critic and the mute test run on Sonnet. Authoring and research stay on whatever model the user runs, since the skill researches in the main session, not in a subagent. The principle follows FrugalGPT (Chen et al. 2023, arXiv 2305.05176): send each task to the cheapest model that can handle it. That paper matched the best single model at a fraction of the cost. Ours is a fixed choice per job rather than a learned router, so it needs our own comparison below.

Directions 1 and 2 are expected to clear the 50% target on their own. Direction 3 multiplies on top.

## Key assumptions to validate

- [ ] **The Sonnet critic on cheap frames catches what Opus caught on full frames.** Test: rebuild the round-1 refrigerator storyboard by undoing the round-1 fix patch, then run the cheap setup on it. Pass if it finds the 7 round-1 issues and agrees with the 5 FAIL rulings. A miss on judgement issues ("Warm soda" label stays after the heat leaves; the heat path cuts across the loop) means the critic stays on Opus. Savings would then come from frames alone, an estimated ~60%.
- [ ] **A half-resolution frame is still readable.** Labels are 60px at 1080p, so 30px at half resolution. The same test as above covers this.
- [ ] **`-mid` frames add nothing.** Test: in the round-1 and round-2 critic output, count the issues seen only in a `-mid` frame. The expected count is 0.
- [ ] **Lint's geometry doesn't depend on `--scale`.** Test: render one scene at both scales and diff the `.json` geometry files.
- [ ] **The half-res Sonnet mute test finds what the full one found.** Test: run it on the baseline and compare against the 2026-12-01 report (missing flow arrows, valve cooling not drawn, sweat not tied to the fridge).
- [ ] **Measure, don't estimate.** Record the tokens each subagent uses in the comparison run, against the baseline above.

## MVP scope

**In:**
- A `--scale` option in `stills.ts` for half-resolution frames; the skill picks which frames each reviewer sees.
- A `model` setting on each subagent call in `SKILL.md`, and a narrower frame list in `critic.md`.
- Round 2 limited to changed beats.
- One A/B run on the refrigerator round-1 storyboard.

**Out:** everything in "Not doing".

## Not doing (and why)

- **Grids, for now.** They would need a new composition or a new dependency (see 2), and half-resolution frames get most of the saving. Revisit if the mute test is still the biggest cost after T19d.
- **Grids for the critic.** A grid is still capped at 1,568 tokens, so each tile gets about 260. That's too little to judge a label crossing a pipe.
- **A learned router like FrugalGPT's.** There are three fixed jobs, so a fixed choice per job is enough.
- **A separate dev mode.** The cheap path becomes the default, so there's nothing left to split off.
- **Cutting the research step.** It's only about 50k tokens, and accuracy matters most there.
- **Moving recurring critic findings into lint now.** It's proven: SGA (arXiv 2607.18116) found deterministic geometry checks beat a VLM critic, with raters preferring them 65% of the time. But it pays off only once the same findings recur across runs. Revisit after a few more test drives, using their `review.md` files as the list.

## Open questions

- Should the critic and mute test's models be a setting that users can raise back to Opus, or fixed in `SKILL.md`?
- Does the Read tool in Claude Code send the PNG at full resolution, or downscale it first? If it downscales, the real per-frame cost differs from the formula. The token measurement in the A/B run answers this.
