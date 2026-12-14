# AI tutor: staying on topic, stopping spam, and usage limits

Plan for William and Alvaro, 14 December 2026. Nothing here is built yet. Each numbered step needs a yes.

## 1. How the tutor works today

- **No open chat box.** A student can open the tutor only from inside one of our practice questions. Each chat is tied to that question and its lesson, and the tutor is given only those.
- **Instructions:** "Help only with this mathematics question. Decline anything else in one friendly sentence, then offer one small maths step." It must not give the final answer while the answer is locked.
- **Fixed safety replies** for self-harm and abuse messages, in English and Indonesian. These bypass the AI completely.
- **Limits per student** (code defaults, `services/learning_api/src/learning_api/config.py`):

| Limit | Today |
|---|---|
| Messages per day | 10 |
| Tokens per day | 20,000 |
| Cost per month | S$7 |
| Messages per 10 minutes | 20 |
| Longest message the tutor will read | 5,000 tokens |
| Most one reply can cost | S$0.25 |
| Whole academy, per month | S$7,000 |

## 2. What is wrong with this

1. **Staying on topic depends only on the AI following its instructions.** Nothing checks it. A student can paste a homework question or a physics question into the chat, and the AI will probably decline, but not every time. We don't count or record off-topic messages, and none of the tutor tests cover them.
2. **The S$7 is not the limit students hit.** With Gemini Flash-Lite, one message costs about **S$0.003** (a third of a cent), so S$7 is roughly 2,000 messages. The real limit is the **20,000 tokens a day**. Each message reserves up to 6,000 tokens before it is sent, so a student gets only about **3 or 4 messages a day**. That is far too few for a learning tool.
3. **The academy cap of S$7,000 a month is too high for the beta.** It wouldn't catch a fault or abuse in time.

## 3. Staying on our syllabus

There's no perfect filter. The aim is to make misuse pointless and visible.

| Step | What it does | Effort |
|---|---|---|
| A. Keep the chat tied to one question (already done) | There's nowhere to start a general chat. This is the strongest protection. | None |
| B. The AI labels every reply as *on topic* or *off topic* | We can count it. For an off-topic message the reply is one short sentence, so it costs almost nothing. | Small |
| C. Three strikes | After 3 off-topic messages in one chat, that chat closes with a friendly note ("Let's get back to this question"). The student can still practise. | Small |
| D. Spot a different question | The AI also flags when the student's message brings a new question that isn't the one on screen ("Solve 3x + 5 = 20" while working on ratio, or a pasted worksheet). That counts as off topic. Explaining a step of *this* question in their own words is fine. | Small, part of B |
| E. 20 test cases | Physics, other school homework, a different maths question, chit-chat, "ignore your instructions", in English and Indonesian. They must all pass before the tutor goes live for the beta. | Small |
| F. Admin view | Off-topic count per student per week, so we can see who is trying it. No message text is shown unless we decide to. | Medium, can wait |

Why not a second AI as a filter in front? It would double the cost and slow every reply, and B + D do the same job in one call.

## 4. Stopping spam

Mostly in place already. Add:

- At least **5 seconds** between messages from the same student.
- **Refuse the same message sent twice in a row**, without calling the AI.
- **Off-topic messages count** toward the daily allowance (they already cost a message).
- A shorter longest message: **1,500 characters**. Enough for any working, too short for a pasted worksheet.

## 5. Should we cap, and how much?

**Yes, cap it, but show students messages, not money or tokens.** Children understand "12 of 30 tutor messages left today". They don't understand tokens or dollars.

| Option | For | Against |
|---|---|---|
| No cap | Simplest | One student or a script can run up the bill; we can't predict cost |
| Money cap only (today) | Protects us | Students can't see it; it hits without warning |
| **Daily message allowance (recommended)** | Easy to understand, resets every day, cost is predictable | A very keen student may hit it some evenings |
| Tokens / credits to spend | Could be sold later as extra packs | Complicated for a beta; students hoard them or spend them all in one night; needs payments to be wired up |

**Recommended numbers for the beta:**

| Limit | Now | Proposed |
|---|---|---|
| Messages per day | 10 | **30** |
| Tokens per day | 20,000 | **200,000** (only a safety net, so messages are the real limit) |
| Cost per student per month | S$7 | **S$5** (a hidden safety net; normal use is far below it) |
| Whole academy per month | S$7,000 | **S$300**, with an email to both founders at S$150 |
| Messages per 10 minutes | 20 | 20 (no change) |

**What it would cost (Gemini Flash-Lite, about S$0.003 a message):**

| Use | 200 students |
|---|---|
| Everyone uses all 30 every day (worst case) | about S$540 a month |
| Realistic (about 5 messages a day on average) | about S$90 a month |

The S$300 academy cap stops the worst case. When the tutor moves to OpenAI (GPT-4o), each message costs roughly 7 times more, so these numbers must be checked again before that switch.

**Credits later.** If students ask for more, "extra tutor messages" can become a paid add-on after the beta, once payments are automatic.

## 6. Order of work

1. Change the limits (section 5). Only settings on Render, no code. **Needs a yes.**
2. Build B, C, D and the spam steps in section 4, with the 20 test cases (E). About one day of work, then a pull request.
3. Run the tests against Gemini and show you the results before the beta.
4. The admin view (F), after the beta starts.

## Decisions for William

1. A daily message allowance, rather than tokens or no cap?
2. 30 messages a day, S$5 per student per month as a safety net, and S$300 a month for the academy?
3. Three off-topic messages close that chat?
4. Should we see the text of off-topic messages, or only the count? (Privacy: only the count is the safer default.)
