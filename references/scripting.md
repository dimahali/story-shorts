# The script

## The hook decides everything
Shorts are ranked largely on how many viewers stay instead of swiping. Aim for 70%+ "viewed vs swiped away":
that is won or lost in the first 1–3 seconds. Write the hook before the rest of the script.

1. **Write three hooks, keep the strongest.** Read each in your head at speaking speed; it must be over by ~3 s
   (4–12 words). Tell the user which one you chose; list the other two in your report so they can swap.
2. **Hook patterns that hold viewers:**
   - *Outcome first, story second:* "One night, he saved her. Four years later, she saved him."
   - *Contradiction:* "This lump of corroded bronze is a computer."
   - *A number that should not be possible:* "She survived 11 days alone in the jungle. She was 17."
   - *Stakes in the viewer's own terms:* "Your phone has more power than the Apollo computer. By a million."
   - *An open question you answer only at the end:* "Why did a stranger's sentence stay with her for 35 years?"
3. **Never open with:** a greeting, "Did you know", "In this video", "Have you ever", the title read out,
   background ("In 1912, in a small village…"), or a disclaimer / source line ("This viral story…").
4. **Sentence two raises the stakes or opens the loop.** Framing lines (unconfirmed, source) come after it,
   in one short sentence, never in the first ~4.5 s. The on-screen UNVERIFIED tag already does the rest.
   Attribution inside the story ("a husband says", "as the story goes") counts as saying it is unconfirmed.
5. **The first frame is the hook in pictures:** the brightest, most striking image of the set, with the hook
   as a 2–4 word headline on screen by 0.5 s. No title card, no fade-in from black, voice from the first frame.
6. **Hold them after the hook:** something new on screen every 2–3 s; save the payoff for the last 5 s; the
   last line should loop back to the first ("Would you have stopped the truck?" over the opening truck).
7. **Length:** 30–50 s is the sweet spot. Over 58 s, cut a beat: every extra second lowers completion.
8. **Title = the hook's promise, not its answer.** Do not reveal the payoff in the title.

`check` measures the parts it can (first sentence by ~3 s, voice starts at once, no framing in the first
4.5 s, nothing static for > 4.5 s, length, tail) and prints them as `HOOK` / `RETENTION` warnings. Fix them.

## Hindi and Urdu
`node story.mjs new <name> --language hi` (or `ur`). Write the script in the language itself, in Devanagari for
Hindi and Urdu script for Urdu (not Roman Urdu): everyday spoken Hindustani, short sentences, respectful plural
for real people ("वो … करते रहे" / "وہ … کرتے رہے"). End sentences with । (Hindi) or ۔ / ؟ (Urdu); the
pause timing reads them. Write numbers as digits ("22 साल", "1982 تک"): the voice reads them in the language.
- Voices (default female): `hi-IN-SwaraNeural`, `ur-PK-UzmaNeural`, `ur-IN-GulNeural`; male:
  `hi-IN-MadhurNeural`, `ur-PK-AsadNeural`, `ur-IN-SalmanNeural`. Set `"voice": {"name": …}` in story.json.
- The Hindi voice is slower: if `narrate` says it is long, try `"rate": "+10%"` or cut a beat. Urdu at +0%.
- On-screen text: headlines, chips and `"at"` phrases in the same script as the narration. The engine ships
  Noto Sans Devanagari and Noto Nastaliq Urdu and lays Urdu out right to left by itself.
- Urdu Nastaliq is tall: use at most three text rows on a plate; `check` stops on any overlap.
- Ask the user (or a native speaker) to read the script once for idiom before publishing; say so in the report.

## Female or male voice (any language)
English female: `en-US-AvaMultilingualNeural`, `en-US-EmmaMultilingualNeural`. Male (default):
`en-US-AndrewMultilingualNeural`. Set it in `story.json` → `"voice": {"name": "…"}` or `new --voice …`.

## Shape (30–50 s, 80–130 words)
1. **Hook — first sentence, under 3 seconds** (see above). A concrete, surprising statement about a thing the viewer can
   see: "This lump of corroded bronze is a computer." Not a greeting, not "Did you know", not the title read out.
2. **Stakes — second sentence.** Why it is strange or matters: "And it is two thousand years old."
3. **Story beats.** One fact per sentence, in the order a person would discover them. Each beat should make
   the next question obvious. Put the most surprising detail late, not first.
4. **Turn.** One "but", "then" or "until" moment near the middle that changes the picture.
5. **Ending.** A payoff or an honest open question. A question the viewer can answer in the comments helps.
   No "like and subscribe" inside the story.

## Writing for the ear
- Sentences of 6–14 words. One idea each. Full stops, not commas.
- Concrete nouns and active verbs: "divers pulled it from a wreck", not "it was subsequently recovered".
- Round numbers the way people say them; keep exact ones only when the exactness is the point.
- No lists of three adjectives. No "incredible", "mind-blowing", "shocking": show the fact instead.
- Read it aloud in your head at 155 words per minute: words ÷ 2.6 ≈ seconds.
- Names that the voice may mispronounce go in `"pronounce"`.

## Pauses are part of the script
- Blank line = a new thought (about 0.7 s). Use one after the hook and before the ending.
- `[pause]` = half a second more. Put it before the reveal ("These are not statues. [pause] They were people.")
  and after a question. `[beat]` = a full second; at most once per video.
- Lists read fast on their own: write them as very short sentences ("Whale song. Thunder.").
- Do not pause everywhere: two or three long pauses in 40 seconds is plenty.

## Accuracy
- Each claim is checked against a source you opened in this session and logged in `research/facts.md`.
  Two independent sources for anything surprising. Prefer museums, universities, journals, encyclopedias.
- Words that need proof: first, oldest, only, never, always, proved, exactly, any number, any date, any cause.
- Common traps: a popular myth repeated by many sites; a single old newspaper story; confusing discovery date
  with recovery date; "scientists say" with no study; a reconstruction presented as the original.
- If experts disagree, the script says so in plain words. If nobody knows, that is the ending.
- Do not change the user's meaning. List every edit you made, old → new, with the source.

## Worth the viewer's time
- The viewer leaves with one thing they can repeat to a friend: a number, a cause, a name, a "that is why".
  Write that sentence first, then build the script towards it.
- Specific beats vague: "1,500 degrees", "in 1748", "a baker's dog" — not "very hot", "long ago", "an animal".
- Open a question in the first two sentences and answer it late. Do not answer it in the title.
- Cut every sentence that neither moves the story nor sets up the payoff. Feelings are shown by facts, not by
  telling the viewer what to feel ("heart-warming", "you won't believe").
- If the honest version is less dramatic than the viral one, the honest version is the video: "what really
  happened" is itself a hook.

## What keeps people watching
- Something new on screen every 2–4 seconds (cut, headline, stamp, counter, pin).
- The words and the picture agree at every moment.
- No dead second at the start or the end: the last line should loop back naturally to the first.
