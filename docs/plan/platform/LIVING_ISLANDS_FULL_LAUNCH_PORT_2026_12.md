# Living Islands: the rest of the port, for the full launch

5 December 2026. Follows the [porting plan](LIVING_ISLANDS_PORTING_PLAN_2026_12.md), whose estimate was
170 places needing the API: about 105 for the beta and about 65 after it. The beta part is built and live
on the review site. This page covers the rest and says what each part is waiting for.

The `// NEW` comments in Alvaro's screens were not removed as screens were connected, so counting them
does not measure progress. This plan counts by feature instead, using the estimate from the
[backend design](BACKEND_EXTENSIONS_ARCHITECTURE_2026_12.md#sequencing).

## Status

| Feature | Places (approx.) | State | Waiting for |
| --- | ---: | --- | --- |
| Waiting list on the landing page | 10 | **Built, switched off** (this branch); kept until invited or 12 months (decided 5 Dec) | Alvaro's final page wording and price, and approval to publish the page |
| Study plan saved on the account | (beta gap) | **Built** (this branch) | Nothing |
| Family accounts: parent sign-in, consent switches, parent dashboard, data download and deletion requests | 32 | **Core built** (this branch): `/parent`, the child's share-a-code button, consent records, download, deletion requests for staff. Not yet: the monthly report, a staff screen for deletion requests, the switches taking effect (for example the AI tutor switch) | Decided 5 Dec: Google sign-in plus the child's one-time code; parents request deletion, never delete |
| Monthly parent report | (part of the 32) | Not started | Family accounts; a way to send messages |
| Guest short check before sign-up | 4 | Not started | Family accounts |
| Billing and plans | 5 | Practice version only | Payment provider and price ([comparison](https://claude.ai/artifact/JA1u47a3xzJPGPpc7mdsvT)) |
| Quests, monthly challenge, streak freezes, milestones | 6 | Not started | Reward rules for January (step 6) |
| Groups and cheers | 8 | Not started | Family accounts (parent approval) and the reward rules |
| English word chest and word ladder | 2 | Not started | The English route (step 3) |
| Maths full mock with a deadline | 3 | Not started | Whether a maths mock is promised (P5) |
| Human tutoring | 11 | Not started | Whether you offer it (P6) |

Of about 65 places, about 30 are now built: the waiting list (10) and the core of family accounts (about 20 of 32). The rest needs one of the decisions below.

## Why family accounts matter before the paid launch

Indonesia's child online safety rule (PP Tunas) requires parental controls and parental consent. Law
firm summaries give services until 27 March 2027. Today, parents agree by replying to a message, and the
team records the date. That works for an invited beta, not for open sign-ups. Family accounts are the
largest remaining piece, so their decisions come first.

## Decisions, with suggestions

1. ~~How parents sign in~~ Decided: their own Google account, then the child's one-time code.
2. ~~What parents see~~ Decided: progress, readiness, consent switches and data download. Deletion is a request to the team.
3. **Reward rules for January:** what earns points, streak freezes, and whether there are quests.
4. **Maths full mock:** promised for the paid launch or not.
5. **Human tutoring:** offered or not.
6. **English route:** which lessons and tools the first route includes.

## Order once decided

1. Family accounts, consent and the parent dashboard (largest; needed by March 2027).
2. Billing with the chosen provider.
3. Reward rules: quests and freezes, then groups.
4. Monthly report, guest check, word tools, maths mock, as decided.
