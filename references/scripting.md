# Writing the script

A Short lives or dies on its script. Shorts are ranked largely on how many viewers stay instead of swiping
("viewed vs swiped away"; aim for 70%+) and on how many watch to the end. Both are decided by the words:
the first 3 seconds decide whether anyone stays, the flow decides whether they finish.

Work in this order: **facts → the one thing → three hooks → spine → draft → read-aloud pass → final checklist.**
Do not record anything until the final checklist passes.

---

## 1. Facts first, then the one thing
Fact-check before you write (AGENTS.md step 2): a beautiful sentence built on a wrong date is thrown away.
Then answer one question in a single sentence: **what will the viewer repeat to a friend?**
("A man cut a road through a mountain by hand because his wife died waiting for help.")
That sentence is the payoff. Everything in the script either leads to it or is cut.

Also note, before writing:
- **The core emotion** (awe, injustice, kindness repaid, dread, triumph). One per video.
- **The strongest single fact** (usually a number, an outcome, or a contradiction). It goes in the hook.
- **The best image** you have or can get. The hook is spoken over it.

## 2. The hook (0–3 s): write three, keep one
1. Write **three** different hooks, each 4–12 words, each finished within ~3 s when spoken.
2. Score each one: does it name something **concrete**? Is it **surprising** or does it break an expectation?
   Does it **open a question** the viewer needs answered? Can it be **shown** in the first frame?
   Keep the one with the most yeses. Log all three in `research/facts.md` (under the table) and in the report.
3. Patterns that hold viewers:
   - *Outcome first, story second:* "One night, he saved her. Four years later, she saved him."
   - *Contradiction:* "This lump of corroded bronze is a computer."
   - *An impossible-sounding number:* "He spent 22 years hitting one mountain."
   - *Stakes in the viewer's own terms:* "Your phone is a million times faster than Apollo's computer."
   - *An open question answered only at the end:* "Why did one sentence from a stranger stay with her for 35 years?"
4. **Never open with:** a greeting, "Did you know", "Have you ever", "In this video", "Today", the title read
   out, slow background ("In 1912, in a small village…"), a name the viewer does not know yet, or a
   disclaimer / source line ("This viral story…"). `check` flags most of these as `HOOK` warnings.
5. The hook must be **true as worded.** No "every day", "never", "the first" unless the source says so.
   A hook that overpromises loses the viewer at the payoff and earns dislikes.

## 3. The spine (30–50 s, 80–130 words)

| Time | Beat | Job |
|---|---|---|
| 0–3 s | **Hook** | The strongest fact or outcome. Opens a question. |
| 3–6 s | **Stakes** | Why it is strange, hard or important. Sharpens the question ("With just a hammer and a chisel."). |
| 6–12 s | **Who / where, in one line** | Only the context needed to follow: a name, a place, one concrete detail. |
| 12–35 s | **Escalation** | 4–7 beats, each one cause → effect. Every beat raises the stakes or reveals something new. |
| ~60% | **The turn** | One "but", "until", "then" that changes the picture. Hold a `[pause]` before it. |
| last 5–8 s | **Payoff** | The answer to the hook's question, as a concrete fact or image. |
| last line | **Loop** | A short line that sends the viewer back to the start, or a question they can answer in the comments. |

The most surprising detail goes late, not early. The hook promises it; the payoff delivers it.

## 4. Natural flow: how professional scripts read
- **"But" and "so", not "and then".** Join beats by cause: *this happened, so that happened, but then…*
  A list of events in time order ("and then… and then…") feels like a summary; cause and consequence feel
  like a story. Test: between every two sentences you should be able to say "so" or "but".
- **One idea per sentence, 6–14 words.** Spoken sentences that run longer than ~5.5 s lose people
  (`check` flags them). Split at the comma and drop the connective.
- **Vary the rhythm.** Two short sentences, then a longer one. Fragments are fine for impact:
  "He kept cutting. Rock by rock."
- **Spoken words only.** Write how a good storyteller talks, not how an article reads: "help was too far
  away", not "medical assistance was not accessible". Contractions are fine. No parentheses, no semicolons.
