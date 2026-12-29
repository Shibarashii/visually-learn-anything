# Courses: macro-to-micro curricula with readings and quizzes (2026-12-03)

**Status:** **APPROVED** · 2026-12-03, including the `course.json` and `quiz.json` formats ([ADR 0013](../adr/0013-course-and-quiz-files.md), accepted). Nothing is built. This is the **macro** spec: it covers every level at low detail. Each item kind gets its own **micro** spec before it's built (see "Spec order and build order").

## Objective

Grow the plugin from one video into a **course**: modules of videos, readings and quizzes that start with the big picture and then zoom into the parts. Claude researches and drafts the outline, tailors it to the learner, and the learner approves it before anything is generated. Quizzes check themselves when the learner submits them.

**User:** the same learner as the MVP (SPEC → Objective), now wanting to learn a whole subject ("networking", "how compilers work") rather than one mechanism.

**User story:**
> As a learner, I run `/visually-learn-course how the internet works`. I answer four short questions and an optional short pre-quiz. Claude shows me a course outline with sources. I approve it or ask for changes. Then I get the first module in `./vla-out/<course-slug>/`: an overview video, deep-dive videos, a reading, and a quiz page that marks my answers when I submit.

**Out of scope for this phase:** specializations (groups of courses), progress tracking across sessions, accounts, graded or proctored exams, free-text answers marked by code, LMS export, and any web server.

## Spec order and build order

The specs follow the same zoom-lens order as the courses do (Reigeluth & Stein, below): first the whole picture, then each part in detail, each part placed back in the whole.

- **Specs go macro → micro.** This file describes all four levels and how they connect. Then each unit gets a micro spec, which itself opens with its overview:

  | Level | Unit | Micro spec |
  |---|---|---|
  | Item | Video | [SPEC.md](../SPEC.md) (done, the MVP) |
  | Item | Quiz | [specs/quiz.md](quiz.md) (approved 2026-12-03) |
  | Item | Reading | [specs/reading.md](reading.md) (approved 2026-12-03) |
  | Item | Practice | [specs/practice.md](practice.md) (approved 2026-12-21) |
  | Item | Coding practice (a practice with a project folder and tests) | [specs/coding-practice.md](coding-practice.md) (approved 2026-12-23) |
  | Item | Code blocks on reading and practice pages | [specs/code-frames.md](code-frames.md) (approved 2026-12-23) |
  | Module | Module | this file, "Module" section, expanded when its tasks start |
  | Course | Course | this file, "Course" section, expanded when its tasks start |
  | Specialization | Specialization | this file, "Specialization" section; not built this phase |

- **Building goes bottom-up**, from the smallest unit to the largest: quiz → reading → module → course → specialization. Each level is built from units that already work, so a module run only strings together a video, reading and quiz that each work on their own.
- When a micro spec changes something here, this file is updated first (CLAUDE.md, "When a decision changes").

## The levels at a glance

| Level | What it is | Opens with (rule 1) | Ends with |
|---|---|---|---|
| **Specialization** | An ordered list of courses with prerequisites | An overview course, or the first course's overview module | A capstone: applying several courses to one problem (Merrill's application; later) |
| **Course** | As many modules as the subject's foundations need (rule 16), toward 3–5 outcomes | Its welcome video, then the first link of the chain or a tour of the fields, by the course's shape (rule 22) | A cumulative final quiz |
| **Module** | As many lessons as its theme needs, toward 2–6 objectives; planned in its own run (rules 16–17) | An overview item (usually a video), first in its first lesson | A module quiz |
| **Lesson** | Several short videos, plus readings only when a trigger fires (rule 11), about 30 minutes, toward 1–2 objectives (rule 16) | Its first item; in lesson 1, the module's overview | A short check, 3–5 questions (the last lesson's check may be left to the module quiz) |
| **Item** | One video, reading, practice or quiz | Its own activation step (Merrill, SPEC) | Its own integration step (Merrill, SPEC) |

**Added 2026-12-05 ([ADR 0016](../adr/0016-modules-of-lessons.md)):** the lesson level. What this spec first called a module (about 30 minutes, 1–3 objectives, one quiz) is the size of a Coursera *lesson*, and the LLM course built that way was six lessons with no modules around them: an overview video, one deep-dive video per objective, one reading at the end and a quiz, every time.

Other item kinds a platform like Coursera has, and where they stand:
- **Hands-on practice** (the learner does the task: "build the tool round trip") is Merrill's *application* phase. It is its own item kind (user decision 2026-12-21, [ADR 0017](../adr/0017-plan-each-level-on-its-own.md)), specified in [practice.md](practice.md): the learner does a whole task after the videos that show it, with hints, a check of their own result and a worked solution.
- **Discussion prompts and peer review** need other learners. Out of scope.

## Design foundations

The MVP's sources (SPEC → Design foundations) still apply inside each item. These are the new ones for the course level. The legend is the same as SPEC's: ✅ = checked against the source in this session; ◻ = citation confirmed (journal record, abstract or summaries) but the full text not read. All were checked on 2026-12-03.

