# Spec: VisuallyLearnAnything — MVP (video)

Status: **APPROVED** · 2026-11-29

## Objective

A Claude Code plugin that turns "how does X work?" into a short, narrated explainer video (MP4 with captions) whose structure follows published, evidence-based instructional-design research and whose facts come from cited sources.

**User:** someone who is curious or upskilling, wants to understand how one system or process works (e.g. RAG, TLS handshake, garbage collection), and is using Claude Code.

**User story (MVP, the only one):**
> As a learner, I run `/visually-learn how does RAG work`, answer two short questions about what I already know and why I'm asking, and get back a video of up to 6 minutes, an `.srt` caption file and a sources list, all in `./vla-out/<slug>/`.

**Out of scope for the MVP:** readings or other formats, multi-video courses, a web UI, accounts, a content library, interactive or learner-paced players, avatars or on-screen presenters, and languages other than English.

## Design foundations (the "source-driven" part)

Every rule in the rubric below traces back to one of these. ✅ = checked against the source in this session. ◻ = citation confirmed but the full text not yet read.

| Source | What we take from it |
|---|---|
| ✅ Mayer, R. E. (2023). *Research-based principles for designing multimedia instruction.* In Overson et al. (Eds.), *In Their Own Words*, APA Div. 2, pp. 143–. Summarises Mayer (2021), *Multimedia Learning* (3rd ed.) | **13** principles with median effect sizes (d). This is the core of our rubric. |
| ◻ Merrill, M. D. (2002). First principles of instruction. *ETR&D, 50*(3), 43–59. doi:10.1007/BF02505024 | Lesson skeleton: problem-centred → **activation → demonstration → application → integration** |
| ◻ Anderson, L. W., & Krathwohl, D. R. (Eds.) (2001). *A Taxonomy for Learning, Teaching, and Assessing* (revised Bloom) | Learning objectives are written as verb + knowledge. "How X works" sits at **Understand** (explain), or at **Apply** when the learner goes deeper |
| ◻ Guo, P. J., Kim, J., & Rubin, R. (2014). How video production affects student engagement. *L@S '14*. doi:10.1145/2556325.2566239 | Engagement drops sharply after about 6 minutes, so **6:00 is a hard cap** |
| ✅ WCAG 2.2 SC 1.2.2 Captions (Prerecorded), Level A | Captions are required. **Closed** captions (which the viewer can turn off) are allowed under technique G87 |
| ◻ Clark, R. C., & Lyons, C. (2011). *Graphics for Learning* (2nd ed.). Pfeiffer. Read via secondary summaries only | Seven communication functions of graphics: decorative, representational, mnemonic, organizational, relational, transformational, interpretive. We use **representational** (icons, drawings), **organizational** (flow, cycle and stack diagrams), **relational** (charts) and **transformational** (motion along a diagram, moving parts), and never decorative |
| ◻ Butcher, K. R. (2006). Learning from text with diagrams. *Journal of Educational Psychology, 98*(1), 182–197. Abstract read | Simplified diagrams of the heart best supported factual learning and integrating information; detailed ones helped less. So drawings are **simple line drawings**, never detailed or realistic |
| ◻ Höffler, T. N., & Leutner, D. (2007). Instructional animation versus static pictures: A meta-analysis. *Learning and Instruction, 17*(6), 722–738. doi:10.1016/j.learninstruc.2007.09.013. Abstract read | 26 studies, 76 comparisons: animation beats static pictures, d = 0.37, and d = 0.40 when the animation is **representational** (shows the change itself) rather than decorational. So a drawing **moves the part the narration describes** |
| ◻ Brom, C., Stárková, T., & D'Mello, S. K. (2018). How effective is emotional design? A meta-analysis on facial anthropomorphisms and pleasant colors during multimedia learning. *Educational Research Review, 25*, 100–119. doi:10.1016/j.edurev.2018.09.004. Abstract read | 33 samples (N = 2924): pleasant colours and faces in graphics improved retention (d = 0.387), comprehension (d = 0.317) and transfer (d = 0.327), and lowered perceived difficulty (d = −0.208). Small effects, so colour is a supporting tool, not the point |
| ◻ Wong, R. M., & Adesope, O. O. (2021). Meta-analysis of emotional designs in multimedia learning: A replication and extension study. *Educational Psychology Review, 33*(2), 357–385. Read via citing papers only | Replicates Brom et al. 2018 with newer studies. Reported by citing papers: colour alone helped only retention and intrinsic motivation. So we don't add colour for mood alone |
| ◻ Ozcelik, E., Karakus, T., Kursun, E., & Cagiltay, K. (2009). An eye-tracking study of how color coding affects multimedia learning. *Computers & Education, 53*(2), 445–453. doi:10.1016/j.compedu.2009.03.002. Abstract read | 52 participants: colour coding raised retention and transfer, because learners found corresponding information faster. So colour **codes**: the same thing keeps the same colour everywhere it appears |
| ◻ Schneider, S., Beege, M., Nebel, S., & Rey, G. D. (2018). A meta-analysis of how signaling affects learning with media. *Educational Research Review, 23*, 1–24. doi:10.1016/j.edurev.2017.11.001. Read via a secondary summary (ACU Inspire) | 103 studies: signaling improved retention (g = 0.53) and transfer (g = 0.33), most for learners with low prior knowledge. Supports showing each part as the narration reaches it |
| ◻ Alpizar, D., Adesope, O. O., & Wong, R. M. (2020). A meta-analysis of signaling principle in multimedia learning environments. *Educational Technology Research and Development, 68*, 2095–2119. Read via a secondary summary (ACU Inspire) | 29 studies: signaling d = 0.38; pictorial cues (arrows, highlights) did slightly better than text cues (bold, underline). So we cue with the picture, not with more text |
| ◻ Heiser, J., & Tversky, B. (2006). Arrows in comprehending and producing mechanical diagrams. *Cognitive Science, 30*(3), 581–592. Abstract read | Two experiments: the same diagrams were read as structure without arrows, and as function (processes in time, cause and effect) with them; people drew arrows of their own accord to show function. So an unlabelled arrow says "this happens next" or "this leads to that", and its direction has to be true |
| ◻ Guo, P. J. (2013). Online Python Tutor: Embeddable web-based program visualization for CS education. *Proceedings of the 44th ACM Technical Symposium on Computer Science Education (SIGCSE '13)*, 579–584. doi:10.1145/2445196.2445368. Full text read | A margin arrow points to the line about to run (a second one to the line just run, for jumps like function calls), beside a view of the stack frames. It cites Sorva's survey of 40 program-visualization tools that share this layout: the running line highlighted in the code, run-time state beside it. Used by over 200,000 people; students who used it more in one CS1 course scored higher on midterms (correlation, not a trial). So a code trace marks the running line, apart from the one highlight |
| ◻ Wisniewski, B., Zierer, K., & Hattie, J. (2020). The power of feedback revisited. *Frontiers in Psychology, 10*, 3087. doi:10.3389/fpsyg.2019.03087. Abstract read | 435 studies: feedback improves learning, d = 0.48, more so the more information it carries. So every question's answer is **shown**, not only spoken |
| ◻ Yang, C., Luo, L., Vadillo, M. A., Yu, R., & Shanks, D. R. (2021). Testing (quizzing) boosts classroom learning: A systematic and meta-analytic review. *Psychological Bulletin, 147*(4), 399–435. doi:10.1037/bul0000309. Abstract read | 222 classroom studies: quizzing helps (g ≈ 0.50), moderated by whether corrective feedback is given. Backs the prompt and quiz scenes, with visible answers |
| ◻ WCAG 2.2 SC 1.4.1 Use of Color, Level A | Colour is never the only way information is conveyed. Coloured parts keep their labels |
| ◻ Fyfe, E. R., McNeil, N. M., Son, J. Y., & Goldstone, R. L. (2014). Concreteness fading in mathematics and science instruction: A systematic review. *Educational Psychology Review, 26*(1), 9–25. doi:10.1007/s10648-014-9249-3. Read via abstract and summaries | Start from a concrete instance, then fade toward the abstract symbol. Concrete-first grounds the symbol in something the learner already sees. A 2020 critique in the same journal (doi:10.1007/s10648-020-09581-7) argues the effect generalises less than claimed, so we use it as the order of a scene, not as a guarantee |
| ◻ Barbieri, C. A., Miller-Cotto, D., Clerjuste, S. N., & Chawla, K. (2023). A meta-analysis of the worked examples effect on mathematics performance. *Educational Psychology Review, 35*. doi:10.1007/s10648-023-09745-1. Abstract read | Studying worked examples beats solving unaided, g = 0.48, most with correct examples. So the mechanism is first worked once, in full, on real values, before it runs fast |
| ◻ Fiorella, L., & Mayer, R. E. (2016). Effects of observing the instructor draw diagrams on learning from multimedia messages. *Journal of Educational Psychology, 108*, 528–546. Read via abstract and summaries | Watching a diagram being drawn beat seeing it already drawn on transfer (hand-only, d = 0.35), credited to signaling, segmenting and temporal contiguity. So the picture is **built up** as it's explained and kept, not swapped for a new one |
| ◻ Beege, M., Schroeder, N. L., Heidig, S., Rey, G. D., & Schneider, S. (2023). The instructor presence effect and its moderators in instructional video: A series of meta-analyses. *Educational Research Review, 41*, 100564. Abstract read | 35 studies, N = 6339: a visible instructor gave a small retention gain, no transfer gain, more motivation and social presence, and **less time looking at the relevant visuals**. So we don't miss a presenter for learning; we keep the eyes on the content, and let the voice and second-person script carry the social side |
| ✅ Code2Video (Show Lab; arXiv 2510.01174, NeurIPS 2025). HTML read 2026-12-01 | An agent pipeline (planner, coder, critic) for Manim lesson videos. In its ablation, removing the external icon and logo library cost 10.9 aesthetics points and 30 quiz points out of about 80. The authors say icons and logos are hard to draw from scratch. In a small human study (4–6 people per group), aesthetics and quiz scores were strongly correlated (r = 0.97), and viewers were sensitive to even brief overlaps. So recognisable, ready-made things are worth a library, not a fresh drawing every run. The sample is small and the domain is maths and science, so we treat this as a design input, not a learning effect size. **Its critic** (§4.3, read again 2026-12-01): a vision model (Gemini 2.5 Pro) watches each rendered section and returns JSON, `has_issues` plus a list of `{problem, solution}`, for overlaps, lecture lines hidden by animation and large unused areas. Removing the critic cost 6.5 aesthetics and 21.3 quiz points; removing its 6×6 anchor grid cost 9.8 and 26.8 (Table 4, one run, no variance). The same human study notes that video models often miss brief occlusions. So we use a model critic, with its output format, but don't trust it alone to find overlaps |
| ✅ OmniManim: Li et al., *See Before You Code* (arXiv 2605.15585 v2). Abstract and §1–3.2 read 2026-12-01 | Code that runs doesn't mean a frame that looks right. Its render failures are viewport overflow, element overlap, **remnant content** (things left on screen after they matter) and scale mismatch. At deployment (§3.2), cheap geometric checks flag overlap, relation and boundary violations by threshold; a vision model looks only at the flagged keyframes (start, middle, end) and rules FAIL, PASS or INTENTIONAL; a FAIL gets one local repair limited to placement, transform or lifecycle. We copy this flag-then-confirm shape. A design input, not a learning effect |
| ✅ TheoremExplainAgent (arXiv 2502.19400, ACL 2025). §1–4.3 read 2026-12-01 | Most generated explainer videos had minor layout faults: misaligned text, overlapping shapes, inconsistent sizes. Its GPT-4o keyframe judge of "element layout" agreed only moderately with people (Spearman 0.42, α 0.31; Table 4). So overlap is measured from geometry, and the model judges what geometry can't |
| ✅ Remotion 4.0.547 docs (remotion.dev/docs: renderer/render-frames, render-still, bundle, cli/still), read 2026-12-01 | `npx remotion render … --frames=0,30,90 --image-format=png` renders chosen frames in one pass (v4.0.502+). The `<Artifact>` component lets a composition write a file during a CLI render (the CLI writes it under `out/<composition>/` in the folder it runs in). So the render can sample frames and report its own geometry without a new dependency |
| ◻ Cowan, N. (2001). The magical number 4 in short-term memory: A reconsideration of mental storage capacity. *Behavioral and Brain Sciences, 24*(1), 87–114. doi:10.1017/S0140525X01003922. Abstract read 2026-12-02 | A single, central capacity limit of about four chunks. So a drawing adds at most 2 new things per beat, and when more than 4 labelled things are on screen, the ones out of focus fade (ADR 0011, T51) |
| ✅ Imhof, E. (1975). Positioning names on maps. *The American Cartographer, 2*(2), 128–144. Read via Penn State GEOG 486 "Label Placement" (courses.ems.psu.edu/geog486/node/557), 2026-12-03 | The classic cartographic rules for labels: it must always be clear which feature a label names, and leader lines are for labels that can't sit beside their feature, used sparingly since many are confusing. So a label sits nearer its own part than any other (ADR 0014), and the renderer draws no leader lines |
| ◻ Sweller, Ayres & Kalyuga (2011). *Cognitive Load Theory* | The theory behind the extraneous / essential / generative split. Mayer's chapter cites it as the parallel framework |

### Mayer's 13 principles → how we apply them

**The foundation: the multimedia principle** (d = 1.35 across 13 comparisons; Mayer 2023, pp. 143–144). People learn more deeply from words and graphics than from words alone, and the strongest examples are narrated animations of how something works. The 13 principles below are about *how* to combine words and graphics. Rules (added 2026-11-29, enforced from T7b):
- Every `demonstration` scene uses a graphic primitive (`flow-diagram`, `code`, `illustration`, `cycle`, `stack` or `chart`), never just a title. A `compare` of two text panels is words, not a picture, so it doesn't count: show a before and after by moving parts of one drawing instead. Checked by the validator. *(`compare` removed from the list 2026-11-30, enforced from T11.)*
- When the concept is a physical thing, or a change in one (a valve opening, a piston pushing air), draw it as an `illustration` rather than boxing it. The same holds for anything with a spatial layout: a network, a map, a route, things at different places. Draw the layout (routers linked on several paths, not a row of boxes) and move the thing that travels (a packet hopping between routers). Draw it simply (Butcher 2006), and move the part the narration describes (Höffler & Leutner 2007). Flow diagrams are for steps with no real layout. Checked by Claude's self-review of `scripts/stills.ts` output. *(Added 2026-11-29, enforced from T7c; widened to spatial layouts 2026-11-30 after a run boxed the internet into a row.)*
- Graphics show the content: what a thing looks like (icons), how parts relate (diagrams), or how something changes (motion along a diagram). They never decorate (coherence). Checked by Claude's self-review.

**Visuals that show** (added 2026-11-30 after three end-to-end runs, enforced from T11):
- **Recognisable, not boxed.** A thing in a drawing looks like what it is: a laptop, a server, a key. A blank rectangle with a label only names it. Simple shapes or an icon do this without detail (Butcher 2006; Clark & Lyons 2011, representational graphics). A drawn record or message shows its contents ("SYN", "100"), not empty fields. Checked by Claude's self-review.
- **Colour codes.** Drawings, diagram nodes, cycle nodes, stack layers and compare panels may take one colour from a small named palette. The same thing keeps the same colour in every scene (the client's messages one colour, the server's another). Colour never carries meaning alone: labels stay (WCAG 1.4.1). Colour is never added for mood only, since its effect alone is small (Ozcelik et al. 2009; Brom et al. 2018; Wong & Adesope 2021). The accent stays reserved for the one highlight per beat. A coloured thing keeps its colour when highlighted and only its label turns accent, so colour always means the same thing (added 2026-11-30 after a run's boxes flipped between their colour and blue). Every colour keeps the theme's contrast rules, checked in `test/renderer.test.ts`.
- **Parts appear when they're described.** A drawing part stays hidden until the beat that first talks about it, so labels and messages don't give away the order (temporal contiguity; Schneider et al. 2018). A labelled part must be named in the narration by the beat it appears on. *(Enforced 2026-12-02 by the validator's `reveal` check, ADR 0011, after the Tailscale run; in the bank, 63 of 124 labelled parts appeared before they were named.)*
- **The picture never runs ahead of the voice.** What appears or lights is what the sentence being spoken is about. In a beat about two things, the second arrives on a step, and with one step per later sentence each step lands as its sentence starts (temporal contiguity; Schneider et al. 2018). Checked by the validator (`timing`): a labelled part may not arrive more than 1.5 s before the first sentence that names it, unless it opens an empty scene (the 1.5 s is a default, no source sets it; before narration the limit is 1.15 s, because the real voice is often slower than the estimate: T70). The critic judges what a word match can't. *(Added 2026-12-24, T67, after the user found containerd lit while the narration was on dockerd; the check found 153 cases in 53 of the containers course's 58 videos.)*
- **An arrow points the way things happen.** People read an arrow in a diagram as a process: what happens next, or what causes what (Heiser & Tversky 2006). So it goes from the maker to what it makes and from the sender to the receiver, one way for the same pair across a course. Any other meaning ("uses", "is the parent of") is said in the narration, or there's no arrow. The validator notes arrows from a newer part back to an older one; the critic reads each aloud. *(Added 2026-12-24, T67, after the user found three containers pointing at the image they were started from.)*
- **Two new things at a time.** A beat, or each of its steps, brings in at most 2 new labelled things. Working memory holds about four chunks (Cowan 2001), and a picture built up as it's explained beats one shown all at once (Fiorella & Mayer 2016). Checked by the validator (`reveal`). *(Added 2026-12-02, ADR 0011.)*
- **Fade what's left behind, never resize it.** When more than 4 labelled things are on screen, a beat's highlight fades the rest, and they keep their size and place as context (Cowan 2001; signaling, Schneider et al. 2018). Done by the renderer (`dimBeats`, T40). A part changes size only when the storyboard says so (`scale` in a move), because the change means something. *(Added 2026-12-02, ADR 0011, as a shrink to 70%; the shrink was removed 2026-12-23, T51: the user saw it as random resizing out of step with the narration.)*
- **A label is nearest its own part, and shrinks with it.** A label reads as naming the part it sits closest to, so the renderer places each one nearer its own part than any other part (a container holding both doesn't count), and lint flags any that isn't (`label-ambiguous`), a line's label included. A label too wide for the room beside its part goes on two lines if that brings it home (T75). A part the storyboard shrinks shrinks its label too, down to 70%, so a small icon isn't outweighed by its name (Imhof 1975; spatial contiguity, Mayer 2021). *(Added 2026-12-03, ADR 0014, after the HTTPS run's prompt and recap scenes showed 10 labels, several nearer a neighbour than their own part.)*
- **A scene's labels share one side, at a quiet size.** Outside their parts, labels all sit below, all above or all to the right, wherever the drawing leaves room, and don't change sides as parts arrive. They're 34 px, so they don't outweigh the drawing. The validator notes a scene with more than 8 on screen at once (consistent placement helps a learner find the name of each thing: spatial contiguity, Mayer 2021; the size and the 8 are defaults, no source sets them). *(Added 2026-12-23, ADR 0018, after the user found the containers course's labels inconsistent and crowding.)*
- **Answers are shown.** A pause-and-predict prompt shows its answer on screen on the answer beat, as a short label (≤ 12 words), never the narrated sentence (redundancy). The quiz already does this. Feedback carries the learning from a question (Wisniewski et al. 2020; Yang et al. 2021). Checked by the validator.

**One example, told well** (added 2026-11-30 after the CNN run, which was correct but abstract and fell back to text screens; planned for T12):
- **One running example.** A lesson picks one concrete instance (one small image, one request, one function call) and carries it from the hook to the quiz. New ideas are introduced as things that happen to it. This rule is derived rather than tested directly: it applies worked examples (Barbieri et al. 2023) and concreteness fading (Fyfe et al. 2014), and avoids the extraneous load of switching contexts (coherence). Checked by Claude's self-review and the mute test.
- **Concrete first, then abstract.** Show the real thing with real values first (the pixel numbers), then simplify it to shapes, then name the idea (Fyfe et al. 2014). Checked by Claude's self-review.
- **Work it once slowly, then let it run.** The first step of a mechanism is shown in full, on real values, over one or two beats (multiply, add, write the result). Later steps run quickly with the same picture, one step at a time and never skipping to the end, so the learner sees the change itself (Barbieri et al. 2023; representational animation, Höffler & Leutner 2007). Each new kind of result (a negative, a zero) gets its working shown once, or it looks like magic. A result that comes from a step the lesson never shows is named as such on screen ("learned weights") rather than left unexplained. Checked by Claude's self-review and the mute test. *(Sharpened 2026-11-30 from the T12c CNN video: the window jumped to its last position, and the −27 cells and class scores appeared unexplained.)*
- **Never leave the picture.** Hook, prompt, recap and quiz scenes show the running example's drawing, and point at it, instead of cutting to a text screen. A visible presenter isn't the fix: it pulls the eyes off the visuals (Beege et al. 2023). Pointing and highlighting play the presenter's role of directing attention (signaling; Alpizar et al. 2020). Text-only scenes become the exception. How the schema allows this is decided in T12 and needs approval as a schema change.
- **On-screen working stays true.** A label that stays on screen must stay true while the picture changes: a sum worked for one position is written generally ("each row: right − left") or belongs to a part the next step covers. A stale label contradicts the picture (coherence). Checked by Claude's self-review and the mute test. *(Added 2026-11-30 from T12c.)*
- **The picture shows the state the voice is in.** Nothing is drawn as downloaded, created or stopped before the sentence that does it. A scene opens in the state the last one ended in, or the voice says what changed. A what-if says it is one (temporal contiguity, Mayer 2021; coherence). The writer goes through each scene beat by beat before validating. *(Added 2026-12-29, T74: 131 of the 370 faults the validator didn't find in the containers course's module 4 were the picture and the voice disagreeing.)*
- **No unexplained word in a command or its output.** What the learner hasn't met gets one phrase, or is left out: cut from output with `...`, or dropped from a command that runs without it (pre-training and coherence, Mayer 2021). Checked by Claude's self-review. *(Added 2026-12-29, T74.)*
- **A retry after an error is run for real.** The author runs the exact sequence, failure included, because a failed command can leave something behind that changes what the next one does. This is about accuracy, so it cites no research. *(Added 2026-12-29, T74.)*
- **About three new ideas in a video, at most.** A new term, command, option or symbol counts as one; more than three means two videos. A word explained in passing and not needed again doesn't count. Few new components at a time is research (Cowan 2001; Merrill 2007, [course-shape.md](specs/course-shape.md)); the three is our judgement. Checked by Claude's self-review. *(Added 2026-12-29, T81, after a learner found one video introducing ports, publishing, three options and `localhost` at once.)*
- **One option at a time, when its problem appears.** The server takes over the terminal, so `-d`; the page won't open, so `-p`. Never a full command first and its parts explained after (theory just before it's used: 4C/ID, course-shape.md). Checked by Claude's self-review. *(Added 2026-12-29, T81.)*
- **The hook fits the video.** It's the problem itself, as a question or a statement, when the learner already knows that problem; what they'll do and have at the end, when it's the first time they do something; where the last video stopped, when it continues one. A question is allowed only if the learner can understand it from what they knew before the video; a puzzle the video itself creates goes where it happens. Our judgement, from a learner's flag; it fits pre-training (Mayer 2021). Checked by Claude's self-review. *(Added 2026-12-29, T81: the template had asked every hook to be a question.)*
- **A command is introduced the first time it appears:** what it's for, before it's shown; how to read it (`docker` the tool, `run` the action, `hello-world` the image); what a short name or option stands for; what the learner should see when it works (pre-training, Mayer 2021). Checked by Claude's self-review. *(Added 2026-12-29, T81.)*
- **An overview says what to take from it:** "Just notice that the image is copied and the container runs." Never only "don't worry, we'll explain later" (Merrill 2007). Checked by Claude's self-review. *(Added 2026-12-29, T81.)*
- **Build the picture up and keep it.** Each scene adds to the drawing before it, instead of starting a new one, so the learner never has to re-orient (Fiorella & Mayer 2016; temporal contiguity). Checked by Claude's self-review.
- **The mute test.** Before narration, a fresh reviewer that sees only the stills, with no narration, must be able to explain the mechanism. If the pictures alone can't carry it, they're decoration. It operationalises the multimedia principle; it is a check, not a new research claim. Checked by a separate review agent in the skill.

**A house library of things** (added 2026-12-01 after brainstorming assets; planned for T13; see [ADR 0005](adr/0005-a-kit-of-drawn-things.md)):
- **Draw common things once, then reuse them.** Things that come up across topics (a laptop, a server, a browser window, a router, a database, a document, an envelope, a person, a lock, a key) are drawn once by hand, reviewed by a person, and kept in a kit. A storyboard places one by name instead of redrawing it. This serves "Recognisable, not boxed" (Butcher 2006; Clark & Lyons 2011), and Code2Video's ablation shows what a ready-made library is worth. Checked by the validator (the name must exist) and Claude's self-review.
- **Use a kit thing when one fits; draw freehand only what the kit lacks.** Freehand drawing stays for the topic's own mechanism (a piston, a filter on a grid). Checked by Claude's self-review.
- **One style.** Every kit thing is a front-on, flat line drawing in theme paints, with no text inside it and the same stroke width as icon shapes. So things from different scenes and runs look like one set, and a part's `color` recolours them like any other shape. Checked by tests (theme paints only, shapes inside the thing's box) and by your review of the kit's stills.
- **Not downloaded on demand.** A downloaded diagram is a flat picture, with text baked in, under a licence that changes per file and a style that changes per scene. It can't highlight a step or move a packet, which is how our videos teach. Photos, where the real look is the lesson, stay with the planned Commons-only `image` primitive.

| Principle (d) | Rule in this product | Enforced by |
|---|---|---|
| Coherence (0.86) | No "seductive details" (interesting but irrelevant facts), no decorative stock visuals, no background music | judge |
| Signaling (0.70) | An outline at the start, plus pointer words ("first…") and **one** visual focus per beat: one thing, or up to 3 parts acting as one. Keep signals sparse | validator + primitives |
| Redundancy (0.10) | No full narration text printed on screen. Short labels only | validator (≤ 12 on-screen words per beat) |
| Spatial contiguity (0.82) | Labels sit on the part of the diagram they name, never in a legend | primitives (by construction) |
| Temporal contiguity (1.31) | A visual change happens *while* the narration describes it | per-beat audio drives timing |
| Segmenting (0.67) | 4–8 scenes, each ≤ 60 s, with chapter markers so viewers can pause and seek | validator |
| Pre-training (0.78) | A key-terms scene before the mechanism scene. **Skipped for experts** (boundary condition) | planner + validator |
| Modality (1.00) | Words are spoken, not printed. Exception: technical terms appear as short on-screen labels (boundary condition) | validator |
| Personalization (1.00) | Conversational, second person ("your query…") | judge |
| Voice (0.74) | A natural-sounding neural voice, never a robotic one | TTS choice |
| Embodiment (0.58) | **Not used in the MVP** (no on-screen agent) | — |
| Image (0.19) | No talking head or static presenter image | primitives |
| Generative activity (0.71) | 1–2 "pause and predict" prompts plus 2–3 recall questions at the end | validator |

**How the validator reads these rules** (decided 2026-11-29, implemented in `scripts/validate.ts`):
- **Which beats must cite a source:** every beat in `key-terms` and `demonstration` scenes and in `recap` scenes. Hook, activation (analogies), prompt and quiz beats may cite but don't have to. Facts slipped into a hook are left to Claude's self-review.
- **The 12-word limit applies to each on-screen text element:** a title, a term, a gloss, one diagram label, a question or answer, a recap point. It doesn't apply to the whole scene, so a diagram can show several short labels. Code is exempt because it's shown verbatim.
- **A course's welcome** *(schema change, approved 2026-12-23, T53)*: `video.format: "welcome"` marks the one video on a course page that orients rather than teaches ([curriculum.md](specs/curriculum.md) rule 18). It has no key-terms, prompt or quiz scene (the validator rejects them), since nothing has been taught to recall yet, and runs 3:00 at most (default). Every other rule holds. Without the field, a video is a lesson.
- **Recall questions** are the `items` of one `quiz` scene (2–3 in total). Each "pause and predict" prompt is its own `prompt` scene (1–2).
- **Think time** (decided 2026-11-29, T6): a beat may set `pauseSeconds`, which is silence held after its narration. It counts toward the beat's frames, the scene and video length limits, and caption timing (no cue covers the silence). Prompt beats use it for the "pause and predict" gap, and quiz question beats use it before the answer is revealed.
- **Quiz beats pair with items:** a quiz scene has exactly two beats per item. The first narrates the question and holds for `pauseSeconds`, and the second reveals the answer on screen as it's spoken, so the answer is in the audio and captions too.
- **One focus per beat** holds by construction: `highlight` is one id, or 2–3 of a drawing's parts that act as one (the production server and its `docker pull`), lit at the same moment. Lighting only half of what the narration describes points the learner away from the other half while they hear about it (signaling, Schneider et al. 2018; temporal contiguity), and 3 stays under the four or so chunks working memory holds (Cowan 2001). Contrast and background stay unlit. The validator notes a part that arrives faded while the narration names it (`[highlight]`, T58). *(Changed 2026-12-23 at the user's request, T57, ADR 0019; it was a single id.)* The validator checks that each id names something shown in that scene, and that diagram edges join real nodes. A code trace adds one more cue, which is not a highlight: the **running line** (`run`, below), a band and margin pointer on the line of code that's executing, as program-visualization tools show it (Guo 2013). It holds across beats, like the stack it sits beside, while the highlight moves to what the narration names. At most one running line per beat. *(Added 2026-12-03 at the user's request.)* When the narration names a block of code rather than one line (an `if`'s indented block, a skipped `else`), `run` takes a range, `[4, 7]`, and the band covers those lines, so the code itself lights up, not only a bracket beside it. *(Added 2026-12-03 at the user's request, after the nested-if run pointed at blocks with brackets alone.)* Code shows its line numbers in a dim gutter: always in the `code` primitive, and in a drawing's `text` shape with `numbers: true`, so the narration's "line four" can be found without counting. *(Added 2026-12-03 at the user's request.)*

**Captions vs. the redundancy principle:** the two pull in opposite directions. We resolve it by shipping closed captions as an `.srt` sidecar and **not** burning them into the video. That satisfies WCAG 1.2.2 (G87) and keeps the default view free of redundant text.

## How it works

```
/visually-learn <question>
 1. LEARNER CHECK   Claude asks 2 questions: prior knowledge (none/some/expert) + goal (gist / be able to use it)
 2. RESEARCH        WebSearch/WebFetch → 3–6 authoritative sources (official docs, papers, primary authors)
 3. LESSON PLAN     1–3 objectives (revised-Bloom verbs) + Merrill skeleton + target length
 4. STORYBOARD      Claude writes storyboard.json (schema below); every factual beat cites ≥1 source id
 5. VALIDATE        scripts/validate.ts (schema + mechanical rubric); fix → repeat
 5b. REVIEW LOOP    sampled silent frames + measured geometry → scripts/lint.ts flags → critic subagent confirms and judges
                    → Claude edits storyboard.json only → validate → re-render; at most 2 rounds (see "Render review" below)
 6. NARRATE         scripts/tts.ts → one WAV per beat; writes its exact length into the storyboard (beat length = audio length → temporal contiguity)
 7. RENDER          Remotion renders Lesson composition → video.mp4; video.srt + sources.md emitted alongside;
                    scripts/lint.ts on the final timings + scripts/smoke.ts
```

### Render review (decided 2026-12-01, ADR 0006)

Validation and stills let layout bugs through: the DNS run had crowded labels, small things on an empty canvas and envelopes left parked where they arrived; the LLM run had empty "number" boxes, faint arcs, phone suggestions outside the phone, and a prompt that highlighted "predict" right after the model chose "learn"; highlighted halos cover neighbouring parts. The review loop catches these before narration costs money and before the user sees the video. Its shape is OmniManim's deployment gate (flag by geometry, confirm by model, bounded repair); the critic's output format is Code2Video's.

1. **Sampled silent frames.** One `npx remotion render --frames=…` pass renders each beat's first frame, middle frame and settled last frame as PNG (replaces one CLI call per still). Motion bugs show here that a single settled still hides.
2. **Measured geometry.** While rendering those frames, the composition measures what it actually drew (each part's box, its label pill, its halo, the text's real width) and writes it out with Remotion's `<Artifact>`. Measured, not estimated: real font widths, real transforms, real halo reach.
3. **Geometry lint (`scripts/lint.ts`).** Pure functions over that geometry (one box per drawn shape, so a part's connector lines don't stretch it), each flag naming the rule, the first frame it shows in, and the ids:
   - `label-overlap`: two labels overlap;
   - `label-on-part`: a label runs across the edge of another part, or across a connector line (a label inside a container is fine);
   - `label-ambiguous`: a label sits nearer another part than its own (ADR 0014; a container holding the label or its part doesn't count; a part that is only a line is measured to the line itself);
   - `halo-crowds`: a highlight glow reaches a label, or covers at least a quarter of a neighbouring part (a part laid on a container may glow past its edge; a lighter brush was noise on every module 1 frame it flagged, T58);
   - `off-canvas`: a part or label leaves the safe area;
   - `text-overflow`: a label centred on its own part is bigger than it; `word-break`: a word is split across two lines;
   - `arrow-through-part`: an arrow runs through a box it doesn't join (each arrow segment is measured as its own line; a box that holds one of the arrow's ends doesn't count, T58);
   - `remnant`: a part moved somewhere and then left there, unnamed, for 2 or more beats to the end of its scene (OmniManim's term).
   - `lopsided`: a scene's drawing (parts and labels, everything it shows across its beat-end frames) sits far to one side: its centre more than 10% of the safe width off-centre, and one empty margin more than 3× the other. Left to right only; a gap kept for a later part, or left by a part hidden later, is fine (T39, 2026-12-05).
   A problem that lasts is reported once per scene. Tuned on the DNS, LLM, RAG, CNN and hello runs (T15d).
4. **Critic.** A fresh subagent gets every beat's sampled frames, that beat's narration, highlight and on-screen text, and the lint flags. It rules each flag FAIL, PASS or INTENTIONAL (a message meant to cover a server), and adds what geometry can't measure: empty or faint marks, small drawings on an empty canvas, unreadable text, and a picture or highlight that contradicts the narration or the beat before. Output is JSON in Code2Video's shape, plus the rulings: `{ "has_issues", "flags": [{ "flag", "ruling" }], "issues": [{ "beat", "part", "problem", "fix" }] }`. The brief is `skills/visually-learn/references/critic.md`. The mute test stays as it is: it checks a different thing (the pictures alone teach).
   **Token budget (T19, 2026-12-01).** Lint reads every sampled frame's geometry, but the reviewers see a subset at half resolution (`stills.ts --scale=0.5`: about 700 visual tokens a frame instead of about 1,560; geometry is identical at both scales).
   - The critic gets every `-end` frame, plus the `-start` frame of beats and steps that move, show or hide something, plus any frame a lint flag names. It never gets a `-mid` frame.
   - In round 2 the critic sees only the beats whose storyboard entry changed, plus their neighbours.
   - The mute test gets the `-end` frames.
   - The mute test runs on Sonnet. The critic stays on the session's model.

   T19d decided the models. Run on the rebuilt round-1 refrigerator storyboard, the session's model on these frames caught all 5 FAILs and 6 of 7 issues with about half the tokens. A Sonnet critic caught 3 of 5 and 4 of 7, missing the judgement calls.
5. **Fix.** Claude edits only `storyboard.json`, validates, and renders the frames again. **At most 2 rounds.** Whatever is still open ships as `review.md` next to the video and is listed in the report, never hidden.
6. **After narration.** Real durations move beat boundaries, so `lint.ts` runs again on the final timings next to `smoke.ts`; no critic pass.

**Never during a run:** edit the renderer, the kit or the theme. A bug that only the renderer can fix (halo reach, pill size) is a finding for a kit task. **Not used:** Code2Video's anchor grid (a placement aid for the writer; the planned `sequence` primitive, where the renderer owns layout, answers placement), and screenshot-diff tools (Playwright, BackstopJS), which need a known-good baseline a new video doesn't have.

**Depth to length mapping:**
- **Gist:** 2–3 min, Understand objectives only.
- **Use it:** 4–6 min, Understand + Apply, with a worked example in the demonstration scene.

**Default scene structure, following Merrill:**
1. Hook: the problem this system solves (problem-centred), opened in a way that fits the video ("The hook fits the video", above).
2. Activation: connect to something the learner already knows.
3. Key terms: pre-training. Skipped for experts. A term that names a thing with a structure (a packet with a header and payload, a pin stack) is drawn as an `illustration` with its parts labelled, by the drawing rule above; `term-card` is for abstract terms.
4. Mechanism: demonstration, step by step.
5. Pause and predict: application.
6. Recap and recall questions: integration.

**Visual vocabulary is fixed, not freeform.** Claude composes scenes from a small set of tested Remotion primitives:
- `title`
- `term-card`
- `flow-diagram` (nodes and arrows, with a step-by-step highlight)
- `compare` (two side-by-side panels)
- `code` (a short snippet with a line highlight)
- `prompt` (pause and predict)
- `quiz`
- `recap`
- `illustration` (a simple line drawing with labelled parts that move; added in T7c)
- `cycle`, `stack` and `chart` (loops, layers and cited numbers; added in T7d)

This makes quality repeatable and the rubric checkable. Claude writing custom TSX for each video is the escape hatch, and it is deferred.

## Tech Stack

- **Claude Code plugin:** `.claude-plugin/plugin.json` plus `skills/visually-learn/SKILL.md`. This is the same layout as the installed Remotion plugin, which uses `"skills": "./skills/"`.
- **Remotion 4.0.547**, the current version on npm (checked with `npm view @remotion/renderer version`). Uses React, TypeScript and **zod 4.6.7**, the version Remotion 4.0.547 itself depends on, for the storyboard schema.
- **One root `package.json` and `package-lock.json`**, exact versions, everything in `dependencies`. Claude Code installs them automatically when the plugin is installed. See [ADR 0002](adr/0002-plugin-runtime-and-dependencies.md).
- **Node ≥ 22.18.** Scripts and tests are `.ts` files run directly by `node`, with no build step. Tests use the built-in `node:test`. See [ADR 0003](adr/0003-typescript-scripts-without-a-build-step.md).
- **TTS:** the ElevenLabs API (`ELEVENLABS_API_KEY`, read from the environment or a `.env` file). Model `eleven_v4`, output `wav_24000` (44.1 kHz WAV needs a Pro plan), default voice "George" (`JBFqnCBsd6RMkjVDRZzb`, overridable with `ELEVENLABS_VOICE_ID`). Each beat is sent with its neighbours' narration as `previous_text`/`next_text` for smoother joins.
- **Free TTS** (added 2026-12-05): Kokoro-82M on the CPU, via `kokoro-js` 1.2.1 (Apache-2.0), with `q8` weights (~90 MB, downloaded once from Hugging Face) and default voice `bm_george` (British male, like the ElevenLabs default) (overridable with `KOKORO_VOICE`). Chosen with `--engine=local` or `VLA_TTS_ENGINE=local`. ElevenLabs stays the default, but `tts.ts` narrates locally when there's no `ELEVENLABS_API_KEY`, and redoes the whole video locally if ElevenLabs reports `quota_exceeded`, so one video never mixes two voices. Output is the same 24 kHz 16-bit WAV, so captions, smoke and the render are unchanged. See [ADR 0015](adr/0015-free-local-tts.md).
- **Research:** Claude Code's own WebSearch/WebFetch tools. No retrieval infrastructure of our own.
- **Look** (decided 2026-11-29 at Checkpoint B):
  - **Light theme:** dark text on an off-white background. Dark-on-light text is read more accurately than light-on-dark for both younger and older adults (Piepenbrock et al. 2013, *Ergonomics* 56(7)). Every text colour keeps ≥ 4.5:1 contrast (WCAG 2.2 SC 1.4.3), and arrows and borders keep ≥ 3:1 (SC 1.4.11); `test/renderer.test.ts` checks both.
  - **Motion:** critically damped springs (Remotion's built-in `spring()`, no overshoot) for entrances and highlight changes. Bounce would pull attention to the motion itself (coherence). The pause bar stays linear because it shows time remaining.
  - **Icons:** Phosphor only. *(Changed 2026-12-02 to match sketch F's tonal containers: Lucide icons are outlines only, so drawings read as interface icons rather than objects. Lucide was dropped the same day so every icon has the same filled look.)* Phosphor (`@iconify-json/ph` 1.2.2, MIT, about 1,500 icons in six weights) is drawn as its duotone layer filled with the part's tint, under an outline whose weight (regular, light or thin) is picked by the icon's size so the line stays near 6px. That answers the reason Material Symbols were turned down below. `scripts/icons.ts <word>` lists matching names. Before: Lucide (kept over Material Symbols on 2026-12-01: Lucide icons are strokes, so they keep the drawings' 6px line at any size, while Material Symbols are filled glyphs whose weight grows with size and would clash with the line drawings), via `@iconify-json/lucide` (ISC licence, 0.7 MB, every icon as SVG data, read from `node_modules`). Icons are drawn in the theme's text colours. Added in T7b; see the multimedia principle.
  - **Drawings:** `illustration` scenes are shapes written as storyboard data (rect, circle, path…), painted only with theme colour names, never SVG markup, so they keep the theme's contrast and can't carry scripts or links. Only the highlight uses the accent. No AI-generated images: AI images invent details and can't be cited. Downloaded drawings only as fetched art (below). Photos from openly licensed sources are deferred until after Checkpoint C. Added in T7c.
  - **Kit:** common things (laptop, server, router…) drawn once as shape data in `renderer/src/kit.ts` and placed by name with a `thing` shape. Same paints and rules as drawings, no dependency. Added in T13; see ADR 0005.
  - **Fetched art:** an object that no kit thing or icon shows (a ribosome, an antibody) is a vector drawing from Iconify or Bioicons, found and saved by `scripts/art.ts` and drawn with an `art` shape. It is rewritten through an allow-list as it's saved (`fast-xml-parser` 5.12.1, MIT, used only by that script), refused if it has text, and loaded as an image, so it can't run or link out. Only CC0, public domain, MIT, BSD, Apache-2.0 and CC-BY drawings, each credited in `sources.md`. Restyled into theme paints by default; kept in its own colours only when that's what shows the object (an exception to "One style", for accuracy). Added in T21a; see ADR 0008.
  - **Fonts:** Google Sans Flex (from 2026-12-01, replacing Inter, for the Material Calm identity) and JetBrains Mono, both OFL-1.1, from `@fontsource-variable/*`. They're loaded from `node_modules` at render time, so renders work offline, send nothing to a font CDN, and look identical on every machine.
  - **Brand identity: "Material Calm"** (chosen 2026-12-01 from six sketched directions; codified in T14). Character: *a quiet, friendly diagram on a clean desk: soft colour fields, round corners, one thing glowing at a time.* It follows Google's Material 3 look (tonal fills, rounded shapes, calm motion) because the user wanted something calming and pleasant. There is no single "gold standard" look in instructional design; the evidence is principles (the table above), so the identity is a set of rules on top of them, not a picture. The renderer applies the rules; a storyboard names roles, never hex values, so a future `sequence` primitive can own layout and colour. Code tokens in `renderer/src/theme.ts` are the source of truth; the Figma sketches are not.
    - **Colours by role** (contrast against the `#f8f9fa` background; checked by `test/renderer.test.ts`):

      | Role | Fill | Line / text | Contrast |
      |---|---|---|---|
      | Text | – | `#202124` | 15.3:1 |
      | Dim text | – | `#5f6368` | 5.7:1 |
      | Arrow | – | `#80868b` | ≥ 3:1 (lines) |
      | Neutral thing | `#f1f3f4`, inner `#ffffff` | `#5f6368` | 5.7:1 |
      | Side A (e.g. client) | `#e6f4ea` | `#177a35` | 5.2:1 |
      | Side B (e.g. server) | `#fef7e0` | `#a65400` | 5.1:1 |
      | Example / error | `#fce8e6` | `#c5221f` | 5.5:1 |
      | Other hues (`violet`, `teal`) | `#f3e8fd`, `#e0f2f1` | `#8430ce`, `#007769` | 6.1:1, 5.2:1 |
      | Highlight | halo `#e1ebfd` (grey lines still 3:1 on it) | pill `#1967d2`, white text 5.4:1 | – |

      Blue belongs to the highlight alone, so no hue sits within 35° of it (tested). The schema's hue names (`orange`, `green`, `violet`, `teal`, `rose`) stay; side A, side B and example are how a storyboard uses them, not new names. Under deuteranopia and protanopia simulation, side A, side B and the example collapse towards olive, so colour never carries meaning alone: labels stay (WCAG 1.4.1, already a rule above). Colour codes sides consistently across scenes (Ozcelik et al. 2009), never mood.
    - **Shapes:** simple, front-on line drawings (Butcher 2006). Outlines 6px in the 1920-wide frame (3px in the half-size Figma sketches) in the role's line colour, bodies filled with the role's tint. Corners round: kit bodies use a radius of about 20–24 at kit scale. Sizes on an 8px grid: small 120, medium 200, large 320 wide.
    - **Labels:** Google Sans Flex in the text colour, placed above arrows, never on them. A label wholly inside its own box is plain text, highlighted or not: the box's halo is the highlight. A highlighted label anywhere else is a filled `#1967d2` pill with white SemiBold text. *(Changed 2026-12-30, T86, after a learner's flag: inside a box the pill was a second highlight for one thing, and at rest its backing looked like a sticker.)*
    - **Highlight:** one focus per beat (T57: up to 3 parts acting as one, each with its own halo and pill), drawn as in sketch F. A soft halo grows behind the part the narration reaches: one rounded tile in the halo colour behind the part's whole outline (a selected-chip look), not a glow on each of its lines. A part that is only lines (an arrow, a ray) gets a glow along its line instead, and a part that is one filled `path` (a plume, a cell, a landform) gets a glow that follows its outline, since a box around a curved shape looks crude. *(Added 2026-12-02, T23c.)* A part made only of `text` shapes (a code panel, a line of code) gets no halo: its panel turns the code primitive's line band (`codeHighlight`) with an accent outline, so code being read looks the same in a drawing as in a `code` scene. *(Added 2026-12-03 at the user's request.)* A label outside its own box becomes the pill (T86); one inside stays plain. The part keeps its own colour. While something is highlighted on a busy screen (more than 4 labelled things, the crowd threshold), every other part keeps its colour but fades to 40% (shapes and boxes), and its label drops to dim text, which still keeps 4.5:1. On a sparse screen nothing fades: the halo alone finds the focus. A highlighted caption (a free label, with no shape of its own) lights only its pill and fades nothing, since what it names is usually the very parts that would fade. *(Changed 2026-12-05 at the user's request, T40: dimming everything else on every beat faded the parts a caption names, on 122 of the LLM course's 335 highlighted beats.)* Colour coding stays on screen the whole time (Ozcelik et al. 2009). A resting label's backing matches the background, so it reads as plain text but still masks a line it sits on. It has none on a filled box or a highlighted part's halo, where the background's colour would show (T86); every hue's text keeps 4.5:1 on every tint and on the halo (tested), for which orange, green and teal were darkened slightly. *(Changed 2026-12-02 at the user's request, to match sketch F: other parts used to return to grey, which drained the colour from most frames, and the halo used to thicken every line, inner lines included.)* The highlighted part also differs from the others in lightness, not only in hue, so the cue survives colour blindness. This is a picture cue, and picture cues did slightly better than text cues (Alpizar et al. 2020). Signaling helps most with low prior knowledge (Schneider et al. 2018). The same cue is used on every box that can be highlighted (flow and cycle nodes, stack layers, compare panels; `boxLook` in `FlowDiagram.tsx`), so one cue means one thing in every scene type. Labels there sit inside their boxes, so they stay plain (T86). Arrows are drawn above boxes so a halo never hides an arrowhead.
    - **Motion:** calm and quick, no overshoot (the springs rule above). The halo grows in about 300 ms, others settle in about 250 ms. No decorative motion.
  - **Brand: owl mark and bookends** (designs approved 2026-12-02; full sub-spec in [specs/brand-identity.md](specs/brand-identity.md), [ADR 0012](adr/0012-renderer-owned-bookends.md)).
    - **Mark:** a blue owl face: head `#1967d2`, face `#e8f0fe`, eyes and beak `#202124`. On dark backgrounds the head is `#8ab4f8` and the face `#f8f9fa`.
    - **Wordmark:** "Visually Learn Anything" in Google Sans Flex Medium, with "Visually" in blue.
    - **Bookends:** every video gets a 3.0 s intro (the title from `lesson.topic`, large, under a small lockup) and a 3.0 s outro (the lockup and "Sources are listed with this video"). Both are silent and use the settle spring.
    - **Watermark:** every lesson scene carries a small lockup (a ~40 px owl and the 30 px wordmark, in brand colours) at 60% opacity, right-aligned at x = 1760 and centred at y ≈ 1030. That's in the bottom margin, outside the safe area and the timeline band (ADR 0009). It never animates.
    - **Blue rule:** brand blue is the highlight blue, so the in-lesson watermark is small, kept in the margin and faded to 60%, so its blue doesn't read as a highlight.
    - **Time and words:**
      - The bookends count toward the 6:00 cap, so lesson content gets at most 5:54.
      - The intro card keeps the 12-word limit: the wordmark's 3 words plus a title of at most 9.
      - Every caption cue shifts by the intro's length.
    - **Evidence:** the 3 s lengths are a product choice. No peer-reviewed source on branded-intro length was found (searched 2026-12-02), so no rule about it is added to the table above.

## Commands

```bash
# one-time (all commands run from the repo root)
npm ci

# load plugin locally while developing
claude --plugin-dir .

# pipeline steps (the skill runs these; also runnable by hand)
node scripts/validate.ts vla-out/rag/storyboard.json
node scripts/tts.ts vla-out/rag/storyboard.json [--engine=local]  # writes vla-out/rag/audio/<hash>.wav and each beat's audio + durationInSeconds
node scripts/captions.ts vla-out/rag/storyboard.json        # writes vla-out/rag/video.srt (run after tts)
node scripts/sources.ts vla-out/rag/storyboard.json         # writes vla-out/rag/sources.md
npx remotion render Lesson vla-out/rag/video.mp4 --props=vla-out/rag/storyboard.json --public-dir=vla-out/rag
node scripts/smoke.ts vla-out/rag                           # narration, video, captions and sources agree

# preview while building primitives
npx remotion studio

# tests and type check
node --test
npx tsc --noEmit
```

## Project Structure

```
VisuallyLearnAnything/
  .claude-plugin/plugin.json
  skills/visually-learn/
    SKILL.md                    → the pipeline instructions Claude follows (steps 1–7)
    references/rubric.md        → the 13-principle table above, as a checklist
    references/lesson-template.md → Merrill skeleton + Bloom verb list
  package.json, package-lock.json → the only dependency manifest (ADR 0002)
  tsconfig.json                 → erasableSyntaxOnly, allowImportingTsExtensions, noEmit (ADR 0003)
  remotion.config.ts            → entry point renderer/index.ts, Rspack; CLI reads it from the cwd only (ADR 0002)
  renderer/                     → Remotion source
    index.ts                    → registerRoot (Remotion entry point)
    src/Root.tsx                → registers <Lesson>; duration from calculateMetadata
    src/Lesson.tsx              → maps video.scenes → primitives, <Audio> per beat
    src/primitives/*.tsx        → title, term-card, flow-diagram, compare, code, prompt, quiz, recap, illustration, cycle, stack, chart
    src/storyboard.ts           → zod schema (single source of truth for the format)
    src/kit.ts                  → the kit: reusable drawn things as shape data (T13, ADR 0005)
  scripts/validate.ts           → schema + mechanical rubric checks
  renderer/src/quiz.ts          → zod schema for quiz.json (ADR 0013, specs/quiz.md)
  scripts/quiz-mark.ts          → marks a quiz; shared by the page and the tests
  scripts/quiz-page.ts          → the quiz page's behaviour, inlined into quiz.html
  scripts/quiz.ts, scripts/validate-quiz.ts → quiz.html writer and quiz checks
  renderer/src/reading.ts       → zod schema for reading.json, word counts, inline marks (specs/reading.md)
  scripts/reading.ts, scripts/validate-reading.ts → reading.html writer (figures via stills.ts's renderFrames) and reading checks
  renderer/src/course.ts        → zod schema for course.json, the outline (specs/curriculum.md)
  scripts/validate-course.ts    → outline checks: ids, item order, alignment
  scripts/module.ts             → starts each item's file from the outline; writes the module's index.html
  skills/visually-learn-course/SKILL.md → the module run: outline backwards, approval, videos, reading, quiz, index
  scripts/page.ts               → the page shell quiz.html and reading.html share: colours, escaping, CSP
  scripts/tts.ts                → per-beat narration
  scripts/captions.ts           → video.srt
  scripts/sources.ts            → sources.md
  scripts/stills.ts             → sampled frames (start, middle, end of each beat) and their measured geometry (runs Remotion from the plugin root)
  scripts/lint.ts               → geometry lint over those frames: overlaps, halos, off-canvas, overflow, remnants (ADR 0006)
  skills/visually-learn/references/critic.md → the critic subagent's brief and JSON output format
  scripts/smoke.ts              → checks a finished run: audio, video length, captions, sources
  scripts/kit.ts                → writes references/kit.md, the kit catalogue the skill reads (T13c)
  test/*.test.ts                → node:test
  examples/rag/storyboard.json  → golden example
  claude/                       → Claude-generated planning: SPEC.md, specs/ (sub-specs), plan.md, todo.md, adr/
  docs/                         → docs about the project itself (users, contributors)
  CLAUDE.md                     → repo rules for Claude
```

## Storyboard format (code style by example)

`lesson` holds everything a future readings or course format would reuse. `video` holds the video-specific scenes. See [ADR 0001](adr/0001-separate-lesson-from-video.md).

```json
{
  "lesson": {
    "topic": "How RAG works",
    "learner": { "prior": "some", "goal": "gist" },
    "objectives": ["Explain how retrieval grounds an LLM's answer in external documents"],
    "sources": [
      { "id": "s1", "title": "Lewis et al. 2020, Retrieval-Augmented Generation…", "url": "https://arxiv.org/abs/2005.11401" }
    ]
  },
  "video": {
    "scenes": [
      {
        "id": "mechanism",
        "role": "demonstration",
        "primitive": "flow-diagram",
        "nodes": [{ "id": "q", "label": "Your question" }, { "id": "db", "label": "Vector index" }, { "id": "llm", "label": "LLM" }],
        "edges": [["q", "db"], ["db", "llm"]],
        "beats": [
          { "narration": "First, your question gets turned into a vector…", "highlight": "q", "sources": ["s1"] },
          { "narration": "Then the index returns the closest passages…", "highlight": "db", "sources": ["s1"] }
        ]
      }
    ]
  }
}
```

Conventions:
- Files use kebab-case. Scene and beat ids are kebab-case.
- Narration is plain text with no SSML.
- `icon` (optional, on a flow-diagram node, a compare panel or a term card) names a Phosphor icon, e.g. `"database"`, shown above the label. Use it only when the label names a concrete thing with a recognisable look. The validator rejects names Phosphor doesn't have.
- `illustration` scenes draw on a 1600×880 canvas (the safe area). They hold `parts`, each with an `id`, `shapes`, and an optional `label` placed at `labelAt: [x, y]`. Shapes take `fill` and `stroke` from `none`, `surface`, `fill`, `line` and `text`. A beat's `highlight` names a part. A beat's `move` (`{ "piston": { "y": 200 } }`) offsets parts from where they're drawn; `rotate` (degrees) turns a part around its `pivot: [x, y]`. A move holds until a later beat moves that part again.
- *(T11)* A beat's `show: ["part-id", …]` makes those parts appear on that beat; a part named in any `show` is hidden before it. A shape may be `{ "shape": "icon", "name": "server", "x", "y", "size" }`, a Phosphor icon drawn in the part's colour, its body filled with the part's tint. `color` (optional, on a part, flow-diagram node, cycle node, stack layer or compare panel) names a palette hue; strokes and text use its dark shade and fills its light tint.
- *(T12a)* A shape may be `{ "shape": "grid", "x", "y", "cell", "values": [[…], …], "shade"? }`: a grid of numbers or short strings laid out by the renderer, one value per square cell. `null` leaves a cell empty and see-through, so a later part can lay new values over it (a feature map filling in). `shade: true` darkens cells by value (darker = larger) and `shade: [min, max]` fixes that scale across parts. Text on shaded cells is black or white, whichever reads better (≥ 4.5:1 at every shade, tested). Values are shown verbatim, like code, so they don't count toward the 12-word limit. The validator fails cells too small for their longest value (text under 24px).
- *(T36, schema change, approved 2026-12-05)* A `text` shape may set `plain: true` when its lines are words, not code (a typed prompt, a message): the same panel and font, but no syntax tint, so "for" or "this" in a sentence isn't coloured as a keyword. Leave it out for code, a command or a formula. *(Since T80, 2026-12-29, no box is tinted without a `lang` or `file`, so `plain` changes nothing; it stays valid.)*
- *(T21c, schema change, approved 2026-12-02)* An illustration scene may have `timeline: ["1440", "1470", "1500"]` (2–6 marks, at most 3 words each), and a beat may have `time: "1470"`. The renderer draws the marks as an evenly spaced strip along the bottom of the canvas, and a marker slides to the beat's mark and holds until another beat moves it (before any `time`, it sits on the first mark). The strip owns the bottom 120px: the validator fails parts or labels drawn there, and a `time` that isn't a mark. Marks count as on-screen text. A scene reusing the drawing shows the strip as that scene ended. See ADR 0009.
- *(T21b, schema change, approved 2026-12-02)* A move may hold `scale` (above 0, at most 10; 1 is as drawn): the part grows or shrinks around its `pivot`, or its box's centre when it has none (a rising dough, a bubble growing as it rises). It eases in and holds like `x`, `y` and `rotate`. The part's label keeps its place relative to the part (it moves out as the part grows), and arrangement arrows follow the scaled box. Strokes scale with the part. The validator fails scaling a part that is only lines and has no pivot.
- *(T20b)* A shape may be `{ "shape": "text", "x", "y", "text", "size"?, "stroke"? }`: verbatim lines (code, a command, codons, a formula) in the `code` primitive's look at drawing scale: a surface panel outlined in the part's line, JetBrains Mono at `size` (default 36px), tinted only when a `lang` or `file` says what it is (T80), its top-left at (x, y) and its size measured from the text. It moves, shows and highlights with its part like any shape. Shown verbatim like code, so its words don't count toward the 12-word limit. The validator fails a block that runs off the canvas or a size under 24px. One look only, no `kind`: a free-standing plain label is a different need (a part with only a label), not a text block.
- *(T20c, T20d)* An illustration scene, or a scene's `drawing` (for its own parts), may have `arrange: [{ "parts": [ids…], "as"?: "row" | "column" | "ring", "in"?: id, "at"?: [x, y], "gap"?: 40, "arrows"?: false }]`: the renderer places the listed parts in order, centring each part's box on its slot, inside the `in` part's box or around `at`. Parts are drawn in their own coordinates and moved there with their labels, as a base pose, so beats' move, show and highlight work unchanged. `arrows` draws one between each item and the next while both are shown. The validator fails unknown ids, a part in two arrangements, and a group that doesn't fit its container or the canvas. See ADR 0007.
- *(T21d, schema change, approved 2026-12-02)* An illustration scene, or a scene's `drawing`, may have `arrows: [[from, to], …]`: free arrows between any two parts, drawn like an arrangement's arrows (straight, box edge to box edge, shown while both ends are). They cover arrows that point back (a commit to its parent) or branch (two items from one), which an arrangement's chain can't. A drawing that reuses another (`drawing.from`) keeps its arrows. The validator fails an unknown end, an arrow to itself, and an end with no solid shape.
- *(T21e, schema change, approved 2026-12-02)* A part's `shapes` may be left out (or empty) when it has a `label`: a free-standing label ("This year") that shows, moves and highlights like any part, with no dummy shape under it. The validator fails a part with neither shapes nor a label. It has no box, so it can't be arranged or be an arrow's end.
- *(T22a, approved 2026-12-02)* Labels are placed by the renderer, with `labelAt` as a hint. At each beat's end, one shared function (`placeLabels`, used by the renderer, validator and stills) keeps the hint if it's inside the label's own part and clear. Otherwise it takes the side the scene's labels share (below, above or right, whichever leaves the fewest labels elsewhere; T56, ADR 0018), then the first clear slot of eight just outside the part's box, then eight one label-height further out. Clear means inside the safe area and above the timeline band, off other labels, and not across any shown shape's edge or line. A label keeps its slot between beats while it stays clear, and eases when it changes. While its own part holds still, it also keeps clear of every halo, part and line shown in that stretch of beats where it can, so a highlight walking along a row doesn't bump it off its slot and back (T37). An arrow blocks labels only where it's drawn, from edge to edge, not along the centre-to-centre line (T35). If nothing is clear, it stays at the hint and the validator reports it. This is candidate-position label placement (Christensen, Marks & Shieber 1995, *ACM Transactions on Graphics* 14(3), 203–232), limited by spatial contiguity: a label never moves further than two slots from its part. `labelAt` is optional (candidates start below the part). A label that changes slot fades out and back in rather than sliding across parts. A label never lands on an icon, art or kit drawing (unless its hint puts it wholly inside one), and sits inside another part only when its own part is inside that part too. Lint judges lines, polylines and curves by their points, the same test placement uses. See ADR 0010.
- *(T12b)* Title, prompt, recap and quiz scenes take an optional `drawing: { "from"?: "<scene-id>", "parts"?: [...] }`. `from` names an earlier illustration scene; its parts come back as that scene ended (every move applied, hidden parts still hidden). `parts` adds new ones on top, drawn above the reused parts (an answer on the picture). Beats' `show`, `move` and `highlight` work on both. With a drawing, the scene's text moves to a band across the top and the drawing's visible box is fitted below it, never enlarged (T29); when the scene before showed the same drawing, it glides there instead of fading in again (T31); without one, the scene looks as before. The validator checks that `from` is an earlier illustration, that part ids don't clash, and that shows, moves and highlights name drawing parts. Labels on a scene's own parts count as on-screen text.
- *(T12d)* A beat may hold `steps: [{ "move"?: {…}, "show"?: [...] }, …]`: changes spread evenly across the beat's narration, each settling before the next, for a mechanism that runs many times (a window striding across a grid, a packet hopping router to router). *(T67, 2026-12-24)* With exactly one step per later sentence, each step lands as its sentence starts instead (`{}` changes nothing). Step moves hold like beat moves, and a part shown on a step stays. The beat's own `move` and `show` land at its start, before the steps. The validator checks step moves and shows like beat ones.
- *(T76, schema change, approved 2026-12-29)* A `terminal` shape is a panel of fixed size that keeps its history: `text` shapes with `in: "<its part's id>"` stack in it in the order beats show them, and the oldest rows slide out when it's full. A `text` shape with `file` or `lang` is drawn as an editor with a name tab. Their words are verbatim, so they aren't counted. An entry's `marks` name pieces of it that a `highlight` can light (T79). Rules and limits: [specs/video-code-frames.md](specs/video-code-frames.md).
- *(T26c, schema change, approved 2026-12-03)* A beat or step may hold `run: { "<part-id>": <line> | null }`: line `line` (from 1) of that part's code panel is running. The renderer gives that line the code primitive's band (`codeHighlight`) and draws a pointer in the panel's left margin, both sliding to the new line as it changes. It holds until a later `run` changes it; `null` clears it. The part must be one `text` shape. The validator fails an unknown part, a part that isn't one text shape, a line past the panel's last line, and more than one running line at once. It replaces the hand-placed pointer polygon of the code-trace pattern. A scene that reuses a drawing starts with no running line.
- *(T27a, schema change, approved 2026-12-03)* A step may hold its own `highlight`. It lights from that step on and holds for the beat's later steps, so the highlight lands when the thing it names happens (a card moves into a box, then the box lights), not before it (signaling; temporal contiguity).
- *(T27b, schema change, approved 2026-12-03)* A `move` may set `opacity` (0.1–1): the part fades partway and holds, like any move, for things that weaken over time (a memory fading, a signal dimming). Fully gone is still `hide` (representational animation, Höffler & Leutner 2007).
- *(T27c, schema change, approved 2026-12-03)* An illustration may set `schematic: true` when it draws a graph or quantity by hand rather than from a source's data. The renderer writes "Illustration, not real data" in the bottom-left margin, opposite the watermark, on that scene and any scene that reuses its drawing. Facts come from cited sources; a sketched curve must not pass as measured data.
- *(T17)* A beat or step may hold `hide: ["part-id", …]`: those parts fade out on it and stay hidden until a later `show` (a delivered message, so used messages don't pile up; OmniManim's "remnant content"). A drawing reused with `from` keeps hidden parts hidden. The validator checks that hides name drawn parts, that no change both shows and hides a part, and that no beat highlights a hidden part; the lint's `remnant` rule counts a `hide` as a mention.
- *(T16)* Box labels (flow-diagram, cycle, stack, chart) are sized from the font's measured glyph widths (`textWidth` in `layout.ts`), so the widest word always fits on one line. A word too wide for its box even at the smallest font fails the validator (`layout`): shorten it or use fewer nodes.
- *(T13, schema change, approved 2026-12-01)* A shape may be `{ "shape": "thing", "name": "laptop", "x", "y", "size" }`: a kit thing drawn with its top-left at (x, y), `size` wide, its height kept in proportion. Its strokes keep their kit width at any size, as icon shapes do. It is painted in the part's colour like any shape, and it moves, shows and highlights with its part. A kit entry is `{ name, box: [w, h], shapes, labelBox?: [x, y, w, h], about }`: `shapes` use the illustration shape schema (no `thing` inside a thing), `labelBox` is where a label fits inside it (a laptop's screen), and `about` is one line for the catalogue. The validator fails unknown names, and a label placed inside a thing's `labelBox` must fit it, using the same check as rects.
- *(T21a, schema change, approved 2026-12-02)* A shape may be `{ "shape": "art", "name", "x", "y", "size", "detailed"? }`: a fetched drawing of one object, saved by `scripts/art.ts` in `<dir>/art/` with a credit file, drawn `size` wide with its top-left at (x, y), its height in proportion (the file is trimmed to its drawing when saved, and its `box` kept in the credit file). By default it is restyled into the part's surface, tint and line (three mask layers split by lightness), with strokes rescaled so the thickest is 6px at any size; `detailed: true` keeps its own colours and strokes. Both load as images, so no fetched markup enters the page. The validator fails missing files or credit and licences outside CC0, public domain, MIT, BSD, Apache-2.0 and CC-BY. `sources.md` credits every drawing. See ADR 0008.
- *(T11)* A `prompt` scene has an `answer` (≤ 12 words), shown on its last beat.
- A part's label placed inside one of that part's rects, circles or ellipses must fit inside it, estimated at 25px per character plus padding, 60px tall. Otherwise the label's backing covers the outline. Checked by the validator *(added 2026-11-30)*.
- `chart` values (and their `unit`) are on-screen text too: they come from the storyboard's numbers, which are cited facts. Every beat of a chart scene cites a source.
- `pauseSeconds` (optional, on a beat) adds silence after that beat's narration. `audio` and `durationInSeconds` are written by `scripts/tts.ts`, never by hand.
- On-screen text lives only in `label`, `title` or `term` fields, never copied from narration.

## Testing Strategy

- **Unit tests (`node --test`):** the validator rejects each rubric violation, with one fixture per rule. Examples: a 7-minute total, 20 on-screen words, a factual beat with no source, a missing recall quiz, an expert profile that still has a key-terms scene.
- **Render smoke test:** `examples/rag/storyboard.json` renders to an MP4. `ffprobe` confirms the duration matches the sum of the beat audio (±0.5 s) and the `.srt` file parses.
- **Human review, the real bar:** watch the RAG example against `rubric.md` and score each principle pass/fail. Then a cold viewer answers the video's own recall questions: ≥ 2 of 3 correct.
- **Geometry lint:** one failing fixture per `lint.ts` rule (hand-written geometry, no render), plus the DNS and LLM storyboards' known bugs as regression cases.
- **Out of scope:** browser or e2e tests (there's no UI), and coverage targets.

## Boundaries

- **Always:**
  - Cite a source for every factual beat.
  - Run `validate.ts` and the review loop before TTS (TTS costs money).
  - Keep the rubric and the validator in sync with this spec.
  - Pin dependency versions.
- **Ask first:**
  - Adding a primitive or dependency.
  - Changing the storyboard schema.
  - Any rendering approach other than Remotion.
  - Anything that publishes or uploads a video.
- **Never:**
  - Commit API keys or put them in a storyboard.
  - Burn captions into the video by default.
  - Add background music or decorative B-roll (coherence).
  - Use AI-generated images, or images without an open licence.
  - Generate facts without sources.
  - Exceed 6:00.

## Success Criteria

1. `/visually-learn how does RAG work` runs end to end in Claude Code. It produces `video.mp4`, `video.srt` and `sources.md` in `./vla-out/how-does-rag-work/` with no manual steps beyond the two learner questions and the tool-permission prompts.
2. The video is ≤ 6:00 and has 4–8 scenes, each ≤ 60 s. Every factual beat links to a source that is listed in `sources.md`.
3. `validate.ts` passes, and every validator rule has a failing-fixture test.
4. A "none / gist" run and an "expert / use it" run on the same topic produce measurably different videos. The novice run includes a key-terms scene and the expert run doesn't; the expert run is longer and includes an Apply objective.
5. Human review: all applicable Mayer principles in `rubric.md` are marked pass on the RAG example, and a cold viewer gets ≥ 2 of 3 recall questions right.
6. Captions match the narration word for word and parse as valid SRT.

## Open Questions

1. ~~**TTS provider.**~~ **Resolved 2026-11-29:** ElevenLabs API (`ELEVENLABS_API_KEY`). Local TTS was added 2026-12-05 as a free fallback (ADR 0015).
2. **Remotion license.** Remotion is source-available, not MIT for every use. Companies above a size threshold need a company license. If this becomes a product rather than a personal or open-source tool, check https://www.remotion.dev/docs/license before launch.
3. **Caption timing.** The MVP assigns each sentence a time window proportional to its character count within the beat's audio. Word-level timing from TTS timestamps is the upgrade if the captions drift noticeably.
4. **Segmenting in a linear video.** The research supports *learner-paced* segments. An MP4 is system-paced. We approximate with short scenes, chapter markers and "pause here" prompts. A real pause-per-segment player would need a web UI, which is post-MVP.
5. ~~**License.**~~ **Resolved 2026-11-29:** MIT. Remotion stays under its own license, which the README must state.
6. **More icon sets** (raised 2026-12-01). Iconify publishes `simple-icons` (3,476 brand logos, CC0, one colour) and `healthicons` (2,126, MIT) in the same format as Phosphor, so they'd fit `icons.ts` with prefixed names (`"simple-icons:cloudflare"`). Each is a new dependency, so ask first. Logos are trademarks: use one only to name that real product. Not planned until a run needs one.
7. **Icons that keep their own colours** (raised 2026-12-01). Colour emoji sets (`fluent-emoji-flat` MIT, `noto` Apache-2.0) are very recognisable, but they bring their own colours and gradients, which ADR 0004's theme paints and the contrast tests don't cover. Allowing them would need an exception (highlight with a ring, can't be recoloured). Undecided.
8. **Camera moves** (raised 2026-12-01). Zooming in on the part being explained, then back out, would signal like a highlight. It's a schema change and needs a cited rule first. Undecided.
9. **Brand bookends** (raised 2026-12-02, [specs/brand-identity.md](specs/brand-identity.md)).
   - Does the narration start over the intro's hold (f38) or with scene 1? The default is scene 1.
   - Which tagline: "See how things work." or "One idea at a time."? It's used off-screen only.
   - ~~Confirm that a fixed bookend is not a "primitive"~~: confirmed 2026-12-02 (ADR 0012 accepted).
10. **Courses, readings and quizzes** (raised 2026-12-03, sub-spec [specs/curriculum.md](specs/curriculum.md) approved 2026-12-03, ADR 0013 accepted). Macro-to-micro sequencing from Elaboration Theory, backward design, a tailored intake with a pre-quiz, and self-marking quiz pages. Specs go macro to micro; building goes bottom-up (quiz, reading, module, course). Tasks T28a–h.
