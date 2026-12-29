"""Vocabulary items ev-b019 to ev-b030: six outcome groups of seven single-part items.

Each group becomes one 6-item batch and one 1-item batch. Every target word is new to the ev
bank; checks.py measures this against all existing ev items.
"""

MODULE = "E1"


def item(title, prompt, answer, wrong, hint, explain):
    return {
        "title": title,
        "prompt": prompt,
        "answer": answer,
        "wrong": wrong,
        "hint": hint,
        "explain": explain,
    }


MEANING = "Choose the meaning that best fits the sentence."
FAMILY = "Choose the word-family form that makes the complete sentence grammatical and meaningful."
PARTS = "Use the parts of the word and the sentence to choose its meaning."
PRECISION = "Choose the word that best keeps the exact meaning, strength and attitude the sentence supports."
PARTNERS = "Choose the option that expresses the intended meaning, forms a natural word partnership and fits the situation."
UNKNOWN = "Use the sentence, the parts of the word and the options to work out the meaning."

GROUPS = [
    {
        "outcome": "EV1.1",
        "key_prefix": "ev-l1-",
        "difficulty": (2, 3),
        "batch_sizes": [6, 1],
        "instructions": MEANING,
        "items": [
            item(
                "Meaning from a list of habits",
                "Because Aunt Rosa is so frugal, she mends old clothes, reuses plastic bags and never buys anything she does not need. What does “frugal” most nearly mean?",
                ("careful with money", "Mending, reusing and buying only what she needs all show she avoids spending."),
                [
                    ("generous with gifts", "Nothing in the sentence is about giving things to others."),
                    ("fond of fashion", "Mending old clothes suggests the opposite of following fashion."),
                    ("quick to complain", "The sentence describes her habits, not her complaints."),
                ],
                "Look at the three habits after “she”. What do they have in common?",
                "The examples of saving and reusing show that “frugal” means careful with money.",
            ),
            item(
                "Meaning from the crowd's actions",
                "The crowd was jubilant when the national team scored in the last minute: strangers hugged, sang and waved flags. What does “jubilant” most nearly mean?",
                ("full of joy", "Hugging, singing and waving flags show great happiness."),
                [
                    ("nervous and quiet", "Singing and hugging are not quiet or nervous actions."),
                    ("slightly annoyed", "A last-minute goal for your team does not annoy you."),
                    ("tired and bored", "The crowd is full of energy, not bored."),
                ],
                "Read what the crowd did after the colon.",
                "The colon introduces actions that show great happiness, so “jubilant” means full of joy.",
            ),
            item(
                "Meaning from a description",
                "The dilapidated hut had a sagging roof, broken windows and a door hanging from one hinge. What does “dilapidated” most nearly mean?",
                ("in poor condition from age or neglect", "A sagging roof, broken windows and a loose door show a building falling apart."),
                [
                    ("recently painted and repaired", "The broken windows show it has not been repaired."),
                    ("built entirely of stone", "The sentence describes damage, not building materials."),
                    ("crowded with many people", "Nothing in the sentence mentions people."),
                ],
                "What do the roof, the windows and the door have in common?",
                "Every detail shows damage, so “dilapidated” means in poor condition.",
            ),
            item(
                "Meaning from a contrast",
                "Unlike the other reviewers, who praised the film politely, Joy gave a candid opinion: she said plainly that the ending was weak. What does “candid” most nearly mean?",
                ("honest and direct", "She said “plainly” what she thought, unlike the polite reviewers."),
                [
                    ("long and detailed", "The sentence is about honesty, not length."),
                    ("kind and gentle", "Calling the ending weak is not gentle, and “Unlike” contrasts her with polite praise."),
                    ("angry and rude", "Saying something plainly is not the same as being rude."),
                ],
                "“Unlike” sets up a contrast with polite praise. What did Joy do instead?",
                "Joy said plainly what she thought, so “candid” means honest and direct.",
            ),
            item(
                "Meaning from a cause",
                "After staying up until two in the morning, Ben felt lethargic all day and could barely lift his head from the desk. What does “lethargic” most nearly mean?",
                ("lacking energy", "Little sleep and barely lifting his head show he had no energy."),
                [
                    ("very excited", "Excitement does not fit someone who can barely lift his head."),
                    ("deeply confused", "The sentence is about tiredness, not confusion."),
                    ("completely healthy", "Staying up late and struggling to move suggest the opposite."),
                ],
                "What happens to you after a very late night?",
                "The cause (little sleep) and the effect (barely moving) show “lethargic” means lacking energy.",
            ),
            item(
                "Meaning from a reaction",
                "The ominous rumble of thunder made the fishermen pull their boats onto the beach. What does “ominous” most nearly mean?",
                ("suggesting that something bad will happen", "The fishermen protect their boats because the thunder warns of a storm."),
                [
                    ("pleasant and relaxing to listen to", "People do not rush to protect their boats from something relaxing."),
                    ("far away and completely harmless", "The fishermen's quick reaction shows they saw danger."),
                    ("unusually short", "The sentence is about danger, not length."),
                ],
                "Why did the fishermen pull their boats onto the beach?",
                "The fishermen's reaction shows the thunder warned of danger, so “ominous” means threatening.",
            ),
            item(
                "Meaning from a purpose",
                "After the long hike, we stopped at a clean stream to replenish our water bottles before the final climb. What does “replenish” most nearly mean?",
                ("fill again", "After a long hike the bottles are empty, so they are filled again for the climb."),
                [
                    ("empty out", "You would not empty your bottles before a final climb."),
                    ("wash carefully", "The purpose is to have water for the climb, not clean bottles."),
                    ("throw away", "They still need the bottles for the final climb."),
                ],
                "What do you need to do to water bottles after a long hike?",
                "The bottles are used up and needed again, so “replenish” means fill again.",
            ),
        ],
    },
    {
        "outcome": "EV1.2",
        "key_prefix": "ev-l2-",
        "difficulty": (2, 3),
        "batch_sizes": [6, 1],
        "instructions": FAMILY,
        "items": [
            item(
                "A noun after a possessive",
                "The young scientist explained her ___ in simple language at the school assembly.",
                ("discovery", "After “her”, the gap needs a noun, and “discovery” is the thing she found."),
                [
                    ("discover", "“Discover” is a verb and cannot follow “her”."),
                    ("discovered", "“Discovered” is a past verb form and cannot follow “her”."),
                    ("discoverable", "“Discoverable” is an adjective and needs a noun after it."),
                ],
                "After “her”, which word class do you need?",
                "A possessive such as “her” is followed by a noun: “her discovery”.",
            ),
            item(
                "A verb after a modal",
                "The new rules will ___ students to use the library at weekends.",
                ("enable", "After “will”, you need a base verb, and “enable … to” means make it possible."),
                [
                    ("able", "“Able” is an adjective and cannot follow “will” on its own."),
                    ("ability", "“Ability” is a noun and cannot follow “will”."),
                    ("ably", "“Ably” is an adverb and cannot be the main verb."),
                ],
                "After “will”, which word class do you need?",
                "A modal such as “will” is followed by a base verb: “will enable”.",
            ),
            item(
                "An adverb that describes speaking",
                "Please speak ___ so that everyone at the back of the hall can hear you.",
                ("audibly", "The gap describes how to speak, so it needs an adverb meaning loud enough to hear."),
                [
                    ("audible", "“Audible” is an adjective and cannot describe the verb “speak”."),
                    ("audience", "“Audience” is a noun for the people listening."),
                    ("audition", "“Audition” is a noun for a test performance."),
                ],
                "Which word class describes a verb such as “speak”?",
                "An adverb describes a verb: “speak audibly”.",
            ),
            item(
                "A noun as the subject",
                "The ___ of the old temple took nearly ten years and cost millions.",
                ("restoration", "After “The”, the subject needs a noun meaning the work of repairing."),
                [
                    ("restore", "“Restore” is a verb and cannot follow “The” as the subject."),
                    ("restored", "“Restored” is a past form and cannot be the subject."),
                    ("restorative", "“Restorative” is an adjective and needs a noun after it."),
                ],
                "The gap follows “The” and comes before “of”. Which word class fits?",
                "The subject “The ___ of …” needs a noun: “restoration”.",
            ),
            item(
                "A noun after another possessive",
                "The ___ of the new park has made our neighbourhood greener and quieter.",
                ("creation", "After “The” and before “of”, the subject needs a noun."),
                [
                    ("create", "“Create” is a verb and cannot follow “The”."),
                    ("creative", "“Creative” is an adjective and needs a noun after it."),
                    ("creatively", "“Creatively” is an adverb and cannot be the subject."),
                ],
                "What word class can follow “The” and come before “of the new park”?",
                "A noun is needed as the subject: “The creation of the new park”.",
            ),
            item(
                "An adverb after a verb",
                "Mr Tan spoke ___ about the need to protect the forest, and many listeners were moved.",
                ("passionately", "The gap describes how he spoke, so it needs an adverb."),
                [
                    ("passion", "“Passion” is a noun and cannot describe how he spoke."),
                    ("passionate", "“Passionate” is an adjective and cannot describe the verb “spoke”."),
                    ("passions", "“Passions” is a plural noun."),
                ],
                "Which form describes the verb “spoke”?",
                "An adverb describes a verb: “spoke passionately”.",
            ),
            item(
                "An adjective before a noun",
                "We need a ___ explanation for the results, not just a guess.",
                ("scientific", "Between “a” and “explanation”, the gap needs an adjective."),
                [
                    ("science", "“Science” is a noun; “a science explanation” is not natural."),
                    ("scientist", "“Scientist” is a noun for a person."),
                    ("scientifically", "“Scientifically” is an adverb and cannot describe a noun."),
                ],
                "Which word class describes the noun “explanation”?",
                "An adjective describes a noun: “a scientific explanation”.",
            ),
        ],
    },
    {
        "outcome": "EV1.3",
        "key_prefix": "ev-l3-",
        "difficulty": (2, 3),
        "batch_sizes": [6, 1],
        "instructions": PARTS,
        "items": [
            item(
                "Use the prefix mis-",
                "Kiran misjudged the distance, and his long jump landed short of the sand. What does “misjudged” most nearly mean?",
                ("estimated wrongly", "“Mis-” means wrongly, and his jump fell short."),
                [
                    ("measured exactly", "An exact measurement would not make the jump fall short."),
                    ("forgot completely", "He did not forget the distance; he estimated it badly."),
                    ("refused to accept", "Nothing in the sentence is about refusing."),
                ],
                "What does the prefix “mis-” add to “judge”?",
                "“Mis-” means wrongly, so “misjudged” means estimated wrongly.",
            ),
            item(
                "Use the prefix sub-",
                "During the flood, the rice fields were completely submerged for three days. What does “submerged” most nearly mean?",
                ("under water", "“Sub-” means under, and the fields were flooded."),
                [
                    ("dried out", "A flood does not dry fields out."),
                    ("harvested early", "The sentence is about the flood, not the harvest."),
                    ("covered in insects", "The flood suggests water, not insects."),
                ],
                "What does “sub-” mean in words such as “submarine”?",
                "“Sub-” means under, and in a flood the fields were under water.",
            ),
            item(
                "Use a prefix and a suffix",
                "The new plates are made of unbreakable plastic, so they are ideal for young children. What does “unbreakable” most nearly mean?",
                ("impossible to break", "“Un-” means not and “-able” means can be, so it cannot be broken."),
                [
                    ("easy to break", "That is the opposite of what the parts of the word say."),
                    ("recently broken", "The plates are new and ideal for children, so they are not broken."),
                    ("very colourful", "The parts of the word are about breaking, not colour."),
                ],
                "Split the word: un + break + able.",
                "Not + able to be broken gives “impossible to break”.",
            ),
            item(
                "Use the prefix pre-",
                "Before the exhibition opened to the public, members were invited to a preview on Friday evening. What does “preview” most nearly mean?",
                ("a viewing before the official opening", "“Pre-” means before, and the event happens before the public opening."),
                [
                    ("a report written after the show", "That would come after, but “pre-” means before."),
                    ("a second visit to the show", "The members had not seen it yet."),
                    ("a speech at the closing", "The preview is before the opening, not at the end."),
                ],
                "What does “pre-” mean in “prepare” and “prehistoric”?",
                "“Pre-” means before, so a preview is a showing before the official opening.",
            ),
            item(
                "Use the roots bio- and -graphy",
                "She is reading a biography of the first woman to climb Mount Everest. What does “biography” most nearly mean?",
                ("a true account of a person's life", "“Bio” means life and “graphy” means writing; it is the true story of the climber's life."),
                [
                    ("a collection of poems about mountains", "Nothing in the word or sentence is about poetry."),
                    ("a diary kept by the climber", "A diary is written by the person herself; the sentence says “of” the climber."),
                    ("a made-up adventure story", "A biography tells a real person's life."),
                ],
                "“Bio” means life. What does “graphy” mean in “photography” and “geography”?",
                "Life + writing gives “a written account of a person's life”.",
            ),
            item(
                "Use the prefix il-",
                "The doctor's note was so illegible that the pharmacist had to telephone him to check it. What does “illegible” most nearly mean?",
                ("impossible to read", "“Il-” means not, and the pharmacist could not read it."),
                [
                    ("very short", "Length would not make the pharmacist phone to check."),
                    ("rude and unkind", "The problem is reading the note, not its tone."),
                    ("too expensive", "The sentence is about reading, not price."),
                ],
                "Why did the pharmacist need to telephone the doctor?",
                "“Il-” means not, and “legible” means able to be read, so “illegible” means impossible to read.",
            ),
            item(
                "Use the prefix mal-",
                "A malfunction in the traffic lights caused long queues at the busy junction. What does “malfunction” most nearly mean?",
                ("a failure to work properly", "“Mal-” means badly, and the queues show the lights were not working well."),
                [
                    ("a new design", "A new design would not normally cause queues."),
                    ("a careful repair", "A repair would fix queues, not cause them."),
                    ("a change in the colour of the lights", "The word parts are about working badly, not colour."),
                ],
                "What does “mal-” mean? What caused the queues?",
                "“Mal-” means badly, so a malfunction is a failure to work properly.",
            ),
        ],
    },
    {
        "outcome": "EV1.4",
        "key_prefix": "ev-l4-",
        "difficulty": (2, 3),
        "batch_sizes": [6, 1],
        "instructions": PRECISION,
        "items": [
            item(
                "Stronger than thirsty",
                "After walking in the hot sun all day without water, the travellers were not just thirsty but ___.",
                ("parched", "“Not just thirsty but” needs a stronger word, and “parched” means extremely thirsty."),
                [
                    ("peckish", "“Peckish” means slightly hungry, not extremely thirsty."),
                    ("drowsy", "“Drowsy” means sleepy, which is not about thirst."),
                    ("soaked", "“Soaked” means very wet, the opposite of being thirsty."),
                ],
                "“Not just thirsty but …” needs a stronger word for the same feeling.",
                "“Parched” keeps the meaning of thirst and makes it stronger.",
            ),
            item(
                "Stronger than dislike",
                "Ana did not simply dislike the loud music from next door; she ___ it.",
                ("loathed", "“Did not simply dislike” needs a stronger word, and “loathed” means hated very much."),
                [
                    ("tolerated", "“Tolerated” means accepted it, which is weaker than dislike."),
                    ("preferred", "“Preferred” is positive and does not fit loud music she dislikes."),
                    ("noticed", "“Noticed” only means saw or heard, with no strong feeling."),
                ],
                "“Did not simply dislike” tells you the feeling is stronger.",
                "“Loathed” keeps the negative feeling and makes it stronger.",
            ),
            item(
                "Sad in a touching way",
                "The photograph of the empty classroom was ___, reminding the teachers of the students who had moved away.",
                ("poignant", "“Poignant” means sad in a touching way, which fits a reminder of students who left."),
                [
                    ("hilarious", "“Hilarious” means very funny, which does not fit missing students."),
                    ("gruesome", "“Gruesome” means horrible and shocking, which is far too strong."),
                    ("dull", "“Dull” means boring, but the photo stirred the teachers' memories."),
                ],
                "How might teachers feel when they remember students who have left?",
                "“Poignant” has the right gentle sadness for a touching memory.",
            ),
            item(
                "A slow way of walking",
                "The old man ___ along the corridor, leaning heavily on his walking stick.",
                ("shuffled", "“Shuffled” means walked slowly without lifting the feet, which fits leaning on a stick."),
                [
                    ("sprinted", "“Sprinted” means ran very fast, which does not fit leaning on a stick."),
                    ("marched", "“Marched” means walked with firm, regular steps."),
                    ("skipped", "“Skipped” means moved with little jumps."),
                ],
                "He is leaning heavily on a stick. How fast and how lightly does he walk?",
                "“Shuffled” keeps the meaning of walking and adds slowness and effort.",
            ),
            item(
                "A quiet way of speaking",
                "Rather than shouting, the coach ___ his instructions so that only his own team could hear.",
                ("murmured", "“Murmured” means said very quietly, which fits “only his own team could hear”."),
                [
                    ("bellowed", "“Bellowed” means shouted loudly, the opposite of “rather than shouting”."),
                    ("announced", "“Announced” suggests telling everyone publicly."),
                    ("screamed", "“Screamed” is even louder than shouting."),
                ],
                "“Rather than shouting” and “only his own team could hear” both point one way.",
                "“Murmured” keeps the meaning of speaking and adds quietness.",
            ),
            item(
                "Far too expensive",
                "The price of the shoes was ___: it was far more than anyone in our class could pay.",
                ("exorbitant", "“Exorbitant” means much too high, which fits “far more than anyone could pay”."),
                [
                    ("reasonable", "“Reasonable” means fair, which contradicts the second half."),
                    ("slight", "“Slight” means small, which contradicts “far more”."),
                    ("affordable", "“Affordable” means people can pay it, the opposite of the sentence."),
                ],
                "Read the words after the colon. How high was the price?",
                "“Exorbitant” matches the strength of “far more than anyone could pay”.",
            ),
            item(
                "Naughty, not wicked",
                "The puppy was ___, chewing shoes, chasing the cat and knocking over plant pots, but nobody could stay cross with it.",
                ("mischievous", "“Mischievous” means playfully naughty, which fits a puppy that nobody stays cross with."),
                [
                    ("malicious", "“Malicious” means wanting to cause harm, which is too strong for a playful puppy."),
                    ("obedient", "“Obedient” means doing what it is told, the opposite of chewing shoes."),
                    ("sleepy", "A sleepy puppy would not chase the cat and knock over pots."),
                ],
                "Nobody could stay cross with the puppy. Is its behaviour playful or harmful?",
                "“Mischievous” has the right mild, playful attitude.",
            ),
        ],
    },
    {
        "outcome": "EV1.5",
        "key_prefix": "ev-l5-",
        "difficulty": (2, 3),
        "batch_sizes": [6, 1],
        "instructions": PARTNERS,
        "items": [
            item(
                "Natural partnership: a verb before “blaze”",
                "The firefighters managed to ___ the blaze before it reached the houses.",
                ("contain", "“Contain a fire” means stop it from spreading."),
                [
                    ("shut", "You shut a door, not a fire."),
                    ("lock", "You lock a door or a box, not a fire."),
                    ("finish", "“Finish a fire” is not a natural partnership."),
                ],
                "Which verb means “stop a fire from spreading”?",
                "“Contain the blaze” is the natural partnership for keeping a fire from spreading.",
            ),
            item(
                "Natural partnership: time for a journey",
                "Heavy traffic is expected, so please ___ extra time for your journey.",
                ("allow", "“Allow extra time” means plan for more time than usual."),
                [
                    ("let", "“Let” needs a person or thing and a verb after it."),
                    ("permit", "“Permit extra time” sounds like official permission, not planning."),
                    ("admit", "“Admit” means confess or let in, which does not fit."),
                ],
                "Which verb goes with “extra time” when you plan a journey?",
                "“Allow extra time” is the natural partnership for planning a journey.",
            ),
            item(
                "Natural partnership: a verb before “meeting”",
                "The school will ___ a meeting for parents on Friday evening to explain the new timetable.",
                ("hold", "We “hold a meeting” when we organise and run it."),
                [
                    ("keep", "“Keep a meeting” is not natural English."),
                    ("make", "“Make a meeting” is not the natural partnership."),
                    ("put", "“Put a meeting” is not natural English."),
                ],
                "Which verb goes with “a meeting” when you organise and run one?",
                "The natural partnership is “hold a meeting”.",
            ),
            item(
                "Formal register: opening a letter",
                "Which opening is the most suitable for a formal letter to the school principal?",
                ("Dear Mr Lee,", "“Dear” with a title and family name is the standard formal opening."),
                [
                    ("Hey Mr Lee!", "“Hey” is too casual for a formal letter."),
                    ("Hello there, Principal!", "This is friendly and casual, not formal."),
                    ("Yo, Mr Lee,", "“Yo” is slang and far too informal."),
                ],
                "A formal letter needs a polite, standard opening.",
                "Formal letters open with “Dear” and the person's title and family name.",
            ),
            item(
                "Natural partnership: a mistake",
                "Jamal ___ a mistake in his calculations and had to start again.",
                ("made", "We “make a mistake”."),
                [
                    ("did", "“Do a mistake” is not natural English."),
                    ("took", "“Take a mistake” is not natural English."),
                    ("had", "“Had a mistake” does not mean that he caused the error."),
                ],
                "Which verb goes with “a mistake”?",
                "The natural partnership is “make a mistake”.",
            ),
            item(
                "Formal register: a school report",
                "Which sentence best suits a formal school report?",
                ("The survey suggests that most students prefer morning lessons.", "It uses neutral, formal words and reports the evidence."),
                [
                    ("Loads of kids are totally into morning lessons.", "“Loads of”, “kids” and “totally into” are informal."),
                    ("Basically, morning lessons are way better, right?", "“Basically”, “way better” and “right?” are chatty."),
                    ("Morning lessons rock, according to most kids.", "“Rock” and “kids” are slang."),
                ],
                "A report needs neutral words and no slang.",
                "Formal reports use neutral vocabulary and refer to evidence.",
            ),
            item(
                "Natural partnership: attention",
                "Please ___ attention to the safety instructions before the boat leaves the jetty.",
                ("pay", "We “pay attention” to something."),
                [
                    ("give", "“Give attention” is possible but not the natural fixed phrase in an instruction."),
                    ("take", "“Take attention” is not natural English."),
                    ("make", "“Make attention” is not natural English."),
                ],
                "Which verb goes with “attention”?",
                "The natural partnership is “pay attention”.",
            ),
        ],
    },
    {
        "outcome": "EV1.6",
        "key_prefix": "ev-l5-",
        "base": 401,
        "difficulty": (3, 4),
        "batch_sizes": [6, 1],
        "instructions": UNKNOWN,
        "items": [
            item(
                "Work out a verb from its sentence",
                "The explorers had to traverse a wide glacier, crossing it slowly from one side to the other. What does “traverse” most nearly mean?",
                ("travel across", "The sentence explains it: “crossing it … from one side to the other”."),
                [
                    ("climb down", "The sentence describes going from side to side, not down."),
                    ("melt", "Explorers do not melt glaciers."),
                    ("photograph", "The sentence is about moving, not taking pictures."),
                ],
                "Read the words after the comma: they explain the word.",
                "The phrase after the comma restates the meaning: to travel across.",
            ),
            item(
                "Work out a word with a negative prefix",
                "Despite the noise of the market around him, the old storyteller remained imperturbable, calmly finishing his tale. What does “imperturbable” most nearly mean?",
                ("not easily upset or disturbed", "“Im-” means not, and “calmly” shows the noise did not disturb him."),
                [
                    ("very loud", "He spoke calmly; the market was the loud thing."),
                    ("easily distracted by every sound", "“Despite the noise” and “calmly” show the opposite."),
                    ("sleepy and slow", "Finishing his tale calmly is not the same as being sleepy."),
                ],
                "“Despite” sets up a contrast. How did he finish his story?",
                "“Im-” (not) and “calmly” show that “imperturbable” means not easily disturbed.",
            ),
            item(
                "Work out a word from its effect",
                "The guide's directions were so convoluted that we got lost twice before reaching the waterfall. What does “convoluted” most nearly mean?",
                ("complicated and hard to follow", "The directions made them get lost, so they were hard to follow."),
                [
                    ("short and clear", "Clear directions would not make them get lost."),
                    ("loud and rude", "The result, getting lost, is about how hard they were to follow."),
                    ("correct, simple and very helpful", "Helpful directions would not lead to getting lost twice."),
                ],
                "“So … that” shows a result. What happened because of the directions?",
                "The result, getting lost twice, shows the directions were complicated.",
            ),
            item(
                "Work out a word from the scene",
                "The afternoon heat was so oppressive that even the village dogs lay still in the shade. What does “oppressive” most nearly mean?",
                ("heavy and hard to bear", "Even the dogs stopped moving, so the heat was very hard to bear."),
                [
                    ("pleasant and mild", "Mild heat would not stop even the dogs from moving."),
                    ("short and sudden", "The sentence describes the strength of the heat, not its length."),
                    ("cool and fresh", "Cool weather is the opposite of the scene."),
                ],
                "What does the dogs' behaviour tell you about the heat?",
                "The heat stopped even the dogs, so “oppressive” means heavy and hard to bear.",
            ),
            item(
                "Work out a noun from the action",
                "The crew worked with alacrity, loading the whole boat in a few minutes so that it could leave before the storm. What does “alacrity” most nearly mean?",
                ("eager speed", "Loading a whole boat in minutes before a storm shows quick, willing work."),
                [
                    ("great anger", "Nothing in the sentence shows anger."),
                    ("deep fear", "They acted quickly, but the sentence does not describe fear."),
                    ("careless mistakes", "Nothing suggests mistakes; the job was done in minutes."),
                ],
                "How long did loading take, and why?",
                "Working fast and willingly before a storm shows “alacrity” means eager speed.",
            ),
            item(
                "Work out an adjective from a result",
                "The cave's entrance was so obscure that even local guides sometimes walked straight past it. What does “obscure” most nearly mean?",
                ("hidden and hard to notice", "Even guides walked past it, so it was hard to see."),
                [
                    ("famous and popular", "Guides would not walk past a famous entrance."),
                    ("wide and tall", "A large entrance would be easy to notice."),
                    ("dangerous for visitors to enter", "The sentence is about noticing the entrance, not danger."),
                ],
                "Why did the guides walk past the entrance?",
                "If even guides miss it, “obscure” means hidden and hard to notice.",
            ),
            item(
                "Work out a feeling from behaviour",
                "The tourists were enthralled by the shadow-puppet show and did not take their eyes off the screen for an hour. What does “enthralled” most nearly mean?",
                ("completely fascinated", "Watching for an hour without looking away shows deep interest."),
                [
                    ("bored and restless", "Bored people would look away."),
                    ("frightened and upset", "Nothing in the sentence shows fear."),
                    ("confused and lost", "They followed the show closely for an hour."),
                ],
                "What does not taking your eyes off something for an hour show?",
                "Watching without looking away shows “enthralled” means completely fascinated.",
            ),
        ],
    },
]