- **Concrete over abstract.** Names, numbers, objects, places: "a 55 kilometre trip", "a hammer and a
  chisel", "on a stamp" — not "a long way", "simple tools", "recognition".
- **Show, do not label feelings.** No "heart-warming", "tragic", "you won't believe". State the fact that
  makes the viewer feel it. No hype words (`incredible`, `shocking`, `mind-blowing`): `check` flags them.
- **Pronouns must be clear.** If two people are in the story, use names or roles ("the driver", "the girl")
  whenever "he"/"she" could point to either.
- **One tense, one point of view.** Past tense for the story; present tense only for the loop line.
- **Cut every sentence that neither moves the story nor sets up the payoff.** Read the draft and delete one
  sentence; if nothing is lost, it stays deleted. Repeat.
- **No outro.** No "like and subscribe", no "thanks for watching", no "comment below" inside the narration.
  A real question in the last line is enough to invite comments.

## 5. A story the user gives you (Quora, Reddit, a post, their own words)
- **Keep their meaning and their best lines.** You may cut, reorder and tighten; you may not invent.
  A strong original sentence ("a woman without freckles is like a night without stars") is the centre of the
  video, quoted exactly.
- **Find the outcome and move it forward** into the hook. Raw posts tell events in order; the Short starts
  with the most striking moment and then goes back.
- **First person becomes attributed third person** when the narrator is not the user: "Her husband says…",
  "As the story goes…". Attribution inside the story is enough to show it is one person's account; do not add
  a separate spoken disclaimer ("This was shared on Quora and cannot be verified"). The on-screen
  `"notice": "UNVERIFIED STORY"` covers that.
- **A viral claim about real public events** that could not be confirmed is different: say so once, in one
  short sentence, after the hook ("No newspaper ever reported it."), never in the first 4.5 s.
- **Tell the user every change** to their words that alters meaning, and why. Tightening needs no list.

## 6. Writing for the voice
- Read it at speaking speed in your head: about 2.5 English words per second; words ÷ 2.5 ≈ seconds.
  `check` prints the real rate; 140–170 words per minute is right for Shorts.
- **Numbers as digits** ("22 years", "1982", "5,300"): the voice reads them correctly, the on-screen text
  can show them, and `check` can confirm each one has a source.
- Round numbers the way people say them; keep exact ones only when exactness is the point.
- Names the voice may mispronounce go in `"pronounce"` in story.json, and in the report so the user can listen.
- Blank line = a new thought (about 0.7 s). One after the hook, one before the ending.
- `[pause]` = half a second more: before the reveal and after a question. `[beat]` = a full second, at most once.
- Two or three long pauses in 40 seconds is plenty. Never a `[pause]` between the first two sentences.
- Lists read fast on their own: write them as very short sentences ("Whale song. Thunder.").

## 7. Accuracy
- Each claim is checked against a source you opened in this session and logged in `research/facts.md` with
  its full link. Two independent sources for anything surprising. Prefer museums, universities, journals,
  encyclopedias, major news.
- Words that need proof: first, oldest, only, never, always, every, proved, exactly, any number, any date,
  any cause, any quote.
- **Every number spoken or shown must appear in a facts.md row.** `check` compares them and prints an
  `ACCURACY` warning for any number without a row, and for any number on screen that is neither spoken nor
  sourced.
- When sources disagree, write the safe version ("about 15", "badly hurt") and note the disagreement in
  facts.md. If nobody knows, that is the ending.
- Common traps: a myth repeated by many sites; a single old newspaper story; discovery date vs recovery date;
  "scientists say" with no study; a reconstruction presented as the original; an embellished viral version.
- If the honest version is less dramatic than the viral one, the honest version is the video: "what really
  happened" is itself a hook.

## 8. Worked example (projects/mountain-man)

First draft (weak):
> Have you ever heard of Dashrath Manjhi? He was a poor man from a village in Bihar, India, and he did
> something incredible. After his wife died, he decided to cut a road through a mountain every day for 22 years.

Problems: greeting-style opener; unknown name first; "incredible" labels instead of showing; the payoff
(the road) is given away in sentence two; "every day" has no source.

