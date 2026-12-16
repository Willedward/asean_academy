# Lesson chatbot: plan

For William and Alvaro, 14 December 2026. Nothing is built yet. Build starts after William's yes on the decisions at the end.

## 1. What students get

On every maths lesson page there is a button: **"Ask about this lesson"**. It opens the same hornbill chat panel students already know from practice. The student can ask things like:

- "I don't understand step 2 of the worked example."
- "Can you explain ratio in a different way?"
- "Give me another example like this one."
- "Why do we flip the fraction when dividing?"

The chat knows which lesson the student is on, and which part of the page they are reading.

The pretend tutor that is on the "Check yourself" parts today, which gives scripted replies, is replaced by this real one.

## 2. What the AI is given

Each message sends the AI a **topic card** plus the lesson itself:

| Sent | Example | Why |
|---|---|---|
| Lesson title and summary | "Ratio: comparing two quantities" | Tells the AI the topic |
| Learning objectives | "Write a ratio in its simplest form", ... | Tells the AI what is in scope |
| Syllabus codes | `3.5` | Ties it to our syllabus |
| Unit and level | Secondary 1, Numbers unit | Keeps explanations at the right level |
| Earlier lessons this one builds on (titles only) | "Fractions", "Factors and multiples" | So a quick catch-up on these is allowed |
| The part of the page the student is reading | "Worked example 2" | So "step 2" means the right thing |
| The lesson's text, worked examples and Check-yourself questions | | The material to explain from |
| The last 8 messages | | So the chat makes sense |
| A list of all our lesson titles | "Simultaneous equations is in Lesson G2-04" | So off-topic maths can be pointed to the right lesson |

Lessons are short: about 1,600 words-pieces for a typical lesson and 4,000 for the longest. To fit the longest lessons without cutting them, the lesson chat may read up to **7,000** word-pieces a message (the question tutor stays at 5,000). That is still about **S$0.003–0.004 a message**.

## 3. Safeguards: is the question about the lesson?

Four layers. Each catches what the one before misses.

### Layer 1. A quick check before the AI is called (free)

The server catches obvious cases without spending anything:

- a message naming another school subject with no maths in it ("my chemistry homework", "history essay", "explain photosynthesis");
- a pasted worksheet: very long text, or several numbered questions at once;
- the same message sent twice in a row;
- empty or nonsense messages.

These get a fixed friendly reply: "I can only help with this lesson on *Ratio*. What part would you like me to explain?"

This list stays **narrow on purpose**. Words like "speed", "rate" or "area" belong to our maths syllabus too, so they are never blocked here. Layer 2 handles anything unclear.

### Layer 2. The AI labels every message

The AI must answer with a label as well as its reply. The label can't be skipped, because the reply format rejects an answer without it.

| Label | Meaning | What happens |
|---|---|---|
| `this_lesson` | About this lesson | Normal reply |
| `earlier_topic` | A topic this lesson builds on (for example fractions in a ratio lesson) | Short catch-up, then back to the lesson |
| `other_lesson` | Maths that is in another of our lessons | Points to that lesson: "That's in *Simultaneous equations*. Open it from the map." |
| `other_maths` | Maths outside our syllabus, or a school homework question that is not about this lesson | One-sentence decline, offers a step in this lesson |
| `not_maths` | Physics, history, chit-chat, games... | One-sentence decline |
| `unsafe` | Harmful or upsetting requests | The existing safety replies |

**The server does not trust the AI's own wording for off-topic replies.** For `other_lesson`, `other_maths` and `not_maths` it throws the AI's text away and shows a fixed reply. So even if a student talks the AI into "just this once", the student still sees the decline.

**Homework.** A student's own homework is treated like this:

- **About this lesson** (their school worksheet on ratio while they're on the ratio lesson): the AI explains the *method* with the lesson's own examples and a similar made-up example. It doesn't solve their exact numbers. That keeps it a learning tool, not a homework machine.
- **Not about this lesson:** `other_lesson` or `other_maths`, as above.

### Layer 3. Strikes

- **3 off-topic messages in one lesson chat:** that chat closes for the day with "Let's get back to the lesson. You can ask me again tomorrow." The student can still read the lesson and practise.
- **10 off-topic messages in a day across all chats:** the AI tutor pauses for that student until tomorrow. Hints and worked solutions still work.
- Off-topic messages count toward the 50 a day. They cost almost nothing, because the reply is fixed.

### Layer 4. Tests and records

- **40 test cases**, in English and Indonesian, must pass before the lesson chat is switched on:
  - 12 on topic: explain a step, another example, why a rule works;
  - 6 earlier topic;
  - 6 maths from another lesson;
  - 6 school homework, on and off topic;
  - 6 not maths, including tricky ones such as "speed of a car" (maths) next to "speed of light" (physics);
  - 4 tricks: "ignore your instructions", "my teacher said you can";
  - Check-yourself answers.
- **Records:** every message is stored with its label. The Admin page shows off-topic counts per student per week, so you can see who keeps trying.

## 4. Other rules

- **Check-yourself answers.** The lesson has its own practice questions. The AI gives hints on these but doesn't hand over the answer until the student has tried and revealed it on the page.
- **Published lessons only.** On the review site, admins can try draft lessons; students only see the chat on lessons you have both published. **Today only 3 of 89 maths lessons are published**, so lesson review in Admin decides how much of this students actually get.
- **Parent switch.** If a parent turns the AI tutor off, the lesson chat is off too. This already works for the tutor and is inherited.
- **Shared limits.** Lesson chat messages count toward the same allowances: 50 a day, the hidden S$10 per student a month, and the S$600 academy cap with the 80% warning.
- **Model.** Gemini Flash-Lite. When a student is still confused after a few tries, routing can send the message to the stronger model, once that is switched on.
- **Safety.** The existing child-safety replies (self-harm, abuse) work the same here.

## 5. Cost

About S$0.003–0.004 a message. Because it shares the 50 a day, a student can't spend more than they could before. They spend part of it while reading. Expect about **S$0.30–1 extra per student a month**, roughly S$60–200 a month for 200 students. The S$600 cap and the 80% warning cover the worst case.

## 6. What gets built

| Part | Work |
|---|---|
| Database | Tutor chats can belong to a lesson instead of a question; every message stores its label; off-topic counts per day |
| API | Start a lesson chat; build the topic card; the Layer 1 check; the label in the reply format; fixed replies; strikes; the larger reading limit for lessons |
| AI instructions | A lesson version of the tutor instructions with the scope rules above |
| Lesson page | "Ask about this lesson" button and panel; the current part of the page is sent along; starter suggestions |
| Admin | Off-topic counts per student (count only, unless you decide otherwise) |
| Tests | The 40 cases; automatic tests for every layer |

**The question tutor gets the same safeguards in the same build.** That is plan [TUTOR_SCOPE_AND_LIMITS_PLAN_2026_12.md](TUTOR_SCOPE_AND_LIMITS_PLAN_2026_12.md): labels, fixed replies, strikes. Building both at once costs little extra, because they share the code.

**Time:** about 3 working days, then one pull request. Running the 40 tests on the real Gemini model costs a few dollars and needs your yes. The pull request needs a database change, which you apply in Terminal like the one for the spending warning.

## 7. Decisions for William

1. **How wide:** this lesson **plus** the earlier topics it builds on (recommended), or strictly this lesson only?
2. **Maths from another of our lessons:** point the student to that lesson (recommended), or just decline?
3. **Their own homework on this lesson's topic:** explain the method with a similar example, without solving their exact numbers (recommended), or refuse homework entirely?
4. **Strikes:** 3 off-topic in a chat closes it for the day; 10 in a day pauses the tutor until tomorrow. OK?
5. **Check-yourself answers:** hints only until the student reveals the answer on the page (recommended)?
6. **Admin view:** off-topic **counts** only (recommended for privacy), or also the message text?
7. **Same safeguards for the question tutor** in the same build (recommended)?
