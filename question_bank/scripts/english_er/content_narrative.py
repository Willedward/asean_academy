"""Narrative reading passages for er-b016 to er-b020.

Write straight quotes here; the builder turns them into typographic quotes. Each choice part
is C(prompt, (key text, why), [(distractor, why it is wrong) x3], hint); each short exact
answer is S(prompt, [canonical, accepted alternatives...], why, hint).
"""

from parts import C, S

PASSAGES = [
    {
        "key": "er-l5-301",
        "outcome": "ER5.5",
        "slug": "last-canting",
        "title": "The last canting",
        "kind": "short story",
        "text_type": "narrative",
        "paragraphs": [
            "Every afternoon at four, Laras heard the same sound from the back room of her grandmother's house in Yogyakarta: the soft tap of a canting against the rim of a pot of melted wax. The canting was a small copper tool with a bamboo handle, no bigger than a pen, and her grandmother, Eyang Sri, had used the same one for forty years. Laras had grown up with the smell of hot wax the way other children grow up with the smell of rain. She had stopped noticing it long ago.",
            '"Come and sit," Eyang Sri said one Tuesday, without looking up. "Your hands are idle, and so is my cloth." Laras sat, but only because her phone needed charging and the socket was in the back room. She watched her grandmother draw a line of wax along a pencilled curve, so steady that it seemed the cloth was moving and not the hand. The pattern was parang: rows of slanting blades that ran across the fabric like waves. Each blade had to match the one before it. One wobble, Eyang Sri liked to say, and the whole sea goes crooked.',
            '"Why not just buy printed batik?" Laras asked. "It looks the same, and it costs a tenth of the price." She did not mean it unkindly. It was simply arithmetic. Printed cloth filled the market stalls on Malioboro Street, and tourists bought it by the armful. Her grandmother\'s pieces took six weeks each and sold to perhaps three customers a year, most of them people who had been buying from her for decades and were, like her, growing old.',
            "Eyang Sri did not answer. Instead, she held out the canting, handle first. Laras's first line was a disaster. The wax came out in a blob, stopped, then raced ahead of her hand and left a trail like a snail that had lost its way. Her second line was worse. By the fifth, her wrist ached and her pride ached more. Eyang Sri watched in silence, which Laras found harder to bear than any criticism. A criticism could be argued with. Silence simply waited for her to see the problem herself.",
            '"Again," was all her grandmother said. Over the following weeks Laras kept coming back, telling herself it was for the socket. She learned to blow gently into the spout to clear it, to tilt the canting so that the wax flowed at the pace of her hand, and to breathe out slowly as she drew. Her lines grew steadier, though never steady enough. She also began to notice things she had walked past for years. The old cloths folded in the cupboard each had tiny irregularities: a blade slightly fatter here, a dot drifting there, as if it had wandered away from its row. These small flaws made the cloth look alive in a way that the flawless printed fabric in the market never did.',
            'One evening she found her grandmother sitting very still, the canting resting on the pot. Eyang Sri\'s right hand was trembling, a fine, constant shiver that she had hidden for months by working only in the late afternoon, when it troubled her least. "The doctor says it will not get better," she said, as if she were reporting the price of rice.',
            'Laras looked at the half-finished cloth on the frame. Two rows of blades were complete. Eleven remained. She had planned to spend the school holidays in Jakarta with her cousins, and she had already told them she was coming. She thought of the market stalls, the printed cloth, a tenth of the price. Then she picked up the canting, blew gently into the spout and drew the first blade of the third row. It was slightly crooked. Eyang Sri looked at it for a long moment. "Again," she said. This time she was smiling.',
        ],
        "parts": [
            C(
                'Paragraph 1 says Laras grew up with the smell of hot wax "the way other children grow up with the smell of rain". What does this comparison suggest?',
                (
                    "Batik was so ordinary to her that she no longer noticed it",
                    'Rain is an everyday smell; the next sentence confirms she "had stopped noticing it long ago".',
                ),
                [
                    (
                        "She disliked the smell of wax as much as some children dislike rain",
                        "Nothing in the comparison expresses dislike; it is about how familiar the smell was.",
                    ),
                    (
                        "She preferred to be outdoors rather than in the back room",
                        "The comparison is about familiarity, not about where she wanted to be.",
                    ),
                    (
                        "The house in Yogyakarta was often damp during the rainy season",
                        "The rain is part of a comparison; it does not describe the house.",
                    ),
                ],
                "Read the sentence that follows the comparison.",
            ),
            C(
                "Which description best fits Laras's attitude to her grandmother's batik in paragraph 3?",
                (
                    "Practical and unmoved: she judges the work by its cost",
                    'She compares prices and the writer calls her question "simply arithmetic", said without unkindness.',
                ),
                [
                    (
                        "Openly scornful: she wants to hurt her grandmother's feelings",
                        'The writer says she "did not mean it unkindly", so she is not trying to hurt anyone.',
                    ),
                    (
                        "Secretly fascinated, though she pretends to be bored",
                        "Nothing yet shows hidden interest; her fascination grows only in paragraph 5.",
                    ),
                    (
                        "Anxious, because she fears she has no talent for drawing",
                        "She has not tried the canting yet, so she has no reason to fear failure.",
                    ),
                ],
                "Notice what the writer says about how Laras meant her question.",
            ),
            C(
                'In paragraph 4, what is the effect of repeating "ached" in "her wrist ached and her pride ached more"?',
                (
                    "Failing hurt her self-respect more than her body",
                    'The second "ached" moves from physical pain to wounded pride, and "more" ranks the pride as worse.',
                ),
                [
                    (
                        "It shows that her wrist injury was serious enough to stop her working",
                        "She draws five lines and returns for weeks, so the ache does not stop her.",
                    ),
                    (
                        "It suggests that her grandmother had hurt her pride with harsh words",
                        "Her grandmother says nothing at all; the pride is hurt by her own poor lines.",
                    ),
                    (
                        "It suggests she was proud of how well she had coped with the pain",
                        'Her pride "ached", which means it was hurt, not pleased.',
                    ),
                ],
                'The first "ached" is physical. What kind of hurt is the second?',
            ),
            C(
                'In paragraph 5, Laras keeps coming back, "telling herself it was for the socket". What does this suggest?',
                (
                    "She cannot yet admit that the work matters to her",
                    '"Telling herself" signals an excuse; she returns for weeks and starts to notice the old cloths with new interest.',
                ),
                [
                    (
                        "Her phone was broken and needed charging several times a day",
                        "The socket was an excuse; nothing says the phone was broken.",
                    ),
                    (
                        "Her grandmother had ordered her to keep returning each afternoon",
                        'Laras chooses to come back; only "Again" is said, about her lines.',
                    ),
                    (
                        "She wanted to show her grandmother that printed batik was better",
                        'She now admires the hand-drawn cloths more than "the flawless printed fabric".',
                    ),
                ],
                'Why does someone need to "tell themselves" a reason?',
            ),
            C(
                'In paragraph 5, what does "drifting" mean in "a dot drifting there"?',
                (
                    "Sitting a little out of line",
                    'The dot "wandered away from its row": it sits a little out of line, one of the small flaws.',
                ),
                [
                    (
                        "Floating slowly on moving water",
                        "This is a dictionary meaning, but the dot is drawn on cloth, not floating.",
                    ),
                    (
                        "Fading as the wax wears away over the years",
                        'The passage describes position ("away from its row"), not colour fading.',
                    ),
                    (
                        "Spreading into a larger stain across the fabric",
                        'The flaws are "tiny" and "small", not spreading stains.',
                    ),
                ],
                'Look at the words that follow: "as if it had wandered away from its row".',
            ),
            C(
                'Eyang Sri speaks about her illness "as if she were reporting the price of rice" (paragraph 6). What does this show?',
                (
                    "She gives grave news calmly and hides her feelings",
                    "The price of rice is ordinary news; she treats her trembling hand in the same flat way, just as she hid it for months.",
                ),
                [
                    (
                        "She cares more about money than about her health",
                        "Rice is mentioned only in a comparison about her tone of voice.",
                    ),
                    (
                        "She does not believe what the doctor has told her",
                        "She repeats the doctor's verdict without disputing it.",
                    ),
                    (
                        "She wants Laras to feel sorry for her and stay",
                        "Her flat tone and months of hiding the tremor show she is not seeking pity.",
                    ),
                ],
                "How do people usually sound when they mention the price of rice?",
            ),
            S(
                'Paragraph 4 compares Laras\'s first wax line to something. Copy the words the writer uses, beginning with "like".',
                ["like a snail that had lost its way"],
                'The simile is "like a snail that had lost its way": the line wandered, stopped and raced off course.',
                "The comparison describes the trail her wax left.",
            ),
            C(
                "Which sequence best traces how Laras's feelings change across the story?",
                (
                    "Indifference, frustration, appreciation, commitment",
                    "She ignores the wax smell, struggles with her first lines, comes to admire the old cloths, then gives up her holiday to finish the cloth.",
                ),
                [
                    (
                        "Excitement, boredom, anger, regret",
                        "She is never excited at the start and shows no anger or regret at the end.",
                    ),
                    (
                        "Frustration, indifference, commitment, appreciation",
                        "Her indifference comes first (paragraphs 1 to 3) and her commitment comes last.",
                    ),
                    (
                        "Indifference, appreciation, frustration, relief",
                        "Frustration with the canting (paragraph 4) comes before appreciation, and the ending shows commitment, not relief.",
                    ),
                ],
                "Match one feeling to the opening, paragraph 4, paragraph 5 and the ending.",
            ),
        ],
        "reading": {
            "title": "Batik",
            "source": "Wikipedia",
            "url": "https://en.wikipedia.org/wiki/Batik",
            "note": "How wax-resist dyeing works, the canting tool, and the batik traditions of Java.",
        },
    },
    {
        "key": "er-l5-302",
        "outcome": "ER5.6",
        "slug": "longhouse-diary",
        "title": "Six days at the longhouse",
        "kind": "diary",
        "text_type": "narrative",
        "paragraphs": [
            "Monday. Day one at Grandma's longhouse on the Batang Ai, and I already know two facts. Fact one: the nearest phone signal is a forty-minute boat ride away. Fact two: my parents knew this and told me anyway, cheerfully, at the airport in Singapore, when it was far too late to refuse. \"It'll be good for you,\" Mum said. Things people say are good for you are never good for you. My battery is at 63 per cent, and I am rationing it like water in a desert: one photo in the morning, one at night, no games.",
            "Tuesday. Battery: 51 per cent. The longhouse is one enormous wooden building on stilts, and twenty-two families live in it, each with its own room opening onto a shared veranda that runs the whole length. Nobody knocks. Children wander in and out of every door as if the entire building were one house, which, I am beginning to realise, it sort of is. Grandma spent the morning weaving a rattan mat. She splits the rattan into strips so thin you could floss with them. I watched her for ten minutes, which is roughly nine minutes longer than I intended.",
            "Wednesday. Battery: 38 per cent. I asked Grandma if I could try. She looked at me the way you might look at a cat that has offered to do your homework, then handed me four strips. Over, under, over, under. It is not difficult in theory. In practice, my strips slid apart, my corners curled, and after an hour I had produced something the size of a coaster that looked as if it had been in an accident. Grandma held it up to the light and said something in Iban that made my cousin Jenna laugh so hard she had to sit down. Jenna refused to translate. I suspect this was a mercy.",
            "Thursday. Battery: 38 per cent. I didn't turn the phone on. I forgot. Jenna took me upriver to where the rattan grows, and it took the whole morning to cut enough for one mat. Rattan has hooked spines like a cat's claws, and you have to strip them off before you can use the cane. Grandma used to find good rattan ten minutes from the longhouse, Jenna says. Now the nearest patch is two hours away, because so much of the forest around here has been cleared for plantations. She said this without anger, the way you might mention that a shop had moved to another street. I didn't know how to reply, so I didn't.",
            "Friday. Battery: 37 per cent (I checked the time once). My coaster has grown into a placemat. It is still lopsided, but the corners lie flat. Grandma inspected it, pressed the edges with her thumb and nodded once. One nod. I have received certificates at school that pleased me less. In the evening the whole veranda filled with people, and an old man played a sape, a long wooden lute, while the children danced. Nobody filmed it. I realised that I hadn't wanted to.",
            "Saturday. Battery: irrelevant. Tomorrow the boat takes me back downriver, then the bus to Kuching and the plane home. Tonight I asked Grandma why she still weaves when you can buy plastic mats in town for almost nothing. She thought about it for a long time, long enough that I wondered whether she had heard. Then she said that her mother taught her, and her mother's mother taught her mother, and that a mat you buy only remembers the shop. Jenna translated this one. She didn't laugh.",
            'I am taking my placemat home. Mum will say, "See? I told you it would be good for you." I am going to have to let her.',
        ],
        "parts": [
            C(
                'What is the tone of the sentence "Things people say are good for you are never good for you" in the Monday entry?',
                (
                    "Sulky but playful exaggeration",
                    '"Never" is a deliberate overstatement, and the entry\'s jokes about rationing show she is complaining with humour.',
                ),
                [
                    (
                        "Bitter fury at her parents",
                        'Her complaint is light; she jokes about rationing her battery "like water in a desert".',
                    ),
                    (
                        "Calm acceptance of the trip",
                        "She says the opposite of agreeing; she only accepts her mother's view at the very end.",
                    ),
                    (
                        "Fear of being far from home",
                        "Nothing in the entry expresses fear; she is annoyed about losing her phone signal.",
                    ),
                ],
                'Is "never" meant literally? How does the rest of the entry sound?',
            ),
            C(
                'In the Monday entry, what does "rationing" mean in "I am rationing it like water in a desert"?',
                (
                    "Limiting its use so it lasts",
                    'She allows herself "one photo in the morning, one at night, no games", carefully limiting use.',
                ),
                [
                    (
                        "Sharing it equally among everyone in the longhouse",
                        "Only she uses the phone; nothing is shared.",
                    ),
                    (
                        "Recharging it whenever she has the chance",
                        "She is making the battery last, not recharging it.",
                    ),
                    (
                        "Hiding it so that her grandmother cannot see it",
                        "Rationing is about how much she uses it, not about hiding it.",
                    ),
                ],
                "Read the list after the colon.",
            ),
            C(
                "Why does the writer begin each entry from Tuesday with the battery level?",
                (
                    "They track her interest moving away from the phone",
                    'The numbers fall, then stop changing when she forgets the phone, and end with "irrelevant" as her interest shifts.',
                ),
                [
                    (
                        "It proves the longhouse has no electricity at all",
                        "The diary never says this; the levels are about her choices, such as forgetting to turn the phone on.",
                    ),
                    (
                        "It warns readers to carry a spare battery on trips",
                        "The diary is personal and gives no advice to readers.",
                    ),
                    (
                        "It shows how many days are left before she can go home",
                        "The numbers measure the battery, not the days remaining.",
                    ),
                ],
                "Compare Thursday's level with Wednesday's, and look at Saturday's.",
            ),
            C(
                'On Wednesday, Grandma looks at the writer "the way you might look at a cat that has offered to do your homework". What does this suggest?',
                (
                    "Grandma doubts the offer will be any use",
                    "A cat cannot do homework; the comparison shows surprised doubt, and the coaster that follows proves her right.",
                ),
                [
                    (
                        "Grandma is angry that the writer has interrupted her",
                        "She hands over four strips at once, so she is not angry.",
                    ),
                    (
                        "Grandma thinks the writer is lazy and avoiding schoolwork",
                        "Homework is part of the joke; the writer is offering to work, not avoiding it.",
                    ),
                    (
                        "Grandma is delighted that her grandchild shows interest",
                        "The comparison suggests disbelief, not delight.",
                    ),
                ],
                "How useful would a cat be at homework?",
            ),
            C(
                'On Wednesday, the writer says Jenna\'s refusal to translate was "a mercy". Why?',
                (
                    "Grandma's joke was likely about the poor coaster",
                    "Jenna laughed so hard she had to sit down after Grandma held up the poor coaster, which suggests a joke at its expense.",
                ),
                [
                    (
                        "Jenna did not understand Iban well enough to translate",
                        "Jenna laughs at the comment and translates Grandma on Saturday, so she understands Iban.",
                    ),
                    (
                        "The comment was a secret that Grandma did not want shared",
                        "Grandma speaks openly in front of both girls.",
                    ),
                    (
                        "The writer was too tired to listen to any more words",
                        "Tiredness is not mentioned; the point is the content of the comment.",
                    ),
                ],
                "What had Grandma just held up to the light?",
            ),
            C(
                'On Thursday, Jenna speaks about the forest "without anger, the way you might mention that a shop had moved". Why does the writer not know how to reply?',
                (
                    "A serious loss is described so calmly",
                    "Losing nearby forest is serious, yet Jenna treats it as ordinary news, and the writer has no ready response.",
                ),
                [
                    (
                        "The writer does not understand what Jenna is saying in Iban",
                        "Jenna is explaining things to the writer, who reports her words clearly.",
                    ),
                    (
                        "The writer thinks Jenna is exaggerating the distance",
                        "The writer has just spent a whole morning reaching the rattan, which supports Jenna.",
                    ),
                    (
                        "The writer is angry with Jenna for not caring about the forest",
                        "The writer feels unsure, not angry; they simply stay silent.",
                    ),
                ],
                "Compare what is lost with the way it is described.",
            ),
            S(
                "Which single word in the Saturday entry shows that the writer no longer cares about the phone battery? Write the word.",
                ["irrelevant"],
                '"Battery: irrelevant" replaces the number: the battery no longer matters to the writer.',
                "Look where a number would normally appear.",
            ),
            C(
                'What does the final sentence, "I am going to have to let her", suggest?',
                (
                    "The writer grudgingly admits Mum was right",
                    'Letting Mum say "I told you" means conceding the point, even if the writer would rather not.',
                ),
                [
                    (
                        "The writer will let Mum keep the placemat as a present",
                        'The writer is "taking my placemat home"; the sentence is about Mum\'s comment.',
                    ),
                    (
                        "The writer intends to argue with Mum when she gets home",
                        '"Let her" means allowing Mum to say it, not arguing.',
                    ),
                    (
                        "The writer will let Mum decide where the next holiday will be",
                        "No future holiday is mentioned.",
                    ),
                ],
                'What will Mum say, and what does "let her" allow?',
            ),
        ],
        "reading": {
            "title": "Longhouse",
            "source": "Wikipedia",
            "url": "https://en.wikipedia.org/wiki/Longhouse",
            "note": "Longhouses around the world, including the Iban and other Dayak longhouses of Borneo.",
        },
    },
    {
        "key": "er-l5-303",
        "outcome": "ER5.6",
        "slug": "shuttlecock-i-kept",
        "title": "The shuttlecock I kept",
        "kind": "memoir",
        "text_type": "narrative",
        "paragraphs": [
            'I was twelve the year I was chosen to mop the floor at a badminton tournament in Jakarta, and I have never since held a job I took so seriously. My equipment was a flat mop and a small towel. My duty was to dash onto the court whenever a player fell or dripped sweat onto the boards, dry the patch and vanish before the next rally. Our training lasted one afternoon. The supervisor, a retired umpire called Pak Harjo, summed it up in two instructions: be fast, and be invisible. "Nobody," he said, "buys a ticket to watch you."',
            "I accepted the second instruction with some difficulty. In the weeks before the tournament I had imagined, in considerable detail, that a famous player would notice my speed, perhaps nod in my direction, perhaps mention me to a journalist. I practised mopping in our kitchen until my mother banned me from it, on the grounds that the floor had never been so clean or so dangerous.",
            "On the third evening I was assigned to the main court, where a young Indonesian player faced the world number two. I will not give his name, because he deserves to be remembered for better matches than this one. The hall was full in the way that only a Jakarta badminton crowd can make a hall full: every seat taken, people standing in the aisles, and the air thick with the rhythmic thunder of plastic clappers. My post was a low stool beside the umpire's chair, close enough to hear the players' shoes squeak and far enough, Pak Harjo reminded us, to be forgotten.",
            'He lost the first game badly. In the second, he fought back, saving point after point and diving full length for shuttles that seemed already lost, and he won it. I was on court perhaps a dozen times that night, kneeling to wipe the damp patches his dives left behind. Each time I could hear him breathing like a man who had run up a mountain. Once, without looking at me, he murmured "terima kasih", and I replayed those two words in my head for the rest of the week.',
            'He lost the deciding game 21-19. The crowd fell silent in a way I had not known a crowd could. Then he did something nobody expected. Instead of walking straight to the tunnel, he crossed to the corner where I was crouching, handed me the shuttlecock from the final rally and said, "You worked harder than I did today." Then he was gone, surrounded by officials and cameras.',
            "For years I treasured that remark as proof that I had been noticed after all, that Pak Harjo had been wrong. Only much later, after I had become a coach myself and had sat beside many young players in the minutes after a painful defeat, did I begin to understand it differently. He had just lost the biggest match of his life in front of a home crowd that had expected him to win. A player in that moment needs somewhere to put his attention, and a twelve-year-old with a mop was the nearest thing that was not a camera. He was being kind, certainly. But he was also, I now suspect, rescuing himself from the silence.",
            "I do not think this makes the gesture smaller. If anything, it makes it larger. In the worst moment of his career, he chose to spend his first words on someone who could do nothing for him. The shuttlecock sits in a glass jar on my desk; its feathers have yellowed and one is bent. When my players lose, I sometimes tell them the story. I do not tell them it is the reason I became a coach. It is, though.",
        ],
        "parts": [
            C(
                'In paragraph 1, what is the writer\'s attitude to his twelve-year-old self when he says he has "never since held a job I took so seriously"?',
                (
                    "Fond amusement at his younger self",
                    "The adult writer smiles at the boy who treated mopping as a great honour, as the kitchen story also shows.",
                ),
                [
                    (
                        "Embarrassment that he once did such an unimportant job",
                        "He writes warmly about the job and keeps its shuttlecock on his desk.",
                    ),
                    (
                        "Pride that his mopping changed the result of a match",
                        "Nothing suggests his mopping affected any result; the player lost.",
                    ),
                    (
                        "Regret that none of his later jobs have been as important",
                        "The comparison is affectionate humour; he values his later work as a coach.",
                    ),
                ],
                "Is the adult writer criticising, boasting or gently laughing?",
            ),
            C(
                '"I accepted the second instruction with some difficulty" (paragraph 2). What does this understated sentence tell us?',
                (
                    "He secretly hoped to be noticed",
                    'He had imagined in detail that a famous player would notice him, which clashes with "be invisible".',
                ),
                [
                    (
                        "He found it physically hard to move quickly across the court",
                        "The difficulty is with being invisible, not with being fast.",
                    ),
                    (
                        "He disagreed with Pak Harjo's views on how to mop a floor",
                        "The instruction in question is about being unseen, not about mopping technique.",
                    ),
                    (
                        "He was too shy to step onto the court in front of a crowd",
                        "He dreamed of being noticed, which is the opposite of shyness.",
                    ),
                ],
                "Which instruction was the second one, and what had he imagined?",
            ),
            C(
                "What is the main effect of the detail that his mother banned him from the kitchen (paragraph 2)?",
                (
                    "It uses humour to show how far his enthusiasm went",
                    'Practising mopping until the floor was "so clean or so dangerous" is a comic picture of eager overpreparation.',
                ),
                [
                    (
                        "It shows that his mother disapproved of the tournament",
                        "She objects to the slippery floor, not to the tournament.",
                    ),
                    (
                        "It warns readers about the dangers of wet floors at home",
                        "The memoir is not giving safety advice; the detail is there for character and humour.",
                    ),
                    (
                        "It suggests that his family did not support his ambitions",
                        "The ban is a funny reaction to a slippery floor, not a refusal of support.",
                    ),
                ],
                'Read the reason she gave: "so clean or so dangerous".',
            ),
            C(
                "Why does the writer choose not to name the player (paragraph 3)?",
                (
                    "He does not want the player defined by this loss",
                    'He says the player "deserves to be remembered for better matches than this one".',
                ),
                [
                    (
                        "He has forgotten the player's name after so many years",
                        "He remembers the score, the words and the shuttlecock, so forgetting is unlikely.",
                    ),
                    (
                        "The player asked him never to tell the story",
                        "The player says nothing to him beyond two brief remarks.",
                    ),
                    (
                        "He wants readers to guess the player's identity",
                        "Withholding the name protects the player; it is not a puzzle for readers.",
                    ),
                ],
                "Read the reason he gives straight after saying he will not name him.",
            ),
            C(
                'In paragraph 6, what does "rescuing" mean in "rescuing himself from the silence"?',
                (
                    "Escaping a painful moment by turning to a task",
                    "After the silent hall greeted his defeat, turning to the boy gave him a task and a place to put his attention.",
                ),
                [
                    (
                        "Saving himself from physical danger on the court",
                        'Nothing threatens him physically; the "silence" is the crowd\'s reaction to his defeat.',
                    ),
                    (
                        "Escaping from the hall before the officials could reach him",
                        "He is soon surrounded by officials; the rescue is from a feeling, not from people.",
                    ),
                    (
                        "Asking the crowd to start cheering again for him",
                        "He speaks only to the boy, not to the crowd.",
                    ),
                ],
                "What is the player being saved from, and how?",
            ),
            C(
                "How does the writer's understanding of the player's remark change between his childhood and adulthood?",
                (
                    "First proof he mattered; later also the player's way of coping",
                    'Paragraph 6 contrasts "proof that I had been noticed" with the later view that the player needed "somewhere to put his attention".',
                ),
                [
                    (
                        "At first he thought it was rude; later he realised it was kind",
                        'He "treasured" the remark from the start, so he never thought it rude.',
                    ),
                    (
                        "At first he believed it; later he decided it was simply a lie",
                        'He still calls the gesture kind and thinks it makes it "larger".',
                    ),
                    (
                        "At first he forgot it; later he remembered it as a coach",
                        'He treasured it "for years", so he never forgot it.',
                    ),
                ],
                "Compare the first and the last sentences of paragraph 6.",
            ),
            S(
                'In paragraph 6, the writer says the boy was "the nearest thing that was not" something. Write the one word that completes this phrase in the passage.',
                ["camera", "a camera"],
                '"The nearest thing that was not a camera": the player turned to the boy to avoid the cameras and attention around him.',
                'Paragraph 5 says the player was soon "surrounded by officials and" what?',
            ),
            C(
                'What is the effect of the two short final sentences, "I do not tell them it is the reason I became a coach. It is, though."?',
                (
                    "They quietly admit how much the moment shaped him",
                    'The brief "It is, though" reveals to the reader what he keeps from his players: the moment led him to coaching.',
                ),
                [
                    (
                        "They show that he is ashamed of why he became a coach",
                        "He keeps the shuttlecock on his desk and tells the story, which shows pride, not shame.",
                    ),
                    (
                        "They suggest that he dislikes coaching and regrets his choice",
                        "Nothing suggests regret; he still helps players after defeats.",
                    ),
                    (
                        "They show that he has not told the story to anyone before",
                        "He says he sometimes tells his players the story.",
                    ),
                ],
                "What does he share with the reader but not with his players?",
            ),
        ],
        "reading": {
            "title": "Badminton",
            "source": "Simple English Wikipedia",
            "url": "https://simple.wikipedia.org/wiki/Badminton",
            "note": "The rules of badminton, how the shuttlecock flies and why the sport is so popular in Asia.",
        },
    },
    {
        "key": "er-l5-304",
        "outcome": "ER5.5",
        "slug": "mango-thief-of-siglap",
        "title": "The mango thief of Siglap",
        "kind": "story with a twist",
        "text_type": "narrative",
        "paragraphs": [
            "Our mango tree is older than our house. It grows in the narrow strip of garden between our terrace and Uncle Lim's, and one thick branch leans over the fence onto his side, as if it has never quite decided which family it belongs to. Every year it produces more fruit than we can eat. This year, for the first time, the fruit began to disappear.",
            "I noticed on a Monday. On Sunday evening I had counted eleven ripe mangoes on the leaning branch, heavy and yellow. On Monday morning there were eight. By Thursday there were three. Whoever was taking them was choosy: only the ripest went, and the thief never broke a twig or dropped a single fruit. There were no bruised mangoes in the grass and no torn leaves. It was, I had to admit, meticulous work. A careless thief would have shaken the branch and grabbed what fell.",
            'I told my father at breakfast. He was reading the newspaper and did not look up. "The tree is generous," he said. "Let it be generous." I found this extremely annoying. My father is a man who labels the containers in our fridge and notices if a pen has been moved. He was not, as a rule, relaxed about missing property.',
            "I had a suspect, of course. Uncle Lim had lost his job at the printing company in March. Since then he had stopped joining the other men for coffee at the corner shop, and his grandson, who used to wave at me over the fence, now hurried inside when he saw me. The leaning branch hung directly over Uncle Lim's side. It did not take a detective to see the shape of the case. I even kept a record of his comings and goings in the back of my maths exercise book, which I am not proud of now. I felt sorry for him, but I also felt that a crime was a crime.",
            "There were other details, though I did not think much of them at the time. My father, who had always slept until the last possible minute, had started getting up before dawn. Twice I found his rubber slippers by the back door, wet with dew. And the old aluminium ladder, which had lived behind the water tank for as long as I could remember, was now leaning against the wall beside it, as if someone used it often.",
            "On Saturday I set my alarm for five o'clock and knelt at my bedroom window in the dark, my knees aching against the floor. At twenty past five, a figure crossed the garden, opened the ladder and climbed into the tree. I held my breath. The figure picked two mangoes, cradled them as gently as eggs and leaned over the fence. Then, instead of carrying them away, it lowered them into the grass on Uncle Lim's side, one beside the other, exactly where a ripe mango would land if it fell. The figure climbed down, folded the ladder and walked back towards our kitchen. In the light from the kitchen window I saw my father's face.",
            'I asked him about it that afternoon. He was quiet for a while. "Uncle Lim would never accept a gift from us now," he said finally. "A gift he has to thank me for is a debt. A mango that falls on his side is just luck. Everyone knows that fruit that falls belongs to the ground it falls on." He folded his newspaper. "So the tree is generous." My face grew hot as I thought of the word I had been using all week.',
            "The next morning I was at the back door at five. I did not say anything. I simply held the ladder.",
        ],
        "parts": [
            C(
                'In paragraph 1, the branch leans over the fence "as if it has never quite decided which family it belongs to". Looking back from the ending, why is this description fitting?',
                (
                    "Its fruit ends up shared by both families",
                    "The father places mangoes on Uncle Lim's side, so the tree ends up giving to both households.",
                ),
                [
                    (
                        "The two families argue openly about who owns the tree",
                        "There is no open argument; the father keeps his plan secret.",
                    ),
                    (
                        "The tree is about to be cut down because it causes trouble",
                        "Nobody plans to cut the tree down.",
                    ),
                    (
                        "Uncle Lim secretly planted the tree many years ago",
                        "The tree is described only as older than the house; no planter is named.",
                    ),
                ],
                "Who, in the end, receives some of the mangoes?",
            ),
            C(
                'In paragraph 2, the narrator calls the thief\'s work "meticulous". What does the word suggest in this context?',
                (
                    "The fruit was picked with great care",
                    'The evidence is the lack of damage: no broken twig, no bruised fruit, no torn leaves, unlike a "careless thief".',
                ),
                [
                    (
                        "The thief was careful only to avoid being seen",
                        "The evidence given is about the tree and fruit, not about hiding.",
                    ),
                    (
                        "The thief planned to sell the mangoes for a high price",
                        "Nothing about selling appears; the word describes how the fruit was picked.",
                    ),
                    (
                        "The thief took the fruit quickly and roughly",
                        'The narrator contrasts the work with a thief who would "grab what fell".',
                    ),
                ],
                "Look at what the narrator did not find in the grass.",
            ),
            C(
                'Why does the narrator find the father\'s reply "The tree is generous" so annoying (paragraph 3)?',
                (
                    "It is out of character for such a careful man",
                    "He labels containers and notices a moved pen, so his calm acceptance of theft does not fit.",
                ),
                [
                    (
                        "The father is mocking the narrator for counting mangoes",
                        "He does not mock; he simply refuses to be worried.",
                    ),
                    (
                        "The father has accused Uncle Lim without any evidence",
                        "The father accuses no one; the narrator is the one with a suspect.",
                    ),
                    (
                        "The father wants to sell the mangoes himself",
                        "Nothing suggests the father wants to sell the fruit.",
                    ),
                ],
                "Read the description of the father straight after his reply.",
            ),
            C(
                "Which statement best describes the case against Uncle Lim in paragraph 4?",
                (
                    "It rests on circumstances, not on anything seen",
                    "Losing his job, avoiding company and the branch's position make him seem likely, but nobody saw him take fruit.",
                ),
                [
                    (
                        "It is proved by his grandson's guilty behaviour",
                        "The grandson hurrying inside proves nothing about the mangoes.",
                    ),
                    (
                        "It is based on fruit found hidden in his house",
                        "No fruit is ever found in his house.",
                    ),
                    (
                        "It depends on a neighbour who saw him on the ladder",
                        "No witness is mentioned; the narrator alone watches, later.",
                    ),
                ],
                "Does the narrator have any direct evidence?",
            ),
            C(
                "Which detail from paragraph 5 is the strongest clue that the father himself was involved?",
                (
                    "His early rising and dew-wet slippers",
                    "Early rising and wet slippers by the back door show he had been in the garden in the early morning.",
                ),
                [
                    (
                        "He reads the newspaper at breakfast every morning",
                        "Reading the paper is ordinary and links him to nothing.",
                    ),
                    (
                        "The ladder had always been kept behind the water tank",
                        "Where the ladder used to be is not a clue; its new position is, and it points to no person.",
                    ),
                    (
                        "Uncle Lim's grandson no longer waved over the fence",
                        "This detail comes from paragraph 4 and concerns Uncle Lim's family.",
                    ),
                ],
                "Which detail links a person, not just an object, to the garden at dawn?",
            ),
            C(
                "Why does the father leave the mangoes on the grass rather than hand them to Uncle Lim?",
                (
                    "So Uncle Lim can accept it without owing anything",
                    '"A gift he has to thank me for is a debt"; fallen fruit is "just luck" and spares Uncle Lim\'s pride.',
                ),
                [
                    (
                        "So that the narrator will not discover the plan",
                        "The father's reason is about Uncle Lim's feelings, not about the narrator.",
                    ),
                    (
                        "Because he and Uncle Lim had argued and no longer spoke",
                        "Nothing mentions an argument between the two men.",
                    ),
                    (
                        "Because the mangoes were not yet ripe enough to give",
                        "He picks the ripest fruit, so ripeness is not the reason.",
                    ),
                ],
                "Read the father's explanation in paragraph 7.",
            ),
            S(
                "In the final paragraph, which object does the narrator hold to show that the narrator has joined the father's plan? Write one word.",
                ["ladder", "the ladder"],
                'The narrator "held the ladder": without a word, the narrator becomes the father\'s helper.',
                "Think about what her father needed to reach the branch.",
            ),
            C(
                "Which pair best describes the narrator's feelings before and after the discovery?",
                (
                    "Indignant suspicion, then shame and quiet support",
                    'The narrator thinks "a crime was a crime"; later the narrator\'s face grows hot and the narrator silently holds the ladder.',
                ),
                [
                    (
                        "Fear of the thief, then relief that nothing was stolen",
                        "The narrator is never afraid, and mangoes were taken, though given away.",
                    ),
                    (
                        "Amusement, then anger at the father's secret",
                        "The narrator is annoyed early on and shows no anger at the end.",
                    ),
                    (
                        "Sympathy for the father, then jealousy of Uncle Lim",
                        "The early sympathy is for Uncle Lim, and there is no jealousy.",
                    ),
                ],
                "Compare paragraph 4 with paragraphs 7 and 8.",
            ),
        ],
        "reading": {
            "title": "Mango",
            "source": "Simple English Wikipedia",
            "url": "https://simple.wikipedia.org/wiki/Mango",
            "note": "Where mangoes come from, how the trees grow and why the fruit is loved across Asia.",
        },
    },
    {
        "key": "er-l5-305",
        "outcome": "ER5.5",
        "slug": "aunt-on-the-ice",
        "title": "My aunt on the ice",
        "kind": "character study",
        "text_type": "narrative",
        "paragraphs": [
            "My aunt Rina left Bandung at twenty-three to study geology in Reykjavik and never really came back, except at Lebaran, when she arrives with a suitcase full of Icelandic liquorice that nobody in our family likes and leaves with a suitcase full of kerupuk. Last July, I went the other way. I spent three weeks in Iceland, and I spent most of them watching her work.",
            "Rina is a glacier guide. Her job, as far as the tourists are concerned, is to walk them onto the ice, help them take photographs and walk them off again. She will patiently take a dozen pictures for anyone who asks. Her job, as far as Rina is concerned, is to bring back the same number of people she took out. Those are not the same job, and the gap between them is where most of her personality lives.",
            'She checks everything twice. Every morning she lays the crampons out on the floor of the van in pairs, tests each strap and counts the ice axes aloud, first in Icelandic and then again in Sundanese, "so that I have to think about it". When a tourist laughed at this, she smiled pleasantly and counted his crampons a third time. She is not unfriendly; she is simply unwilling to be hurried. Visitors who arrive expecting a cheerful entertainer sometimes find her stiff. By the end of the walk, most of them have changed their minds. She is the person they look at when the ice creaks.',
            "Her patience has a limit, and I found it on the fourth day. A young couple slipped beyond the orange flags to photograph a blue crevasse. Rina's voice, normally soft, cracked across the ice like a whip. She did not shout again, and she did not lecture them afterwards. She simply walked them back to the group and continued. For the rest of the walk she was perfectly polite to them, which, I came to realise, was worse.",
            "In the evenings she writes in a battered notebook. I assumed it was a diary. It is a record: the date, the weather and the distance from a painted marker stone to the edge of the ice. She has kept it for eleven years. Some evenings she adds a line about the colour of the ice or the sound of meltwater running beneath it, but mostly she writes numbers, neatly and in pencil, so that the rain cannot smudge them. The numbers only go one way. When I asked whether that upset her, she shrugged and said that glaciers do not care how anyone feels about them, which is a very Rina answer and also, I think, not the whole truth.",
            'On my last day she drove me to the start of the path, where a row of small signs stands beside the track, each bearing a year. The oldest is a long walk from the ice now. The newest is closer, though not as close as it was when it was put there. Tourists photograph the signs and move on. Rina stood in front of the sign for the year she arrived and said nothing for a long time. Then she said, "When I started, you could touch the ice from here," and walked briskly back to the van to count the crampons.',
            "I used to think my aunt was cold, in the way people from warm places imagine that everyone from cold places must be. I had mistaken her caution for coldness, and her silences for a lack of feeling. I think now that she is careful with the things she loves, and that she loves more things than she lets anyone see.",
        ],
        "parts": [
            C(
                "What does the detail about the two suitcases in paragraph 1 mainly suggest about Rina?",
                (
                    "She belongs to two places at once",
                    "She brings Icelandic food to Bandung and takes Indonesian food back, a light picture of a life split between two countries.",
                ),
                [
                    (
                        "She is too forgetful to remember what her family likes",
                        "The writer jokes that nobody likes the liquorice, but the detail is about two homes, not memory.",
                    ),
                    (
                        "She earns extra money by trading food between countries",
                        "Nothing suggests trading; the food is for family and herself.",
                    ),
                    (
                        "She dislikes Indonesian food and prefers Icelandic food",
                        'She leaves "with a suitcase full of kerupuk", so she clearly wants Indonesian food.',
                    ),
                ],
                "What does she bring, and what does she take away?",
            ),
            C(
                'In paragraph 2, what does the writer mean by "the gap between them is where most of her personality lives"?',
                (
                    "She puts safety above what tourists want",
                    "Tourists want photographs; Rina wants everyone back safely, and paragraphs 3 and 4 show how this shapes her.",
                ),
                [
                    (
                        "She has a different personality at work and at home",
                        'The "gap" is between two views of her job, not between work and home.',
                    ),
                    (
                        "She does not enjoy her job and would rather be elsewhere",
                        "Nothing suggests she dislikes the work; she is devoted to it.",
                    ),
                    (
                        "She finds it hard to talk to tourists in English",
                        "Language is never presented as a problem for her.",
                    ),
                ],
                'Compare the two descriptions of "her job".',
            ),
            C(
                'Why does Rina count the ice axes a second time in Sundanese, "so that I have to think about it"?',
                (
                    "It stops her counting without paying attention",
                    "A familiar routine can be done without thought; switching language forces her to concentrate.",
                ),
                [
                    (
                        "She wants to practise Sundanese so that she does not forget it",
                        "Her stated reason is about thinking, not about keeping up a language.",
                    ),
                    (
                        "She is showing the tourists that she speaks several languages",
                        "The counting is for her own accuracy, not to impress anyone.",
                    ),
                    (
                        "Her colleagues only understand numbers in Sundanese",
                        "No colleague is mentioned, and Sundanese is her own home language.",
                    ),
                ],
                "What happens when you do the same task every day?",
            ),
            C(
                'In paragraph 3, what does "stiff" mean in "sometimes find her stiff"?',
                (
                    "Formal and not relaxed in manner",
                    'Visitors "expecting a cheerful entertainer" find her unhurried and serious; "stiff" describes her manner, not her body.',
                ),
                [
                    (
                        "Aching after a long day of exercise",
                        "This meaning describes muscles; here the word is about how visitors judge her manner.",
                    ),
                    (
                        "Hard and difficult to bend",
                        "This is a dictionary meaning for objects, not for how a person behaves.",
                    ),
                    (
                        "Severe and very strict in punishment",
                        "She smiles pleasantly and does not punish anyone.",
                    ),
                ],
                'Contrast the word with "a cheerful entertainer".',
            ),
            C(
                'The writer says Rina\'s perfect politeness to the couple "was worse" than shouting (paragraph 4). Why?',
                (
                    "Cool politeness showed she was still displeased",
                    "One sharp word, then calm courtesy with no warmth: the couple could feel her disapproval without an argument to answer.",
                ),
                [
                    (
                        "Her politeness meant she had forgotten what the couple did",
                        "The writer presents the politeness as a lasting sign of displeasure, not forgetting.",
                    ),
                    (
                        "She was rude to the couple for the rest of the walk",
                        'The passage says she was "perfectly polite" to them.',
                    ),
                    (
                        "The couple were angry that she did not lecture them",
                        "The couple's feelings are not described.",
                    ),
                ],
                "Is politeness always friendly?",
            ),
            S(
                "Paragraph 5 has a sentence of six words showing that the ice has retreated every year Rina has measured it. Copy the sentence.",
                ["The numbers only go one way"],
                '"The numbers only go one way": each year the distance from the marker to the ice grows, so the glacier keeps shrinking.',
                'Find the short sentence straight after "She has kept it for eleven years."',
            ),
            C(
                'The writer thinks Rina\'s shrug is "not the whole truth". Which detail in paragraph 6 best supports this?',
                (
                    "Her long silence at the sign for her first year",
                    "Her long silence at her own year's sign shows feeling that her shrug denied.",
                ),
                [
                    (
                        "Tourists photograph the signs and then move on",
                        "This describes the tourists, not Rina's feelings.",
                    ),
                    (
                        "The oldest sign is now a long walk from the ice",
                        "This is a fact about the glacier, not evidence about her feelings.",
                    ),
                    (
                        "She drove the writer to the start of the path",
                        "Driving there shows nothing about her feelings for the glacier.",
                    ),
                ],
                "Which detail shows Rina's own reaction?",
            ),
            C(
                "How has the writer's view of Rina changed by the final paragraph?",
                (
                    "From cold to someone who hides her love",
                    '"I used to think my aunt was cold" becomes "she loves more things than she lets anyone see".',
                ),
                [
                    (
                        "From admiring her to feeling sorry for her lonely life",
                        "The writer never calls Rina lonely, and admiration grows rather than turning to pity.",
                    ),
                    (
                        "From fearing her to finding her funny",
                        "The writer was never afraid of her, and the ending is about love, not humour.",
                    ),
                    (
                        "From thinking she was careless to seeing her as strict",
                        "She was never thought careless; she checks everything twice from the start.",
                    ),
                ],
                'Compare "I used to think" with "I think now".',
            ),
        ],
        "reading": {
            "title": "Retreat of glaciers since 1850",
            "source": "Wikipedia",
            "url": "https://en.wikipedia.org/wiki/Retreat_of_glaciers_since_1850",
            "note": "How scientists measure shrinking glaciers around the world, including those in Iceland.",
        },
    },
]