| Source | What we take from it |
|---|---|
| ◻ Reigeluth, C. M., & Stein, F. S. (1983). The elaboration theory of instruction. In C. M. Reigeluth (Ed.), *Instructional-design theories and models: An overview of their current status* (pp. 335–381). Erlbaum. Read via summaries and a scanned copy | **Simple-to-complex, "zoom lens" sequencing.** The first lesson is an **epitome**: it *teaches* the few most fundamental ideas of everything that follows, concretely, rather than summarising or listing topics. Later lessons each zoom into one part, then zoom back out to show where it fits. The same pattern repeats at each level. So a course opens with an overview module, and each module opens with an overview item |
| ◻ van Merriënboer, J. J. G., & Kirschner, P. A. (2018). *Ten Steps to Complex Learning* (3rd ed.). Routledge. Read via summaries (EduTech Wiki, EdTech Books chapter) | 4C/ID: learners practise **whole tasks** from simple to complex versions, in task classes, with supporting information given as needed. So the overview item is a simplified version of the *whole* mechanism (one packet from browser to server), not a table of contents |
| ◻ Ausubel, D. P. (1960). The use of advance organizers in the learning and retention of meaningful verbal material. *Journal of Educational Psychology, 51*, 267–272. doi:10.1037/h0046669. Read via abstract and summaries | Introducing broader, more general concepts **before** unfamiliar detail helped learning and retention. Later reviews found the first twenty years of results mixed but generally positive, strongest when the organizer links the familiar to the unfamiliar. So the overview item uses something the learner already knows as its anchor, and we treat this as an ordering rule, not a guaranteed effect |
| ◻ Ausubel, D. P. (1968). *Educational Psychology: A Cognitive View.* Holt, Rinehart & Winston. Preface, p. vi, via several secondary quotations | "The most important single factor influencing learning is what the learner already knows." So the course starts by finding that out |
| ◻ Kalyuga, S., Ayres, P., Chandler, P., & Sweller, J. (2003). The expertise reversal effect. *Educational Psychologist, 38*(1), 23–31. Abstract read | Methods that help novices can stop helping, or hurt, more experienced learners. So overview items and key-term scenes are shortened or skipped for learners who already know the basics |
| ◻ Dunning, D., Heath, C., & Suls, J. M. (2004). Flawed self-assessment: Implications for health, education, and the workplace. *Psychological Science in the Public Interest, 5*. doi:10.1111/j.1529-1006.2004.00018.x. Abstract and summaries read | Self-ratings of skill correlate only moderately to meagrely with actual performance, and people tend to overrate themselves. So we don't tailor on self-rating alone: an optional pre-quiz checks it |
| ◻ Richland, L. E., Kornell, N., & Kao, L. S. (2009). The pretesting effect: Do unsuccessful retrieval attempts enhance learning? *Journal of Experimental Psychology: Applied, 15*(3), 243–257. Abstract read | In five experiments, answering questions *before* reading improved later test scores, even on the items learners got wrong on the pretest. So the pre-quiz is worth taking even for beginners, and it doubles as the placement check |
| ◻ Wiggins, G., & McTighe, J. (2005). *Understanding by Design* (expanded 2nd ed.). ASCD. Read via summaries (Vanderbilt CFT, University of Toronto) | **Backward design**, three stages: desired results → acceptable evidence → learning plan. So the outline is drafted in that order: outcomes, then quiz questions, then the items that teach toward them |
| ◻ Biggs, J. (1996). Enhancing teaching through constructive alignment. *Higher Education, 32*(3), 347–364. doi:10.1007/BF00138871. Abstract read | Objectives, teaching activities and assessment are aligned to the same intended outcomes. So every quiz question traces to one objective, and every objective is checked by at least one question |
| ◻ Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students' learning with effective learning techniques. *Psychological Science in the Public Interest, 14*(1), 4–58. Abstract and summaries read | Of ten techniques, only **practice testing** and **distributed practice** were rated high utility; interleaving was moderate; rereading and highlighting were low. So every module ends with a quiz, and quizzes come back to earlier modules |
| ◻ Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. *Psychological Bulletin, 132*(3), 354–380. doi:10.1037/0033-2909.132.3.354. Abstract read | 839 assessments in 317 experiments: spacing study over time beats massing it. So each module quiz includes review questions from earlier modules |
| ◻ Brunmair, M., & Richter, T. (2019). Similarity matters: A meta-analysis of interleaved learning and its moderators. *Psychological Bulletin, 145*. PMID 31556629. Abstract read | 59 studies: interleaving helps overall (g = 0.42), most when categories are similar and easy to confuse, and it can hurt for expository texts and word learning. So we interleave **quiz questions** that tell similar things apart (TCP vs UDP), not the order of readings or videos |
| ◻ Yang et al. (2021) and Wisniewski, Zierer & Hattie (2020), already in SPEC → Design foundations | Quizzing helps (g ≈ 0.50), more with corrective feedback; feedback helps more the more information it carries. So every option in a quiz explains why it is right or wrong |
| ◻ Luiten, J., Ames, W., & Ackerman, G. (1980). A meta-analysis of the effects of advance organizers on learning and retention. *American Educational Research Journal, 17*(2), 211–218. Abstract and citing reviews read (2026-12-03); effect sizes not seen | Across 135 studies, organizers given before instruction helped both learning and retention. Backs rule 1's broad-first order at every level, including a specialization's first course. We claim only a positive effect, not its size |
| ◻ Mayer, R. E., Mathias, A., & Wetzell, K. (2002). Fostering understanding of multimedia messages through pre-training: Evidence for a two-stage theory of mental model construction. *Journal of Experimental Psychology: Applied, 8*(3), 147–154. Abstract read (2026-12-03) | Learners taught the names and behaviour of a system's parts before the full explanation did better on transfer in all three experiments. So a broad first module (or first course) names the parts later ones explain, and key-term scenes come before demonstrations |
| ◻ Moore, S., Nguyen, H. A., Chen, T., & Stamper, J. (2023). Assessing the quality of multiple-choice questions using GPT-4 and rule-based methods. *EC-TEL 2023*. arXiv:2307.08161. Abstract read (2026-12-03) | Against 19 item-writing flaws in 200 questions, rule-based checks found about 91% of the flaws human raters found, GPT-4 about 79%. So item-writing flaws that code can see are validator checks, and the model critic judges only what code can't |
| ◻ Huang, J., Chen, X., Mishra, S., Zheng, H. S., Yu, A. W., Song, X., & Zhou, D. (2024). Large language models cannot self-correct reasoning yet. *ICLR 2024*. arXiv:2310.01798. Abstract and conclusion read (2026-12-04) | Without external feedback, LLMs struggle to correct their own answers, and sometimes get worse; with valid external feedback, correcting helps. So the module loop doesn't ask a model to keep improving its own work: each round is anchored in something outside it (a rubric, the cited sources, the learner) |
| ◻ Gou, Z., Shao, Z., Gong, Y., Shen, Y., Yang, Y., Duan, N., & Chen, W. (2024). CRITIC: Large language models can self-correct with tool-interactive critiquing. *ICLR 2024*. arXiv:2305.11738. Abstract read (2026-12-04) | Checking an output with external tools (search, code), then revising, improved question answering and other tasks; the loop stops when the check passes or after a fixed number of rounds. So fixes are checked against the cited sources, and the loop has a round limit |
| ◻ Dhuliawala, S., Komeili, M., Xu, J., Raileanu, R., Li, X., Celikyilmaz, A., & Weston, J. (2024). Chain-of-verification reduces hallucination in large language models. *Findings of ACL 2024*. arXiv:2309.11495. Abstract read (2026-12-04) | Drafting short verification questions and answering each one independently, without the draft in view, reduced hallucinations, though not to zero. So the source check turns each claim into a short question answered from the source alone |
| ◻ Panickssery, A., Bowman, S. R., & Feng, S. (2024). LLM evaluators recognize and favor their own generations. arXiv:2404.13076. Abstract read (2026-12-04); a 2026 follow-up (arXiv:2601.22548) finds part of the measured bias is an artifact | A model judging text scores its own output higher than equally good text by others. So every review is a fresh subagent that didn't write what it reviews |
| ◻ Tessmer, M. (1993). *Planning and conducting formative evaluations.* Kogan Page. Read via summaries (George Mason IDKB, course notes) | Formative evaluation runs expert review, then one-to-one tryouts with learners, then small groups and field tests, revising after each. So the critics are the expert review, and the learner's own pass through a module (videos, reading, quiz) is the one-to-one tryout that closes it |
| ◻ Barbieri et al. (2023), already in SPEC | Worked examples beat unaided problem solving. Readings carry the worked example in full, at the learner's own pace |
| ◻ Coursera's on-demand course structure, as quoted by Technion's MOOC guide, <https://mooctech.net.technion.ac.il/resources/mooc-structure/>. Read 2026-12-05; a secondary quotation of Coursera's partner material | A **lesson** "should take a learner around 30 minutes": 1–2 objectives, several videos, optional readings, closed by a quiz. A **module** is a group of lessons whose length follows "natural divisions in the content", most with 2–3 lessons and 1–2 hours of work, ending with a review quiz. This is practice, not an experiment: it sets our sizes as **defaults** |
| ✅ Coursera (n.d.). How to integrate mastery learning into course design. <https://blog.coursera.org/how-to-integrate-mastery-learning-into-course-design>. Read 2026-12-05 | Recommends "at least one practice question for each instructional item", in videos or in a practice quiz at the end of each lesson, with feedback on every option, and a graded assessment at the end of each week |
| ✅ Five Coursera course pages, module listings read 2026-12-05: Google Data Analytics (course 1), Google UX Design (course 1), Meta Front-End Developer (course 1), DeepLearning.AI/Stanford Machine Learning (course 1), Learning How to Learn | Modules of 2–16 hours with 3–20 videos each. Video lengths vary (1–16 min; Google's mostly 4–6). Google and Meta give about as many readings as videos, spread through the module, not one at the end. Every course puts a practice quiz ("Test your knowledge on…", "Knowledge Check", "Practice quiz") after each topic, 2–4 per module. Module sizes vary within one course |
| ◻ Szpunar, K. K., Khan, N. Y., & Schacter, D. L. (2013). Interpolated memory tests reduce mind wandering and improve learning of online lectures. *PNAS, 110*(16), 6313–6317. doi:10.1073/pnas.1221764110. Abstract read, and Brame (2016)'s account of the method | Tests between short segments of a video lecture reduced mind wandering, increased note-taking, improved learning and reduced anxiety about the final test. So a lesson ends with a short check, not only the module |
| ◻ Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning. *Psychological Science, 17*(3), 249–255. doi:10.1111/j.1467-9280.2006.01693.x. Abstract read | Restudying won on a test 5 minutes later; testing won after 2 days and after a week. Checks are for retention, not for the score on the spot |
| ◻ Chan, J. C. K., Meissner, C. A., & Davis, S. D. (2018). Retrieval potentiates new learning: A theoretical and meta-analytic review. *Psychological Bulletin, 144*(11), 1111–1146. doi:10.1037/bul0000166. Abstract read; effect size not seen | Testing reliably helps learning of *new* material that follows it, though several factors decide whether it helps or hurts. So a check before the next lesson can help that lesson; we claim no size |
| ◻ Leahy, W., & Sweller, J. (2011). Cognitive load theory, modality of presentation and the transient information effect. *Applied Cognitive Psychology, 25*(6), 943–951. doi:10.1002/acp.1787. Abstract read | With long spoken text, written text beside the diagram did better than narration; shortening the text brought narration's advantage back. So long or detailed material (numbers, a worked calculation, text samples, reference) goes in a reading, and videos stay short |
| ◻ Noetel, M., Griffith, S., Delaney, O., Sanders, T., Parker, P., del Pozo Cruz, B., & Lonsdale, C. (2021). Video improves learning in higher education: A systematic review. *Review of Educational Research, 91*(2), 204–236. doi:10.3102/0034654321990713. Abstract read | 105 randomized trials: replacing other teaching with video helped a little (g = 0.28); adding video to it helped a lot (g = 0.80). So videos and readings are mixed, each where it fits, rather than everything becoming a video |
| ✅ Anthropic (2025). Effective context engineering for AI agents, <https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents>. Read in full 2026-12-21 | "Context rot": as the context grows, the model's recall from it decreases, gradually rather than at a cliff. Sub-agents with clean context windows handle focused tasks and return a condensed summary; Anthropic reports a substantial improvement over single-agent systems on complex research tasks (no figure given). So each level of a course is planned by a fresh agent that sees only its own part (rule 17). This is an engineering source, not learning research: it governs how Claude plans, not what the learner gets |
| ◻ Elaboration theory, EduTech Wiki (summarising Reigeluth 1999), <https://edutechwiki.unige.ch/en/Elaboration_theory>. Read 2026-12-05 | Episodes "need not be of equal size", and the number of elaborations follows the content. So the number of videos and readings in a lesson is decided per objective, not by a template |
| ◻ Merrill (2007); Freeman et al. (2014); Kester et al. (2001); Koedinger et al. (2015); Sinha & Kapur (2021); Google IT Support certificate. Full references, how much of each was read and what is only our judgement: [course-shape.md](course-shape.md#design-foundations) | Rules 22–25: simplest whole task first, few new parts at a time, theory just before it's used, something to do in every module |

## Rules

Each rule cites the row above it comes from. Defaults without a source are marked **default** and can be tuned.

1. **Epitome first** (Reigeluth & Stein; 4C/ID). *(Changed 2026-12-29, T83: it no longer makes every course's module 1 teach the whole subject; the shape decides how a course opens, rule 22.)* A module's first item teaches that module's whole mechanism at its simplest, concrete version. A first item that only lists what's coming fails review. Naming the parts first helps (Mayer et al.; Luiten et al.) on three conditions: the epitome *teaches* the mechanism rather than surveying topics, it links something familiar to the new (rule 3), and learners who already know it skip it (rule 6; Kalyuga et al.).
    - **One exception, the basics lesson** (T54, the user's choice, 2026-12-23), in `fields` and `mixed` courses and those with no `shape`; a `chain` doesn't need it, since its module 1 opens with its own overview: a course's first module may put one lesson before its overview, on what the subject's main tool is and the problem it solves (pre-training: Mayer, SPEC). It's for `none` and `some` learners, never an `expert`, and the overview then opens lesson 2. Added after the containers course's overview used Docker without saying what it was.
    - **The learner uses the main tool before the course looks inside it** (Merrill: demonstration, then application; 4C/ID: the simplest whole task first). Added 2026-12-29, T73, after the containers course's first exercise with Docker was finding a container's namespaces, in module 2. When the main tool is one the learner can run and their `goal` is `use` or `in-depth`, the basics lesson (in a `chain`, module 1 itself) also shows its first everyday use and ends with a practice doing it: its "hello world", then something they can see working, then the few commands that look at it, stop it and remove it. That needs an objective they do ("Run…"), beside or instead of the one that explains, within the 6 a module may have.
2. **Zoom in, then out** (Reigeluth & Stein; Merrill's integration, already in SPEC). Each deep-dive item opens by placing its part in the module's overview ("this is the DNS box from the overview") and ends by putting it back. The overview is its own module's, not module 1's (T83). This uses the existing `activation` and `integration` roles; no new scene type.
3. **Anchor on the familiar** (Ausubel 1960). The overview uses an everyday example the intake shows the learner knows, or the course's thread once the learner has met it (rule 23).
4. **Design backwards** (Wiggins & McTighe; Biggs). Claude drafts the outline in this order: course outcomes → module objectives → quiz questions → items. Every question names one objective; every objective has at least one question; every item names the objectives it teaches. The course validator checks all three.
5. **Objectives use revised-Bloom verbs** (Anderson & Krathwohl, already in SPEC). **Default:** 3–5 outcomes per course, 2–6 objectives per module (rule 16).
6. **Find out what the learner knows** (Ausubel 1968; Kalyuga et al.; Dunning et al.).
   - The intake extends the MVP's two questions (`prior`, `goal`) with two more: how much time they have, and what they'll use it for.
   - At the course level, `goal` has a third option, `in-depth`: every objective gets its mistakes and variations, and videos may run to the 6:00 cap (Anderson & Krathwohl: in-depth objectives reach analyze and evaluate). Added 2026-12-21, ADR 0017.
   - An optional diagnostic pre-quiz follows: **default** 5–8 questions spread across the planned modules, asked in chat so Claude reads the answers.
   - A module whose pre-quiz questions are all answered correctly is marked "review only": its overview item is dropped and its videos use the expert profile.
   - Self-rating alone never drops a module.
7. **Pretest before teaching** (Richland et al.). The pre-quiz is offered to every learner, including beginners, and says up front that getting answers wrong is expected and useful.
8. **Every lesson ends with a check, and every module with a quiz** (Dunlosky et al.; Yang et al.; Szpunar et al.; Roediger & Karpicke; Chan et al.; Coursera). **Default:** a check has 3–5 questions on what the module has taught so far; the last lesson may leave its check to the module quiz, which follows straight after. The module quiz has 5–10 questions. Each option has its own feedback explaining why it is right or wrong (Wisniewski et al.).
9. **Quizzes look back** (Cepeda et al.). From module 2 on, **default** about one in four questions comes from earlier modules.
10. **Interleave only the look-alikes** (Brunmair & Richter). Questions that tell similar concepts apart are mixed, not grouped by topic. Videos and readings keep their simple-to-complex order.
11. **Readings are the learner-paced layer** (Barbieri et al.; Leahy & Sweller; Noetel et al.; SPEC Open Question 4 on system-paced video). Video is the default item; a reading is added only when one of these fires (revised 2026-12-21, ADR 0017):
    - **Verbatim material to copy or study:** code longer than a few lines, a full prompt, a payload, a log. The screen allows 12 words, and video can't be copied from.
    - **Reference to come back to:** parameters, limits, a checklist, a comparison table, commands.
    - **A long worked example:** many steps, numbers or a calculation followed at the learner's own pace. A video may show the idea; the reading carries it in full.
    - Steps for the learner to do the task themselves are a practice item, not a reading ([practice.md](practice.md)). A coding practice has triggers of its own ([coding-practice.md](coding-practice.md)).
    - A reading never retells a video (rule 14). Something that moves or builds up stays a video, however hard it is.
12. **Facts are cited everywhere** (SPEC, unchanged). Every item and every quiz explanation that states a fact cites a source from the course's source list. Sources must be public URLs.
13. **The learner approves the plan at two levels** before anything below it is generated (revised 2026-12-21, ADR 0017):
    - **The course outline:** the modules with their themes, objectives, placement and rough hours, and the core path when the subject needs more time than the learner gave.
    - **Each module's lesson plan,** before that module is built: its lessons, their videos and readings, the minutes and the number of videos. Generating a module can cost money (one TTS run per video), so Claude says the number of videos before starting.
14. **Review the teaching, not only the frames** (Haladyna et al. in [quiz.md](quiz.md); Moore et al.; rules 1–11). The video critic sees frames; nothing else checked whether the course teaches well (the internet course's quizzes put the right answer longest in 17 of 36 questions). Two text-only passes, each a fresh subagent with the brief in `skills/visually-learn-course/references/teaching-critic.md`:
    - **Outline review**, after `validate-course.ts` passes and before the pre-quiz: does the shape fit (swap two neighbouring modules: a `chain` breaks, `fields` doesn't); does any module use an idea taught later; can you say in a sentence why each follows the one before; does every module of a `use` or `in-depth` course have something to do; does the thread reach every module, each `problem` solved by the next (rules 22–24); does every outcome reach an objective and the final quiz; do objective verbs fit the learner's goal.
    - **Module review**, after the reading and quiz validate and before their pages are built: does each question test its objective at its level and avoid repeating a question the learner has already met, in this module or an earlier one (`module.ts questions` lists them, T70; the writer runs it before each practice's `explain`, check and quiz too, T74); are distractors real misconceptions; does the reading add to the narration rather than retell it; does each deep dive place its part in the overview and put it back.
    - Item-writing flaws code can see are validator checks (Moore et al.): see quiz.md's validator list. Findings left open go to the module's `review.md`.
15. **A module review is a bounded loop, anchored outside the writer** (Huang et al.; Gou et al.; Dhuliawala et al.; Panickssery et al.; Tessmer). Added 2026-12-04 after module 1's review proposed a fix with a wrong fact (a 403 case that was really a 401), and no one checked it. In order:
    1. **Code checks:** `module.ts check` until it prints `OK`.
    2. **Teaching review** (rule 14), a fresh subagent.
    3. **Source check**, a fresh subagent: every factual claim the fixes add or change, and every claim the module states in more than one item, becomes a short yes/no question answered from its cited page alone. A claim the source doesn't support, or two items that disagree, fails.
    4. **Fix**, then a **second look at the changed items only**: the code checks again, and the teaching review's checks on those items. At most two rounds; whatever is still open goes to `review.md`, with why.
    5. **Learner tryout:** the learner watches, reads and takes the quiz; an objective under 80% points back at the items that teach it. The module is done after this, not after the critics.
16. **Size the course to the subject, and lessons to the content** (Coursera; the five course listings; Leahy & Sweller; Noetel et al.; elaboration theory). Added 2026-12-05; revised 2026-12-21 (ADR 0017), after the AI Engineering course came out with one video and one reading in nearly every lesson, about 50 minutes of video in an 8-hour course.
    - **The subject sets the course's size.** The course level first maps the foundations the learner's `purpose` needs and which depend on which (elaboration theory: analyze the supporting and prerequisite content; simple to complex). That map sets the number of modules, with no fixed cap. A module's lessons follow its theme, as many as it needs ("episodes need not be of equal size").
    - **Hours set the pace, not the size.** When the map needs more time than `hours`, the outline says so and marks a core path; the learner chooses at approval.
    - **A lesson is about 30 minutes, on 1–2 objectives** (Coursera's default), and holds several short videos, each on one idea, rather than one video for the lesson. For each objective, in order: the concept, an example worked through, and for `use` and `in-depth` the common mistakes and variations. A `some` or `expert` learner skips the concept where the pre-quiz shows it's known (Kalyuga et al.).
    - **Videos are the default** (Noetel et al.: adding video to other teaching helped most). Readings follow rule 11's triggers.
    - **Videos run as long as their idea needs**, within the video spec's limits (6:00 cap).
17. **Plan each level on its own** (Anthropic, context engineering; elaboration theory). Added 2026-12-21, ADR 0017. The course, each module, each lesson and each item is planned by a fresh agent in its own run, which sees only its parent's plan, the objectives of what came before it and of the next part, and its own research:
    - **Course:** the foundations map, modules (theme, order, objectives, rough hours) and outcomes. No lessons.
    - **Module:** its own research on its theme, then its lessons. It may propose a missing foundation in its plan; the learner approves it (rule 13).
    - **Lesson:** its items, objective by objective (rule 16).
    - **Item:** one video, reading, practice or quiz, as now.
    - `course.json` is the hand-off. A level changes only its own part.

18. **Introduce the course and every module in plain words, in writing** (Ausubel 1960; Luiten et al.). Added 2026-12-23, T52, after the containers course opened straight into its subject: the learner couldn't tell what Docker was, or what each module was for. Introductions orient and items teach, so an introduction is never an item, and rule 1 still holds for items.
    - **The course page starts with "Start here":** the problem the subject solves, what its main tools are, the example the course follows, what to know first, and how the course works. Then the modules, grouped into a map of a few named parts, each module with a one-sentence summary, built or not.
    - **Each module page starts with its problem** and what the learner will be able to do about it, then what they need and which module taught it.
    - **Written for someone who knows none of the course's terms:** a term is used only if the sentence says what it is, or an earlier module taught it.
    - **Length, default:** a `summary` has at most 25 words and a `why` at most 80. The course's `why` cites sources for what it says about the subject (rule 12); a module's says what the learner will do, so it states no facts to cite.
    - **One welcome video for the course** (T53, the user's choice): 2–3 minutes at the top of "Start here", following the course's example (its thread, rule 23) through each part of the map. In a `chain` this is where the learner gets the whole picture (rule 22). It uses the storyboard's `welcome` format (SPEC), lives in `00-welcome/`, and isn't counted in the progress. The page works without it.
    - Written introductions were chosen over a video per module (the user's choice): it's read in seconds, easy to come back to, and the module's overview video already opens it.
19. **Every module has a glossary** (pre-training: Mayer, SPEC; Luiten et al.). Added 2026-12-23, T54, at the user's request. It's a page at the top of the module's sidebar, before the lessons, with each word the module introduces in plain words and a link to the video or reading that teaches it.
    - **Grouped by lesson, in the order they're taught,** so a beginner meets a few words at a time. It's for looking back, not for memorising first.
    - **Default:** at most 30 words a term, with no glossary word used before it's explained in the same entry or an earlier one. Each term cites a source (rule 12).
    - It lives in `course.json` as the module's `glossary`, isn't an item, and doesn't count in the progress. Older modules without one build unchanged.
20. **No word before it's taught, and no deeper than the module needs** (pre-training: Mayer; coherence, SPEC; elaboration theory, rule 1). Added 2026-12-23, T55, after the containers course's readings used image layers, digests and Kubernetes internals before the items that teach them.
    - **An item uses only what earlier items taught,** or explains the word in the same sentence. That covers readings, checks, quizzes, worked examples and check-yourself questions. `module.ts check` notes a reading or quiz that uses a glossary word taught later; whether it's explained there is judged in review.
    - **A detail that a later item or module teaches stays there.** A reading adds the full code, a comparison or a worked case at this item's level, not the next level down. In a course's first module, internals, limits and rare options are left out unless an objective names them.
    - **Code matches the videos:** the same file, names and commands.
    - **Commands and their output count too** (T74): a word or symbol in them that the learner hasn't met is explained in one phrase or left out (SPEC, "No unexplained word in a command or its output").
21. **One Setup page for the course's tools** (4C/ID: how-to information is given just in time). Added 2026-12-24, T68, at the user's request: the practices only checked that a tool was there, and never showed how to install it. The page is written, not a video: the learner copies commands from it, and install steps change. Guides for every system and pictures added the same day, at the user's request.
    - **Each tool says** what it's for and the module that first needs it, then has a guide per system: a clear link to the official place to get it, how to install it, a command or two that prove it works, with what they should see, and what to do about the problems they're likely to meet.
    - **Only when needed:** a tool joins the page when the first module that uses it is built, never all on day one.
    - **Windows, Mac and Linux, always, from the most used to the least:** Windows, Mac, Ubuntu, Debian, Arch-based, then others (the user's choice, 2026-12-24). Every guide starts closed (the user's choice): the page is written ahead and can't know who's reading it. The course asks for the learner's own system (`learner.system`), so that it always has a guide. `other` links to the official guide for any system left out.
    - **Windows and Mac guides are for people who don't use a terminal much** (the user's choice). They show a picture wherever there's something to find and click, and say how to open a terminal before the first command.
    - **A picture shows the whole page, with a box around what to click** (signaling and spatial contiguity: Mayer, SPEC), so the learner recognises the site and sees where on it to look. `scripts/shots.ts` takes it from the live page, as that system's browser sees it, and finds the link or button by its text; when that text is gone, it fails instead of marking the wrong place. For an installer's own screens, it uses the official docs' pictures where they have them, with a box set by hand. The step names the button too. A command is text to copy, never a picture.
    - **Credit every picture:** its page, owner, licence and date are under it. Installer pictures come only from pages with an open licence. A download page without one may be shown in a learner's own course, which stays on their computer, but not in one that's committed or published.
    - **Safe and cited:** practice.md rule 9 holds. Every install step and fix cites an official page, and a step that gives a program more power over the computer says so, with the safer choice.
    - **Tried for real where possible:** the author runs the check commands on their own system, and says in the report which guides and steps they couldn't try.
    - It lives in `course.json` as `setup`, isn't an item, and doesn't count in the progress. Older courses without one build unchanged.
22. **The subject chooses the course's shape:** `chain`, `fields` or `mixed`, from whether the learner can do each topic without the others. Rules 22–26 were added 2026-12-29 (T83, T84, approved by the user), after a learner found the containers course's module 1 "a big jump". They're set out, with their evidence and the procedure for deciding, in [course-shape.md](course-shape.md).
23. **One thread runs through the course:** an app that grows by a milestone each module, or one example followed throughout.
24. **Every module has the same frame:** it opens with the problem the last one left, teaches each idea just before it's used, and ends with something that works and a new problem.
25. **Show the choice, and how sure we are:** the outline gives the shape, why, and the best alternative; it says what is research and what is judgement, and doesn't call an idea better because the learner suggested it.
26. **One Commands page for the course,** grouped by task, for looking up and not for learning.

## How it works

```
1. INTAKE         4 questions in chat → learner profile
2. PRE-QUIZ       optional, in chat; Claude scores it → per-module placement
3. RESEARCH       Claude finds and reads sources for the whole subject
4. OUTLINE        course.json: foundations map → modules, no lessons (rules 4, 16, 17) → validate-course.ts
5. APPROVAL       Claude shows outline.md (modules, objectives, rough hours, core path, sources); learner approves or asks for changes, loop to 4
6. MODULE PLAN    a fresh agent researches the module's theme and plans its lessons; a fresh agent per lesson plans its items; the learner approves the module's plan (rule 13)
6b. MODULE        for each lesson, then the module quiz; within a lesson, for each item in order:
                    video   → the existing pipeline, given the module's overview and the item's objectives
                    reading → reading.json → validate → reading.html (reading.md)
                    quiz    → quiz.json → validate → quiz.html
7. NEXT MODULE    only when the learner asks; one module per run
```

Output:

```
vla-out/<course-slug>/
  course.json            the approved outline
  outline.md             the same, for reading
  learner.json           intake answers and pre-quiz placement
  01-<module-slug>/
    01-<lesson-slug>/
      01-<item-slug>/    storyboard.json, video.mp4, video.srt, sources.md (unchanged pipeline)
      02-<item-slug>/    reading.json, reading.html
      03-check/          quiz.json, quiz.html (the lesson's check)
    02-<lesson-slug>/    …
    03-quiz/             quiz.json, quiz.html (the module quiz, numbered after the lessons)
```

## Formats (by example)

`course.json`. Each item's own file is made from it (see "Module" below), reusing the storyboard's `lesson` block shape, which ADR 0001 kept free of video-specific fields for exactly this. The zod schema lives in `renderer/src/course.ts`, importing the storyboard's `Learner` rather than copying it.

```json
{
  "title": "How the internet works",
  "learner": { "prior": "some", "goal": "use", "hours": 4, "purpose": "debug web apps" },
  "outcomes": [
    { "id": "o1", "text": "Explain how a request travels from a browser to a server and back" }
  ],
  "sources": [
    { "id": "s1", "title": "RFC 1034, Domain names: concepts and facilities", "url": "https://www.rfc-editor.org/rfc/rfc1034" }
  ],
  "modules": [
    {
      "id": "m1",
      "title": "One request, end to end",
      "objectives": [
        { "id": "m1-a", "text": "Describe the steps of loading a web page", "outcome": "o1" },
        { "id": "m1-b", "text": "Explain how DNS finds a server's address", "outcome": "o1" }
      ],
      "placement": "teach",
      "lessons": [
        {
          "id": "the-trip",
          "title": "The whole trip",
          "items": [
            { "id": "overview", "kind": "video", "role": "epitome", "title": "One web request, end to end", "objectives": ["m1-a"] },
            { "id": "check", "kind": "quiz", "title": "Check: the whole trip", "objectives": ["m1-a"] }
          ]
        },
        {
          "id": "finding-the-server",
          "title": "Finding the server",
          "items": [
            { "id": "dns", "kind": "video", "title": "How DNS finds a server", "objectives": ["m1-b"] },
            { "id": "dns-reading", "kind": "reading", "title": "Following a DNS lookup step by step", "objectives": ["m1-b"] }
          ]
        }
      ],
      "quiz": { "id": "quiz", "title": "Quiz: one request, end to end", "objectives": ["m1-a", "m1-b"] }
    }
  ]
}
```

`quiz.json`: see [quiz.md](quiz.md), which replaces the earlier sketch here. A quiz is self-contained (its own objectives and sources) so its page works alone, and it allows only question types code can mark: `single`, `multiple`, `number` and `exact`.

`quiz.html` is generated from `quiz.json` by a new script. It is one self-contained page: no server, no network, no new dependency.
- The learner answers everything and presses Submit. The page marks each answer, shows each option's `why` and its sources, and shows the score per objective, so the learner knows what to revisit.
- **Retry** shuffles question and option order.
- Accessibility: native form controls with labels, keyboard only works, results announced to screen readers, and colour never the only signal (WCAG 2.2 SC 1.4.1, already in SPEC).
- **Known limit:** the answer key is in the page source. That's fine for self-study and not suitable for graded exams.

`reading.json`: see [reading.md](reading.md). Prose as data with figures taken from the module's storyboards or drawn for the reading, turned into one offline `reading.html` that shares the quiz page's shell.

## Testing strategy

- **Unit tests (`node --test`):** `validate-course.ts` fails one fixture per rule it checks: an objective with no question, a question naming an unknown objective, a module whose first item isn't an epitome, a module quiz from module 2 on with no review question, and a source that isn't a public URL.
- **Quiz marking:** the marking function is plain TypeScript shared by the page and a test, with one test per question type, including the numeric tolerance and accepted short-answer forms.
- **Teaching review:** run the outline and module briefs (rule 14) on the internet course from T28h and record what they find, as T19d did for the video critic.
- **Human review, the real bar:** one module on one topic. A cold learner takes the pre-quiz, works through the module, then takes the module quiz. They should score at least 70% (**default**) and say the overview helped them place the later items.

## Boundaries

- **Always:** get outline approval before generating; say the number of videos (TTS cost) before a module run; cite every fact, including quiz feedback.
- **Ask first:** the `course.json` and `quiz.json` formats (this spec) and any later change to them; a web server or any way of sending quiz results anywhere; LMS export formats.
- **Never:** collect learner data outside `vla-out/`; send quiz answers or the learner profile to an external service; mark free text with code.

## Success criteria

1. `/visually-learn-course <topic>` runs intake, optional pre-quiz, research and outline, and stops for approval with `outline.md` shown.
2. After approval, one module is planned, approved and generated: as many lessons as its theme needs, the first opening with the overview, each made of the videos and readings its objectives need and closed by a check, then the module quiz, all in the folder layout above.
3. `validate-course.ts` passes on the result, and each rule it checks has a failing-fixture test.
4. `quiz.html` works offline, marks all four question types correctly, and shows feedback and sources for every option.
5. An "expert" learner who answers a module's pre-quiz questions correctly gets that module as review only, with no overview item.
6. Human review as in the testing strategy.

## Open questions

1. **Progress across sessions.** The quiz page can't report a score back to Claude without a server. For now the learner can paste their score into chat. [quiz.md](quiz.md) adds a **Copy results** button that copies a plain-text summary for pasting. Cross-session tracking beyond that is still open.
2. **Specializations.** A list of courses with prerequisites. Left out until one course works.
3. **Reusing the overview picture.** Rule 2 would be clearest if a deep-dive video could reuse the overview video's drawing (`drawing.from` across storyboards). That's a schema change; undecided.
4. **Reading format.** **Resolved 2026-12-03** in [reading.md](reading.md): `reading.json` → an offline HTML page with figures from the module's videos.
5. **Length of a module.** **Resolved 2026-12-05** (rule 16, ADR 0016): no experiment sets one, so we follow Coursera's practice as a default. A lesson is about 30 minutes. **Revised 2026-12-21** (ADR 0017): a module's length follows its theme, not a count.
6. **Coursera's own guidance.** The user's model is Coursera's course → module → lesson → item structure. We follow it in shape, and since 2026-12-05 in its default sizes too (rule 16), which no experiment sets. Rules about learning itself still cite research.

## Module

**Built third** (T28e–f). A module is a section of `course.json`; a module run generates its items in order from an outline holding one module.
- Rules 1, 2, 4, 5, 8 and 11–13 apply. Rules 6, 7, 9 and 10 need more than one module, so they wait for the course level.

### The outline (T28e; lessons added 2026-12-05, ADR 0016)

A module in `course.json` is checked by `scripts/validate-course.ts`. A module has `lessons`, each with its `items` in the order the learner takes them, then the module `quiz`.

- **Item fields:** `id`, `kind` (`video`, `reading`, `practice` or `quiz`), `title`, `objectives`, and for videos and readings a `role`: `epitome` or `elaboration` (the default). A practice may have `shownIn`, the id of the video or reading before it that shows its task (T64), and `tools`, the ids of the Setup page's tools it uses (rule 21): its page then links to them. A quiz inside a lesson is that lesson's **check**.
- **Lesson fields:** `id`, `title`, `items`. **Module quiz:** `id`, `title`, `objectives`.
- **Planned in two runs** (rule 17, ADR 0017): the course plan gives a module its `id`, `title`, `objectives`, `placement`, rough `hours` and, when the subject needs more time than the learner has, `core: true` on the core path. The module's own run adds `lessons` and `quiz`, together. Until then the module is *not planned*: the validator checks its objectives and hours only, and `module.ts init` refuses it.
- **Titles:** an item's title becomes its storyboard's `lesson.topic` or its reading's title. A video title has at most 9 words, the intro card's cap (ADR 0012).
- **Order** (rules 1, 8 and 16):
  - In a `teach` module, the first item of the first lesson is the module's one `epitome` item, a video or a reading.
  - A `review` module has no epitome (rule 6).
  - Elaborations follow, simple to complex (*judged*).
  - A lesson ends with its check, and has no other quiz. The last lesson may leave its check out, since the module quiz follows.
- **Size (defaults, rules 5 and 16):** 2–6 objectives per module, and at least 2 lessons. A lesson teaches 1–2 objectives and has at least one video or reading. A `review` module, having dropped its overview, may have 1 lesson; a lesson left with nothing to teach is dropped. The validator fails a module outside these.
- **Alignment** (rule 4):
  - Every module objective is taught by at least one video or reading. A practice item doesn't count: it names only objectives a video or reading earlier in the module teaches ([practice.md](practice.md) rule 2), and at least one of them asks for more than explaining.
  - A check names every objective its lesson teaches, and only objectives taught so far in the module.
  - Every module objective is listed on the module quiz, and the quiz lists only the module's own objectives. Questions from earlier modules are marked `review` inside `quiz.json` (rule 9), not here.
  - Items name only their own module's objectives.
  - Every objective names an existing outcome, and every outcome is served by at least one objective.
- **Ids and sources:** module, objective, outcome and source ids are kebab-case and unique across the course. Lesson ids are unique within their module, and so are item ids, the module quiz's included. Sources are `https://` URLs (rule 12).
- **Learner:** the storyboard's `Learner` (`prior`, `goal`), imported, plus optional `hours` and `purpose` from the intake, which become required at the course level (T28g), and `system`, which every tool then has a guide for (rule 21).

### How each item gets its context (T28f)

The module run makes each item's own file from the outline, so the item formats don't change:

| Item | Gets from the outline |
|---|---|
| Video | `storyboard.json`'s `lesson`: `topic` = item title; `learner` = the course's `prior` and `goal`, or `prior: "expert"` in a `review` module; `objectives` = the item's objective texts; `sources` = the course sources it cites. An elaboration's activation scene names its part of the overview (rule 2) |
| Reading | `reading.json`'s `title`, `learner` and `objectives` likewise; `fits.href` points to the epitome item; figures may come from any video storyboard in the same module (`../NN-item/storyboard.json` in the same lesson, `../../NN-lesson/NN-item/storyboard.json` in another) |
| Practice | `practice.json`'s `title`, `learner` and `objectives` likewise; `fits.href` points to the item its `shownIn` names; no `shownIn`, no `fits` |
| Check | `quiz.json`'s `objectives` (the check's), each with `revisit` links to the items in this module that teach it and come before the check. No earlier modules: checks don't look back |
| Module quiz | `quiz.json`'s `objectives` (the module's), each with `revisit` links to the items that teach it, plus earlier modules' objectives for review questions (rule 9) |

The folders are `NN-<module-id>/NN-<lesson-id>/NN-<item-id>/`, numbered in order, and the module quiz's is `NN-<module-id>/NN-<quiz-id>/`, numbered after the lessons. A module also gets an `index.html`, and each video a `video.html` (see "Pages" below). `module.ts check` also holds a check to 3–5 questions with no review questions (rule 8).

## Course

**Built fourth** (T28g–h). Adds what only exists across modules: the intake and pre-quiz (rules 6–7), review questions from earlier modules (rule 9), interleaving look-alikes (rule 10), outline approval for the whole course (rule 13) and a cumulative final quiz.

A course is the same `course.json` with as many modules as its foundations need (rule 16). Every Module rule above still applies to each module. Modules are built one per run, in order, when the learner asks for the next one.

### Intake (T28g)

Four questions in one AskUserQuestion call (rule 6). They fill `course.json`'s `learner`, and all four are required once a course has more than one module:

| Question | Field | What it changes |
|---|---|---|
| How much do you know already? | `prior`: `none`, `some`, `expert` | Every item's learner profile, as in the MVP |
| Do you want the gist, to use it, or to know it in depth? | `goal`: `gist`, `use`, `in-depth` | Video length, outcome verbs (understand, apply, analyze) and whether every objective gets its mistakes and variations (rule 16) |
| How much time do you have, in total? | `hours` | The pace, not the size (rule 16): when the subject needs more, the outline marks a core path that fits |
| What will you use it for? | `purpose`, free text | The everyday example the overview anchors on (rule 3), and which parts the outline zooms into |

### Pre-quiz and placement (T28g)

Offered to every learner, beginners included, with a line saying wrong answers are expected and help (rules 6–7).

- **When:** after research and a draft outline, so the questions can follow the planned modules. Before approval, so placement shows in the outline the learner approves.
- **Format:** `prequiz.json` in the course folder, in the quiz format ([quiz.md](quiz.md)). Every question is `single` and names a module objective. Each has an "I don't know yet" option, which counts as wrong; it saves guessing.
- **How it's asked:** in chat, one AskUserQuestion call per four questions, so Claude sees the answers. Claude writes them to `learner.json`.
- **Size (default):** two questions per module that could be reviewed, 4–8 in all. Two, because one correct guess among three options would mark a module as known a third of the time.
- **Placement:** `scripts/placement.ts` marks the answers with the quiz marking function and sets each module's `placement`. A module is `review` only when every one of its questions is right (rule 6). Self-rating never changes placement.
- **The first module always stays `teach`.** It's the course's overview (rule 1); a learner who knows it all gets a short version anyway, because their `prior` is `expert`.
- **The learner can override** any placement at approval.

### The outline across modules (T28g)

`validate-course.ts` adds these checks when there's more than one module:

- At least 2 modules, with no upper cap (rule 16), and 3–5 outcomes (rule 5).
- A module's `lessons` are optional until the module is planned (rule 17); once present, every Module rule applies.
- `hours` and `purpose` are set.
- Module 1 is `teach`. The order is judged against the course's shape (rules 22–24, *judged*); a course with a `thread` of kind `app` has a milestone in every module ([course-shape.md](course-shape.md#format)).
- Every outcome is served by objectives in at least one module (already checked).

### Quizzes look back (T28g)

From module 2 on, each module quiz mixes in questions on earlier modules (rule 9).

- `module.ts init` adds the earlier modules' objectives to `quiz.json`, each with `revisit` links into those modules (`../../01-<module>/NN-<item>/…`). The writer uses the ones it needs.
- A question on an earlier objective is marked `"review": true`.
- **Default:** 20–40% of a quiz's questions are review questions, so about one in four.
- **Look-alikes are interleaved** (rule 10). When two objectives are easy to confuse (TCP vs UDP), their questions alternate instead of sitting in topic blocks. This is *judged*; the page already shuffles on retry.
- **`module.ts index` checks** the built quiz: non-review questions name this module's objectives, review questions name an earlier module's, and the review share is in range. It refuses to write the index otherwise.

### The final quiz (T28g)

A course ends with one cumulative quiz, `NN-final/quiz.json` after the last module (rule 8, Dunlosky's practice testing).

- **Default:** 10–15 questions, at least one per module, naming module objectives. Look-alikes interleaved.
- `revisit` links point into each module.
- It's built when the learner finishes the last module, like a module.

### Approval and the course page (T28g)

- **`outline.md`:** written by `scripts/outline.ts` from `course.json`. It shows each module with its placement, lessons, items, objectives, estimated minutes, the number of videos and narration characters, and the source list. The learner approves it (rule 13).
- **Narration choice at approval:** narrated (costs one ElevenLabs run per video) or a **silent preview**: the same videos rendered muted, with `video.srt` captions timed from the 150 words-a-minute estimate. A silent preview can be narrated later without rewriting the storyboards.
- **Course `index.html`:** see "Pages" below. `module.ts index` rewrites it after each module.
- **`learner.json`:** the intake answers, the pre-quiz answers and the placement. It stays in `vla-out/` (Boundaries).

### Pages (T44)

The course page, the module pages and the video pages share the layout learners know from MOOCs such as Coursera and edX (decided with the user 2026-12-22): a course header, module cards, a module page with a sidebar of modules and lessons as sections, and an item view with the module's items beside the player. Only the structure is borrowed: the look stays the project's own (brand header, colours and type from `scripts/page.ts`). Each page is one offline file under the shared shell's Content-Security-Policy; `module.ts index` writes all three kinds.

- **Course `index.html`:** a header with the title, the course's size (modules, hours, videos) and "What you'll learn" (the outcomes); then one card per module in order: "Module N", title, placement, time, counts by kind and a link, or "not built yet"; the final check last.
- **Module `index.html`:** a sidebar listing the course's modules, this one marked, built ones linked; the main column has "Module N of M", the title, the time by kind, the objectives, then each lesson as a section whose items are rows (a kind icon, the title, the kind and length, "the overview" on the epitome), then the module quiz.
- **Video `video.html`**, beside each `video.mp4`: a sidebar of this module's lessons and items, this one marked; the main column has the title, the lesson number, the player with closed captions (the same cues as `video.srt`, as WebVTT inlined in the page, so they work from a local file), previous and next links, the transcript (each scene's narration) and the sources the video cites.
- **Links:** every item links to its page (`video.html`, `reading.html`, `practice.html`, `quiz.html`), and so do quizzes' `revisit` links.
- Kind icons are Phosphor's (`@iconify-json/ph`, already a dependency). Narrow screens drop the sidebar below the main column.
- **One frame and progress (T47, T48; the user's request 2026-12-22):** every page comes from one shell (the bar, a sidebar of the current module on pages inside a module, then `<main>`), page CSS can't restyle the shared parts, `module.ts index <course.json> all` rebuilds a whole course, and learners see what they've finished (a module bar, a course bar on the course page, check marks). Details: [pages.md](pages.md).
- **The bar (T46, the user's request 2026-12-22):** every page from the shared shell has the same bar across the top, at one width: the lockup, a breadcrumb trail and the theme toggle. In a course the trail is course › module › this page (`<nav aria-label="Breadcrumbs">`, an `<ol>`, separators drawn in CSS, the last link `aria-current="page"`), and the lockup links to the course page; a page outside a course shows the lockup and toggle only. Quiz, reading and practice pages are built before their course page, so `module.ts index` rebuilds them with the bar (T47). On narrow screens the trail moves to its own row and long ancestor names are cut with an ellipsis; the current page's name is never cut.
- **Light and dark (T45, the user's request 2026-12-22):** every page from the shared shell (course, module, video, quiz, reading, practice) has a toggle in the brand header. The learner's pick is kept in `localStorage` and wins over `prefers-color-scheme` on every page; with no pick, the page follows the system. It's a small inline script allowed by hash under the CSP; without JavaScript the button stays hidden and the page follows the system as before.

## Learning from faults (T72)

Added 2026-12-28, at the user's request. How the plugin improves between modules; it's about how courses are made, not a teaching rule, so it cites no research. The reason is a precedent: the learner once saw a picture ahead of the voice, and the `timing` check made from that found 153 cases in 53 of 58 videos.

### The fault log

`faults.jsonl`, beside `course.json`: one JSON object per line, one line per fault, only ever added to. `scripts/faults.ts` holds the format.

| Field | What it holds |
|---|---|
| `module`, `item` | The module's id (or `final`) and the item's id; `-` for the module as a whole |
| `at` | The place: `scene/beat`, a question's id, a step's id; `-` for the item as a whole |
| `type` | One of the types below |
| `by` | Who found it: `validator`, `frames` (looking at stills, lint included), `critic`, `mute-test`, `teaching-review` (second looks included), `source-check` (commands tried for real included), `learner` |
| `check` | The existing check that should have caught it (`timing`, `lint`, `critic`…), or `none`; `unknown` for old counts made by hand |
| `text` | What was wrong, in one short line: at most 160 characters |
| `n` | Only when one line stands for several of the same fault, or for a count made by hand |

**Types**, from what modules 2 and 3 of the containers course recorded, kept few so that counts mean something:

| Type | The fault |
|---|---|
| `mismatch` | The voice names a value, edit or part that the picture doesn't show, or shows wrongly (an arrow that points back) |
| `gives-away` | A picture or wording shows a question's answer |
| `highlight` | The wrong part is lit, or only one of two that belong together |
| `timing` | The picture is ahead of the voice, or behind it |
| `layout` | Overlap, crowding, size, off-centre |
| `repeat` | A question repeats one already asked |
| `question` | Any other fault in a question, its options or its feedback |
| `fact` | Wrong, contradicted elsewhere, or not in its source; a command that doesn't work |
| `wording` | Unclear, or a word used before it's taught |
| `format` | Breaks a format limit: length, number of words, ids, missing fields |
| `other` | None of these. If it grows, the list needs a new type |

- **`faults.ts add <course.json> <module-id|final> <finder>`** reads a batch from standard input, one fault a line: `item | at | type | check | text`. `type x3` sets `n`. A mistake in any line adds nothing, so a batch is never half in. Plain lines, because a reviewer's list is then a few words a fault. Logging and reviewing a module should cost well under 1% of its tokens.
- **`faults.ts summary <course.json> <module-id|final>`** prints a few lines: the reviewers' notes per video (`critic` and `mute-test`) for every logged module up to this one, which is how we judge whether this helps; this module's faults by finder and by type, each with the rate per video in this module and in the earlier ones; the videos with the most faults; what no check covers; and the most common type. That one leaves out faults the validator found, because a check for them already exists.
- It replaces the tables counted by hand in `hand-fixes.md`.

### From a repeated fault to a check

After a module is built, the course skill runs the summary, names the most common type and proposes one change: an automatic check if code can detect the fault, otherwise a clearer instruction. **It never changes the plugin during a course run.** A proposed check is first tried on the videos that already exist, and the user sees what it finds and its false alarms; it's added only once they approve.

### The learner's flags

Every item page has a "Something's off here" button ([pages.md](pages.md), `flags`). The learner pastes their flags into the chat, with the module quiz's results or alone. Claude finds the scene and beat from the time, fixes the fault and logs it with `learner` as the finder.

## Specialization

**Not built this phase.** An ordered list of courses with prerequisites, opening with an overview and ending with a capstone. The overview course is rule 1 one level up, with its three conditions: it teaches the whole field simply rather than surveying the later courses, it anchors on what the learner knows, and a learner whose pre-quiz shows they know it skips it. Its file format waits until one course works end to end (ADR 0013, Consequences).

## Tasks (bottom-up; tracked in [todo.md](../todo.md))

- **T28a** Quiz micro spec, `specs/quiz.md`: question types, feedback, page behaviour and accessibility, in detail.
- **T28b** Quiz: `quiz.json` schema, shared marking function, `scripts/quiz.ts` writing `quiz.html`, with tests. A hand-written quiz for an existing example works offline.
- **T28c** Reading micro spec, `specs/reading.md`.
- **T28d** Reading: format, checks and skill guidance; one reading for an existing example.
- **T28e** Module: `course.json` schema (one module is enough), `validate-course.ts` with failing fixtures for the module rules.
- **T28f** Module run: the skill generates one module (overview video, deep dives, reading, quiz) from an approved module outline. Human review. *Checkpoint.*
- **T28g** Course: intake, pre-quiz, multi-module outline drafted backwards, approval; review questions and interleaving in quizzes.
- **T28h** One course end to end on one topic, with the human review in "Testing strategy". *Checkpoint.*
