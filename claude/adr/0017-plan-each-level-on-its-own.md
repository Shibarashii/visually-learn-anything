# ADR 0017: Plan each level on its own, sized by the subject

- **Status:** Accepted (user, 2026-12-21)
- **Date:** 2026-12-21

## Context

The AI Engineering course (learner some/use, 8 hours, purpose "junior AI engineer job") came out with 6 modules and 15 lessons. Almost every lesson had one video and one reading: 14 videos (about 50 minutes) and 15 readings in a course sized for 8 hours. The user found it shallow next to Coursera and Udemy courses on the same subject, and expected most of the material to be video.

Four things made it thin:

1. **The learner's hours set the course's size.** `hours` became 2–6 modules at about 1–1.5 hours each. What the subject needed never entered the count.
2. **One pass planned everything.** Step 3 of the course skill wrote every module's lessons and every lesson's items at once, while also handling outcomes, the time budget and the pre-quiz. Module builds were told not to change that plan. Research was done once, for the whole subject.
3. **One video per lesson.** A lesson was sized to 1–2 objectives, and a video to one mechanism, so a lesson got one video and the rest went into a reading.
4. **"Nothing more when the overview covers it"** cut depth rather than repetition.

## Decision

**Size comes from the subject.** The course level maps the foundations the learner's `purpose` needs, and which depend on which. That map sets the number of modules; there is no 2–6 cap. `hours` no longer sets the size. If the map needs more time than the learner gave, the outline says so and marks a core path through it.

**Each level is planned on its own, by a fresh agent, in its own run.**

| Level | Decides | Reads | Writes |
|---|---|---|---|
| Course | Foundations map, modules (theme, order, objectives), outcomes, rough hours per module. No lessons | Whole-subject research, the intake | `course.json`, modules without lessons |
| Module | Its own research; its lessons, as many as the theme needs | Its `course.json` entry, the titles and objectives of the modules before and after it | The module's lessons in `course.json` |
| Lesson | Its items, objective by objective | Its lesson entry, what earlier lessons in the module taught | The lesson's items |
| Item | One video, reading or quiz, built and reviewed | Its brief | Its own file, as now |

The plan in `course.json` is the hand-off. A level may change only its own part; a module that finds a missing foundation proposes it in its plan for the learner to approve.

**The learner approves twice.** Once at the course level: the module list with rough hours. Then before each module is built: its lesson plan, with the number of videos and readings.

**Videos are the default item.** A lesson holds several short videos, each on one idea (concept, example, mistake or variation), rather than one video per lesson. A reading is added only when a trigger fires: verbatim material to copy, reference to look up later, a long worked example, or (for now) practice steps. Hands-on practice becomes its own item type, specified separately.

**A third goal, `in-depth`.** The intake's goal question becomes gist / use / in-depth. In-depth adds mistakes and variations to every objective and lets videos run to the 6:00 cap.

## Consequences

- **Breaking for `course.json`:** a module's `lessons` are optional until the module is planned. The validator checks a module's lessons only once they exist. Finished courses still validate, since every module there is planned.
- Courses get much longer to build: three to four times the videos, each with the full review loop. The user accepted the cost (2026-12-21).
- The course outline is less precise when approved: minutes per module are estimates until the module is planned.
- Per-module approval adds a stop before every module, which the one-module-per-run rule already had.
- The 2–6 module and 2–4 lesson counts in rule 16 go. Lesson size (about 30 minutes) stays as Coursera's default.
