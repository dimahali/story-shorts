# Making a Hindi or Urdu version (or writing in Hindi or Urdu)

The goal is not a translation. The goal is a script that sounds as if a native storyteller wrote it in Hindi
or Urdu for a Short: natural spoken words, native word order, the same facts, the same hook strength, the same
feeling. A listener must never sense an English original behind it.

Read `references/scripting.md` first: every rule about hooks, flow and accuracy applies unchanged.

## The procedure

1. **Start the version from the finished video:**
   `node story.mjs new <name>-ur --from <name> --language ur` (or `hi`). This copies the pictures, credits,
   fact check and scene plan, keeps the source script as `research/source-narration.txt`, and writes
   `research/translation.md`: every spoken line and every on-screen text to translate. Nothing is translated
   automatically. (Given only an English script and asked for Hindi/Urdu directly? Fact-check the English as
   usual, then write the version as below.)
2. **Understand before writing.** For each source line, note what it does (hook, stakes, cause, turn,
   payoff, loop) and what the viewer should feel. You translate the job and the feeling, not the words.
3. **Write the script fresh** in spoken Hindustani (below), sentence by sentence, doing the same job in the
   same order. Join, split or re-order sentences whenever the language flows better that way.
4. **Rebuild the hook natively.** It must still end by ~3 s, keep the strongest concrete fact (usually the
   number) at the front, and open the same question. Hindi and Urdu put the verb last, so the sentence ends on
   the action: "22 साल तक वो एक पहाड़ तोड़ते रहे।" / "22 سال تک وہ ایک پہاڑ توڑتے رہے۔"
5. **Keep the facts identical.** Every number and name matches `research/facts.md` (`check` warns about any
   number without a row). Do not add colour, drama or detail that the source did not have.
6. **Back-translate.** Translate your version back into plain English, line by line, in the "Back-translation"
   section of `research/translation.md`, and compare it with the source: nothing added, nothing lost, the
   same tone. Fix every difference that matters.
7. **Read it aloud in your head as a native listener.** Any word a native speaker would not say in
   conversation, any English sentence shape, any wrong gender or respect form: rewrite it.
8. **Then on-screen text and timing.** Translate every on-screen text from the *new* narration (the word the
   viewer hears at that moment), not from the English overlay. Set every `"at"` phrase to words that are
   really spoken in the new `narration.txt`, and re-order scenes or overlays if the word order moved them.
   Fill the table in `research/translation.md` as you go.
9. **Record and check** as usual (`narrate`, `check`). Fix every `LANGUAGE`, `SCREEN`, `ACCURACY`, `HOOK`
   and `SCRIPT` warning.
10. **Report** the translation choices that matter (words kept in English, idioms replaced, names spelled by
    sound) and ask the user to have a native speaker listen once before publishing.

## Register: everyday spoken Hindustani
Write the language people speak, the language of a good storyteller or a news anchor speaking naturally,
not the language of textbooks. Prefer words that Hindi and Urdu speakers share.

| Too bookish (avoid) | Natural (use) |
|---|---|
| तत्पश्चात, उपरांत / بعد ازاں | फिर / پھر |
| चिकित्सा सहायता / طبی امداد | इलाज, मदद / علاج، مدد |
| अत्यंत, अत्यधिक / نہایت، بے حد | बहुत / بہت |
| प्रारंभ किया / آغاز کیا | शुरू किया / شروع کیا |
| निवास करते थे / سکونت پذیر تھے | रहते थे / رہتے تھے |
| मृत्यु हो गई / وفات پا گئیں (fine in news, stiff in a story) | वो नहीं बचीं, गुज़र गईं / وہ نہ بچ سکیں، چل بسیں |

- Urdu for a Pakistani audience: no Hindi-only words ("سمادھی" → "یادگار", "مزار" for a shrine).
  Hindi for an Indian audience: no heavy Persian ("بعد ازاں"-style) or Sanskrit (तत्पश्चात) vocabulary.
- India is "भारत" in Hindi and "بھارت" in Urdu.

## What is not translated
- **Names of people, places and organisations:** spell them by sound in the target script, never translate
  their meaning. Get the aspirates and retroflex letters right: ph फ / پھ, th थ / تھ, dh ध / دھ, bh भ / بھ,
  kh ख / کھ, gh घ / گھ; ट / ٹ, ड / ڈ, ड़ / ڑ. "Falguni" (फाल्गुनी) → "پھالگنی", "Dashrath Manjhi" →
  "दशरथ मांझी" / "دشرتھ مانجھی". Search the name in the target language once to confirm the usual spelling.
- **Loanwords people really say:** truck, doctor, hospital, police, bus, phone, video, station, mobile,
  ticket, school. Keep them, written in the target script: ट्रक / ٹرک, डॉक्टर / ڈاکٹر, अस्पताल / ہسپتال,
  पुलिस / پولیس. Never replace them with a pure word nobody uses (आरक्षी for police, चलभाष for mobile).
- **Units and measures:** किलोमीटर / کلومیٹر, मीटर / میٹر, as people say them. Convert miles or feet to
  metric only with the converted number added to `research/facts.md`.
- **Brand and product names, titles of works:** as they are known locally.

## Meaning over words
Translate what a phrase means and does, with the expression a native speaker would use:

| English | Word for word (wrong) | Natural |
|---|---|---|
| Rock by rock. | पत्थर द्वारा पत्थर / پتھر بہ پتھر (stiff) | एक-एक पत्थर करके। / ایک ایک پتھر کر کے۔ |
| Help was too far away. | सहायता बहुत दूर स्थित थी। | मदद बहुत दूर थी। / مدد بہت دور تھی۔ |
| She died. | वह मर गई। (blunt, disrespectful) | वो नहीं बचीं। / وہ نہ بچ سکیں۔ |
| So, what is your mountain? | तो, क्या है आपका पहाड़? | तो बताइए, आपका पहाड़ कौन-सा है? / تو بتائیے، آپ کا پہاڑ کون سا ہے؟ |
| It broke her heart. | इसने उसका दिल तोड़ा। | उनका दिल टूट गया। / ان کا دل ٹوٹ گیا۔ |
| It was a piece of cake. | यह केक का टुकड़ा था। | ये बाएँ हाथ का खेल था। / یہ بائیں ہاتھ کا کھیل تھا۔ |
| It was in 1960 that he began. | यह 1960 में था कि उन्होंने… | 1960 में उन्होंने शुरुआत की। / 1960 میں انہوں نے شروعات کی۔ |
| He was given an award. (passive) | उनको एक पुरस्कार दिया गया था। | उन्हें इनाम मिला। / انہیں انعام ملا۔ |

- **Connotation matters.** Pick the word that carries the source's feeling. "Freckles" is often rendered
  झाइयाँ / جھائیاں, which suggests blemishes; in a love story about freckles as beauty, a word like
  "नन्हे-नन्हे तिल" / "ننھے ننھے تل" keeps the tenderness. When no word fits, describe it briefly.
- **A famous or central quote** is translated for its image and rhythm, as a line a poet would say, and
  kept short enough to appear on screen. Say in the report that it is your rendering.
- **English idioms with no local twin** are replaced by plain meaning, never by an invented saying.

## Grammar that machine translation gets wrong — check every verb
- **Respect:** real adults, elders and the dead take the respectful plural: वो थे / وہ تھے, उन्होंने /
  انہوں نے, उनकी पत्नी / ان کی بیوی. Children can take the singular. A convicted criminal is usually told
  in the singular (वो गया / وہ گیا), as news and crime storytellers do; his victims keep the respect.
- **Address the viewer as आप / آپ**, never तुम / تم or तू / تو.
- **Gender and number agreement:** the verb agrees with its subject (or object, after ने / نے): "वो घायल हो
  गईं" (respected woman), "रास्ता बन चुका था", "डाक टिकट जारी किया". Read each verb once only for this.
- **Postpositions** (में, को, से, ने / میں، کو، سے، نے) in the right place; no English word order.

## Rhythm and length
- Hindi and Urdu run about 10–20% longer than English for the same content. Cut a beat rather than speeding
  the voice past +10%. Target 30–50 s, as in English.
- One idea per sentence; split long English sentences in two. End sentences with । (Hindi) or ۔ / ؟ (Urdu);
  Urdu commas are ، . These marks drive the pauses and the captions.
- Numbers as digits (22, 1982): the voice reads them in the language, and `check` can match them to sources.

## Spelling
- **Urdu letters, not Arabic look-alikes:** ک (not ك), ی (not ي or ى). `check` warns. Use ہ for the final
  "h" sound and ھ only in aspirated letters (بھ، پھ، تھ، کھ). ے for a final -e (بڑے), ی for -i.
- **Hindi:** nukta in Urdu-origin words where it is commonly written (ज़रूर, सफ़र, ग़रीब): be consistent
  within a script. गाँव with chandrabindu. Loanwords in Devanagari.
- **One script only.** No English letters in a Hindi or Urdu narration or on-screen text (`check` warns):
  names and loanwords are written in the target script.
- A name the voice reads wrongly goes in `"pronounce"`, spelled phonetically in the same script.

## On-screen text in Hindi and Urdu
- The headline is the key word the viewer hears at that moment, taken from the new narration: 1–4 words
  (Urdu 1–3). Chips up to 6 words. Never an English capital-letter headline in a Hindi/Urdu video.
- The engine ships Noto Sans Devanagari and Noto Nastaliq Urdu, draws Urdu right to left, keeps numbers on
  the reader's side and widens Urdu word spaces. Do not add direction marks or extra spaces yourself.
- Urdu Nastaliq is tall: at most three text rows on a plate.
- Stand-in labels and the unverified notice are translated by the engine (ILLUSTRATIVE PHOTO → सांकेतिक तस्वीर /
  علامتی تصویر; also SAME MODEL, SIMILAR INSECT, SIMILAR SPECIES, REPLICA, MODEL, SAME PLACE TODAY, ILLUSTRATION,
  UNVERIFIED STORY). Any other label needs a scene `"label"` written in the language; `check` warns otherwise.
- Units: miles → किलोमीटर / کلومیٹر for Indian and Pakistani viewers, rounded the same way as the source
  ("2,000 miles" → "3,000 किलोमीटर"), with the conversion as its own row in facts.md (`check` matches numbers).

## Checklist before recording the version
1. Read aloud, it sounds like a native storyteller; no word a native speaker would not say.
2. The back-translation matches the source: same facts, nothing added, nothing lost, same tone.
3. The hook ends by ~3 s and opens the same question.
4. Respect forms, gender and number agreement are right in every sentence; the viewer is आप / آپ.
5. Everyday words, not bookish ones; loanwords kept where people say them; names spelled by sound.
6. One script throughout; Urdu uses ک and ی.
7. 30–50 s; one idea per sentence.
After `check`: no `LANGUAGE`, `SCREEN`, `ACCURACY`, `HOOK` or `SCRIPT` warning left.
