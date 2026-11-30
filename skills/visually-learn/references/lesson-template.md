# Lesson template

## Objectives

Write 1–3 objectives, each one revised-Bloom verb plus the knowledge (Anderson & Krathwohl 2001). Every objective should be something the video actually teaches and the quiz can check.

| Level | Verbs | Use for |
|---|---|---|
| Remember | define, list, name, recall | key terms only, never a whole objective |
| **Understand** | **explain, describe, summarise, compare, classify** | **gist goal:** "how X works" |
| **Apply** | **use, carry out, implement, choose, predict** | **use goal:** add one Apply objective with a worked example |

Examples:
- Understand: "Explain how retrieval grounds a language model's answer in your documents."
- Apply: "Choose how many passages to retrieve for a question, and predict what changes."

## Length

| Learner goal | Target | Objectives |
|---|---|---|
| gist | 2–3 min | Understand only |
| use | 4–6 min | Understand + one Apply, with a worked example in the demonstration |

The hard limits are 6:00 overall and 60 s per scene. Estimate 150 words of narration per minute, plus pauses.

## Scene skeleton (Merrill 2002), 4–8 scenes

| # | Role | Primitive | What it does |
|---|---|---|---|
| 1 | `hook` | `title` | The problem this thing solves, as a question the learner wants answered. Preview what's coming |
| 2 | `activation` | `compare`, `illustration` or `title` | Connect to something the learner already knows: an everyday analogy |
| 3 | `key-terms` | `illustration` or `term-card` | One new term the mechanism depends on (pre-training). If the term names a thing with parts or a shape (a packet, a cell, a pin), draw it and label its parts, and `move` parts if the term is about a change (data split into packets). Use `term-card` only for abstract terms. **Skip for experts** |
| 4 | `demonstration` | a graphic: `illustration`, `flow-diagram`, `cycle`, `stack`, `chart`, `code` (not `compare`) | The mechanism, step by step, one highlight per beat. Split a long mechanism into 2 demonstration scenes rather than one over 60 s |
| 5 | `application` | `prompt` | "Pause and predict": a question the learner can now reason about, with `pauseSeconds`, then a beat that answers it while its short `answer` appears on screen |
| 6 | `integration` | `recap` | 2–4 short points, in the order taught |
| 7 | `integration` | `quiz` | 2–3 recall questions, each an ask beat (with `pauseSeconds`) and an answer beat |

For a **use** goal, the demonstration includes a worked example. Walk through one concrete case with real values from a source, often as a `code` or `chart` scene.

## Checklist before writing beats

- Each objective is taught in a demonstration and checked by a quiz item.
- Every fact you plan to say has a fetched source.
- The analogy in activation maps onto the mechanism, and the narration says how.