Final (45 s, 0 warnings):
> He spent 22 years hitting one mountain.            ← hook: number + open question (why?)
> With just a hammer and a chisel.                   ← stakes
>
> Dashrath Manjhi was a poor labourer in Gehlaur, a village in Bihar, India.   ← who / where
> A rocky ridge stood between it and the nearest town.
>
> His wife, Falguni, was badly hurt crossing that ridge. [pause]   ← cause
> Help was too far away. She died.
>
> So in 1960, he picked up a hammer.                 ← "so": consequence
>
> Villagers called him mad.                          ← resistance
> He kept cutting. Rock by rock.
>
> By 1982, the ridge had a passage 110 metres long and 9 metres wide. [pause]   ← payoff
> A 55 kilometre trip became about 15.
>
> In 2016, India put his face on a stamp.            ← recognition
>
> So, what is your mountain?                         ← loop / comment question

## 9. Final checklist — all must be yes before `narrate`
1. The hook is finished by ~3 s, true as worded, concrete, and opens a question.
2. Sentence two raises the stakes; no background, greeting or disclaimer before it.
3. Between every two sentences you can say "so" or "but".
4. No sentence over 14 words (16 at most); none says two things.
5. Every number is a digit and has a row with a link in `research/facts.md`.
6. No hype words, no labels for feelings, no outro.
7. The payoff answers the hook's question in the last 5–8 s; the last line loops or asks.
8. 80–130 words; 30–50 s (never over 58 s).
9. The user's meaning is kept; every meaningful change is listed for the report.
10. You read it aloud in your head once, as a stranger scrolling past. Would you stop? Would you stay?

After `narrate` and `check`, the machine checks confirm the measurable parts: `HOOK`, `RETENTION`, `SCRIPT`
and `ACCURACY` warnings. Fix every one or name it with a reason in the report.

---

## Hindi and Urdu
For a version of an English video, and for any Hindi/Urdu script, also follow `references/translation.md`
(natural, not word-for-word; names and loanwords; respect forms; back-translation).
`node story.mjs new <name> --language hi` (or `ur`); a version of a finished video: `--from <name>`. Write the script in the language itself, in Devanagari
for Hindi and Urdu script for Urdu (not Roman Urdu): everyday spoken Hindustani, short sentences, respectful
plural for real people ("वो … करते रहे" / "وہ … کرتے رہے"). End sentences with । (Hindi) or ۔ / ؟ (Urdu):
the pause timing and captions read them. Numbers as digits ("22 साल", "1982 تک").
- Translate the **meaning and the rhythm**, not word by word. Re-write the hook natively: it must still end by
  ~3 s and open a question. Hindi/Urdu word order puts verbs last; check that every `"at"` phrase in
  story.json is still spoken in the order the scenes need (`check` stops if one is not found).
- Prefer words common to both Hindi and Urdu in speech; in Urdu use Urdu words ("یادگار", not the Hindi
  "سمادھی"; Nastaliq also splits some loan spellings badly).
- Voices (default female): `hi-IN-SwaraNeural`, `ur-PK-UzmaNeural`, `ur-IN-GulNeural`; male:
  `hi-IN-MadhurNeural`, `ur-PK-AsadNeural`, `ur-IN-SalmanNeural`. Set `"voice": {"name": …}` in story.json.
- The Hindi voice is slow, so Hindi projects start at `"rate": "+10%"`; Urdu at +0%. Still long? Cut a beat.
- On-screen text in the same script as the narration. The engine ships Noto Sans Devanagari and Noto
  Nastaliq Urdu and lays Urdu out right to left by itself. Urdu headlines: 1–3 words.
- Urdu Nastaliq is tall: at most three text rows on a plate; `check` stops on any overlap.
- Ask the user (or a native speaker) to read the script once for idiom before publishing; say so in the report.

## Female or male voice (any language)
English female: `en-US-AvaMultilingualNeural`, `en-US-EmmaMultilingualNeural`. English male (default):
`en-US-AndrewMultilingualNeural`. Set `"voice": {"name": "…"}` in story.json or use `new --voice …`.
Pick the voice that suits the story's narrator (a woman's own story often lands better in a female voice).
