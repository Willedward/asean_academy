"""Factual reading passages for er-b021 to er-b025: feature, report, explainer, profile, opinion.

Facts about real places, species and people are limited to well-documented ones; the people
interviewed in the feature and report are invented. Write straight quotes here; the builder
turns them into typographic quotes. C and S are described in content_narrative.py.
"""

from parts import C, S

PASSAGES = [
    {
        "key": "er-l5-306",
        "outcome": "ER5.6",
        "slug": "hornbill-nest-guardians",
        "title": "The nest guardians",
        "kind": "feature article",
        "text_type": "informational",
        "paragraphs": [
            'Pak Amir has spent the last forty minutes staring at a hole in a tree. The hole is thirty metres up the trunk of a giant dipterocarp in a forest reserve in Sumatra, and it has been sealed with a crust of dried mud, leaving only a slit no wider than a finger. Then a great black-and-white bird swoops in, clings to the bark and, with a series of jerks of its head, passes fig after fig through the slit. Amir writes in his notebook: the time, the number of fruits. "Eleven figs," he says, lowering his binoculars. "He is a good husband."',
            "The bird is a hornbill, and its nesting habits are among the strangest in the forest. When a pair is ready to breed, the female climbs into a hollow in a large tree and seals the entrance behind her with mud, food and her own droppings, leaving a narrow gap. For several months she stays inside, laying her eggs and raising her chicks, while the male feeds the whole family through the slit. When the chicks are large enough, the female breaks out of the nest.",
            "This arrangement protects the nest from snakes and monkeys, but it makes hornbills unusually dependent on old trees. A hollow big enough for a hornbill can take a century or more to form, and in forests that have been logged, such trees are scarce. Hornbills, in turn, matter to the forest. They swallow large fruits whole and drop the seeds far from the parent tree, which is why they are often called the farmers of the forest. Some trees with big seeds have few other ways of spreading, so a forest that loses its hornbills slowly begins to change.",
            "Hunting adds to the pressure. The helmeted hornbill carries a solid block on its beak, known as a casque, which can be carved like ivory. Demand for these carvings led to so much poaching that in 2015 the species was listed as Critically Endangered.",
            'The project Amir works for tries a simple idea: pay people who know the forest to protect it. Many of its nest guardians, including Amir, are former hunters. Each guardian looks after a handful of trees and walks between them almost every day, often before sunrise. During the breeding season they watch known nests, record feeding visits and report any strangers. "Nobody knows these trees better than the men who used to climb them for birds," says Dewi, the biologist who leads the project. Not everyone is convinced. Some conservationists point out that the payments depend on donations, and they wonder what will happen to the guardians, and the nests, when the money runs out.',
            'The early numbers are encouraging. In the project\'s first season, the team monitored nine active nests; five seasons later, it monitored twenty-three, and chicks left most of them safely. Dewi, however, is careful not to claim too much. "Part of that rise is simply that we have become better at finding nests," she says. "It does not yet prove there are more birds."',
            'Where suitable trees have vanished, the team has also tried fixing large wooden nest boxes high on trunks. The results so far are mixed: of twelve boxes, two have been used. Dewi sees the boxes as a way to buy time rather than an answer. "A box can give a pair somewhere to nest this year," she says. "Only a forest can give them somewhere to nest in a hundred years."',
            'Back at the tree, the male has flown off to find more fruit. Amir closes his notebook. "My father taught me to find these trees so that we could take the birds," he says. "Now I find them so that nobody can."',
        ],
        "parts": [
            C(
                "Why does the writer open the article with Pak Amir watching the nest (paragraph 1)?",
                (
                    "To hook readers with a scene explained later",
                    "The scene of the sealed hole and the feeding male makes readers curious; paragraph 2 then explains what they have seen.",
                ),
                [
                    (
                        "To prove that hornbills feed their young only on figs",
                        "Figs appear in one feeding visit; the article never says they are the only food.",
                    ),
                    (
                        "To show that Amir is still hunting hornbills secretly",
                        "Amir records feeding visits to protect the nest, as his final words confirm.",
                    ),
                    (
                        "To explain why the helmeted hornbill is endangered",
                        "The casque and poaching are explained later, in paragraph 4.",
                    ),
                ],
                "What does paragraph 2 do with the scene from paragraph 1?",
            ),
            C(
                "Which sequence matches the nesting process described in paragraph 2?",
                (
                    "The female enters a hollow, seals it, is fed through a slit, then breaks out",
                    "This is the order given: she climbs in, seals the entrance, stays while the male feeds the family, then breaks out.",
                ),
                [
                    (
                        "The male seals the female in, she lays eggs, then she leaves to find food",
                        "The female seals herself in, and she stays inside while the male brings food.",
                    ),
                    (
                        "The female lays eggs, then finds a hollow, then the male seals it",
                        "She seals the hollow herself before laying her eggs inside it.",
                    ),
                    (
                        "The pair build a nest of mud, then the chicks break out, then the female leaves",
                        "They use a hollow in a tree, and the female breaks out when the chicks are large enough.",
                    ),
                ],
                "Follow the female from the first step to the last.",
            ),
            S(
                "In paragraph 3, which four-word phrase is used as a nickname for hornbills because they spread seeds? Copy the phrase.",
                ["farmers of the forest", "the farmers of the forest"],
                'Hornbills are "often called the farmers of the forest" because they plant trees by dropping seeds far away.',
                'Look for the words after "often called".',
            ),
            C(
                "Which of these statements from the article is an opinion rather than a fact?",
                (
                    "Nobody knows these trees better than the men who used to climb them for birds",
                    "This is Dewi's judgement; it cannot be measured or checked like a date or a count.",
                ),
                [
                    (
                        "In 2015 the helmeted hornbill was listed as Critically Endangered",
                        "This is a checkable fact about an official listing.",
                    ),
                    (
                        "Of the twelve nest boxes fixed to trunks, two have so far been used",
                        "This is a count that could be checked.",
                    ),
                    (
                        "The female seals the entrance with mud, food and droppings",
                        "This describes observed behaviour, which is a fact.",
                    ),
                ],
                "Which statement could not be checked by counting or looking it up?",
            ),
            C(
                'In paragraph 6, why does Dewi warn that the rise from nine to twenty-three nests "does not yet prove there are more birds"?',
                (
                    "The team may just be better at finding nests",
                    'She says "part of that rise is simply that we have become better at finding nests".',
                ),
                [
                    (
                        "Many of the nests were empty when the guardians checked them",
                        "Chicks left most of the nests safely, so they were active.",
                    ),
                    (
                        "The nest boxes have attracted birds away from the old trees",
                        "Only two boxes have been used; this cannot explain the rise.",
                    ),
                    (
                        "Hunters have been counting the same nests more than once",
                        "No double counting is mentioned; her point is about better searching.",
                    ),
                ],
                "Read Dewi's words in paragraph 6.",
            ),
            C(
                'In paragraph 7, what does Dewi mean when she says the boxes "buy time"?',
                (
                    "They help now, while forests are the real answer",
                    'A box helps "this year"; "only a forest" can provide nests far into the future.',
                ),
                [
                    (
                        "They are expensive and must be bought with donations",
                        '"Buy" is not about money here; she is talking about time.',
                    ),
                    (
                        "They make hornbills nest earlier in the season",
                        "Nothing is said about the timing of nesting.",
                    ),
                    (
                        "They are a permanent replacement for old trees",
                        'She says they are not "an answer", only a short-term help.',
                    ),
                ],
                'Compare "this year" with "in a hundred years".',
            ),
            C(
                "How does the article compare the nest guardians with the nest boxes?",
                (
                    "Guardians show clearer results; boxes are a stopgap",
                    "Guarded nests rose and most chicks fledged; only two of twelve boxes were used, and Dewi calls them a way to buy time.",
                ),
                [
                    (
                        "Both approaches have failed and should be abandoned",
                        'The guardian numbers are called "encouraging", and nobody proposes abandoning either approach.',
                    ),
                    (
                        "The boxes are more successful because they need no payment",
                        "The boxes have been used far less than guarded nests, and their cost is not discussed.",
                    ),
                    (
                        "The guardians are less reliable than the boxes because they were hunters",
                        "The article presents former hunters as valuable guardians, not unreliable ones.",
                    ),
                ],
                "Compare the results in paragraph 6 with those in paragraph 7.",
            ),
            C(
                "Which best describes the writer's overall attitude to the project?",
                (
                    "Hopeful but careful about the limits",
                    "The article gives encouraging numbers but also funding worries, Dewi's caution and the mixed box results.",
                ),
                [
                    (
                        "Openly critical: the project is a waste of donors' money",
                        "The writer reports success and ends with Amir's moving words, not with criticism.",
                    ),
                    (
                        "Completely certain that hornbills are now safe",
                        'Dewi says the rise "does not yet prove there are more birds".',
                    ),
                    (
                        "Uninterested: the article lists facts without any view",
                        "The choice of the opening and closing scenes shows sympathy for the project.",
                    ),
                ],
                "Does the writer give only good news, only bad news, or both?",
            ),
        ],
        "reading": {
            "title": "Hornbill",
            "source": "Wikipedia",
            "url": "https://en.wikipedia.org/wiki/Hornbill",
            "note": "The hornbill family across Asia and Africa: their casques, their sealed nests and the threats they face.",
        },
    },
    {
        "key": "er-l5-307",
        "outcome": "ER5.5",
        "slug": "sea-cucumber-cage-trial",
        "title": "Sea cucumbers under the fish cages",
        "kind": "report",
        "text_type": "informational",
        "paragraphs": [
            "This report summarises a twelve-month trial run by a fishing cooperative in a sheltered bay in Palawan, in the Philippines, with help from marine science students at a local university. The trial asked two questions. Could sandfish, a kind of sea cucumber, reduce the waste that collects on the seabed beneath floating fish cages? And could they give cooperative members a second source of income? The cooperative has twenty-eight members, most of whom also fish from small boats, and the cages provide a steadier income when bad weather keeps the boats in harbour.",
            "Fish cages are convenient, but they are not tidy. Uneaten feed and fish droppings sink through the water and settle on the seabed. As this material rots, it uses up oxygen in the mud, which can harm seagrass and the small animals that live there. Sea cucumbers feed by swallowing sediment and digesting the rotting material in it, then passing out cleaner sand. They are also valuable: dried sea cucumber sells for high prices in markets across Asia.",
            "The cooperative used six cages of the same size, holding the same kind of fish and receiving the same amount of feed each day. Beneath three of them, members built mesh pens on the seabed and stocked each pen with young sandfish. The other three cages had no pens, so that the seabed beneath them could be compared with the seabed beneath the trial cages. Every month, divers collected mud samples from under all six cages, always from the same marked spots so that the results could be compared fairly over time, and students measured how much rotting material each sample contained. The sandfish were weighed every two months.",
            "After twelve months, the mud under the cages with sandfish contained, on average, about a fifth less rotting material than the mud under the cages without them. The difference was largest during the calm dry months and almost disappeared after storms, when strong currents stirred up the seabed under all six cages. The sandfish themselves did well. They grew from an average of about 15 grams to about 280 grams, and roughly seven in ten survived.",
            "The trial did not go smoothly. In the eighth month, a typhoon damaged two of the pens, and some sandfish escaped. Replacing the damaged pens cost the cooperative two weeks of work and most of its small repair fund. Samples from one cage were lost for three months, so the data from that cage are patchy. Sandfish were also taken from one pen at night, and the cooperative had to organise members to watch the pens in turns until the harvest.",
            "The team is careful about what the results show. Six cages in one bay for one year is a small trial. There is also a weakness in its design that the students identified only afterwards: the three trial cages all happened to be nearer the mouth of the bay, where currents are stronger. Stronger currents may carry waste away on their own, so some of the difference could be due to position rather than to the sandfish. The cages were not assigned to the two groups at random, and the report recommends that any future trial should do this.",
            'Cooperative members are keen to continue. "Even if the seabed result turns out smaller than we hope, the sandfish paid for the pens," said Rodel, the cooperative\'s chair. "That alone makes it worth another year." The cooperative plans a second trial next year with twelve cages, half of them chosen at random to hold sandfish pens, and with stronger pens that are better able to survive a storm. Several neighbouring villages have already asked to visit.',
        ],
        "parts": [
            C(
                "Why did the trial include three cages with no sandfish pens beneath them?",
                (
                    "To show the seabed without sandfish, for comparison",
                    'The report says the seabed beneath them "could be compared with the seabed beneath the trial cages".',
                ),
                [
                    (
                        "To give the divers somewhere safe to work during storms",
                        "The cages without pens were for comparison, not for shelter.",
                    ),
                    (
                        "To hold the sandfish that escaped during the typhoon",
                        "The escaped sandfish were lost; no cage was set aside for them.",
                    ),
                    (
                        "To save money because there were not enough pens",
                        "Cost is not given as the reason; comparison is.",
                    ),
                ],
                "Read the last sentence about the cages in paragraph 3.",
            ),
            C(
                "According to paragraph 2, which chain of events explains how fish cages can harm the seabed?",
                (
                    "Waste sinks, rots and uses up oxygen, harming life",
                    "This is the order in paragraph 2: feed and droppings settle, rot, use up oxygen, and harm life on the seabed.",
                ),
                [
                    (
                        "Sea cucumbers eat the seagrass, the mud loses oxygen, fish die",
                        "Sea cucumbers clean the mud; they are not described as harming seagrass.",
                    ),
                    (
                        "Storms stir up the mud, waste rises, cages are damaged",
                        "Storms come up later, in paragraph 4, and the chain in paragraph 2 is about waste.",
                    ),
                    (
                        "Oxygen is used up first, then feed sinks, then the waste rots",
                        "The waste must sink and rot before oxygen is used up.",
                    ),
                ],
                "Put the steps of paragraph 2 in order.",
            ),
            S(
                "In paragraph 4, by how much less rotting material did the mud under the sandfish cages contain? Copy the two words the report uses.",
                ["a fifth"],
                'The report says "about a fifth less rotting material" on average.',
                "Look for a fraction near the start of paragraph 4.",
            ),
            C(
                'In paragraph 5, what does "patchy" mean in "the data from that cage are patchy"?',
                (
                    "Incomplete, with gaps in the record",
                    'Samples from that cage "were lost for three months", so its record has gaps.',
                ),
                [
                    (
                        "Covered in small coloured spots",
                        "This is a meaning for surfaces, not for data.",
                    ),
                    (
                        "Mended with pieces of new material",
                        "The pens may need mending, but the word describes the data.",
                    ),
                    (
                        "Faked by the people who collected them",
                        "Nothing suggests the data were invented; some were lost.",
                    ),
                ],
                "Read the first half of the same sentence.",
            ),
            C(
                "Why does the report mention that the trial cages were all nearer the mouth of the bay?",
                (
                    "Currents there could explain some of the cleaner mud",
                    'The report says "some of the difference could be due to position rather than to the sandfish".',
                ),
                [
                    (
                        "Sandfish grow faster in places with stronger currents",
                        "The report links position to waste, not to sandfish growth.",
                    ),
                    (
                        "The typhoon damaged the cages near the mouth of the bay first",
                        "Which pens the typhoon reached is not linked to position.",
                    ),
                    (
                        "Thieves could reach those cages more easily at night",
                        "Theft is mentioned in paragraph 5 but is not connected to the cages' position.",
                    ),
                ],
                "What can strong currents do on their own?",
            ),
            C(
                "Which result does the report treat as the least certain?",
                (
                    "That the sandfish caused the cleaner mud",
                    "Cage position offers another explanation, so the cause of the difference is uncertain.",
                ),
                [
                    (
                        "That the sandfish grew from about 15 grams to about 280 grams",
                        "The sandfish were weighed directly every two months.",
                    ),
                    (
                        "That a typhoon damaged two pens in the eighth month",
                        "This is a reported event, not a doubtful result.",
                    ),
                    (
                        "That storms stirred up the seabed under all six cages",
                        "This is observed, and the report gives no reason to doubt it.",
                    ),
                ],
                "Which result has a second possible explanation?",
            ),
            C(
                "Which statement in the report is an opinion rather than a fact?",
                (
                    "That alone makes it worth another year",
                    'Rodel\'s judgement of what is "worth" doing cannot be checked by measuring.',
                ),
                [
                    (
                        "The sandfish were weighed every two months",
                        "This describes the method and can be checked.",
                    ),
                    ("Roughly seven in ten sandfish survived", "This is a measured result."),
                    (
                        "Samples from one cage were lost for three months",
                        "This is a checkable fact about the data.",
                    ),
                ],
                "Which sentence gives a judgement of value?",
            ),
            C(
                "Which sentence best summarises the report's conclusion?",
                (
                    "Sandfish may help, but a larger, fairer trial is needed",
                    "The results lean in favour, but the small size and the cage positions mean a bigger trial with random cages is planned.",
                ),
                [
                    (
                        "Sandfish have been proved to clean the seabed under any fish cage",
                        'The team says six cages in one bay for one year is "a small trial".',
                    ),
                    (
                        "The trial failed because of the typhoon and should not be repeated",
                        "A second trial with twelve cages is planned.",
                    ),
                    (
                        "Sandfish earn money but have no effect on the seabed at all",
                        "The mud under sandfish cages had less rotting material, though the cause is uncertain.",
                    ),
                ],
                "Weigh the results in paragraph 4 against paragraphs 6 and 7.",
            ),
        ],
        "reading": {
            "title": "Sea cucumber",
            "source": "Simple English Wikipedia",
            "url": "https://simple.wikipedia.org/wiki/Sea_cucumber",
            "note": "What sea cucumbers are, how they feed on the seabed and why people collect them.",
        },
    },
    {
        "key": "er-l5-308",
        "outcome": "ER5.1",
        "slug": "your-recorded-voice",
        "title": "Do I really sound like that?",
        "kind": "explainer",
        "text_type": "informational",
        "paragraphs": [
            "You record a voice message, play it back and wince. The voice coming out of your phone is thinner and higher than the one you hear when you talk, and somehow less like you. Almost everyone has had this experience, and almost everyone asks the same question: do I really sound like that? The answer, unfortunately, is yes. That is exactly how you sound to everybody else.",
            "The reason lies in the two routes by which your own voice reaches your ears. When you speak, your vocal cords vibrate, and sound waves travel out of your mouth, through the air and into your ear canals, where they make your eardrums vibrate. This route is called air conduction, and it is the only way other people hear you. It is also how all sound reaches us from the outside world, from birdsong to traffic. But the vibrations also travel through the bones and tissues of your head directly to your inner ear. This second route is called bone conduction, and only the speaker hears it.",
            "Bone conduction does not carry all sounds equally. Your skull passes on low sounds more easily than high ones, so the version of your voice that travels through your head is boosted at the bottom end. When the two routes combine, your voice sounds deeper and fuller to you than it does to anyone else. A microphone, sitting outside your head, picks up only the air-conducted sound. The recording has lost the extra depth you are used to, and so it seems thin. Think of music playing in a neighbour's flat: through the wall you hear mainly the thumping bass, because solid material passes on low sounds better than high ones.",
            "You can test this for yourself. Put a finger in each ear and say a few words. Your voice suddenly sounds louder and more booming, because you have blocked much of the sound arriving through the air and are hearing mainly the sound arriving through your bones.",
            'Physics is not the whole story, however. Psychologists point out that we have spent our whole lives building a picture of ourselves that includes the sound of our own voice. A recording clashes with that picture, and the clash can feel uncomfortable, even embarrassing. Other people\'s voices do not surprise us in the same way, because we only ever hear them through the air, whether they are speaking in the room or on a recording. Recordings can also make us notice things we normally ignore, such as our accent or the number of times we say "um". Some people find the experience so unpleasant that they avoid recording themselves at all.',
            "Interestingly, the dislike seems to depend on knowing whose voice it is. One small study found that when people listened to a set of voices without recognising their own among them, they rated their own voice as more attractive than other listeners did. The sound itself, it seems, was not the problem. The study was small, so its result should be treated with care.",
            "People whose work involves their voices, such as singers, actors and radio presenters, usually get over the shock by listening to recordings of themselves regularly. The strangeness fades with familiarity, and they learn to judge the recorded voice as the audience hears it. Some singers even wear earpieces on stage that let them hear their voice much as the audience does. So the next time you wince at a voice message, remember that the voice on the recording is not wrong. It is the voice everyone else already knows. The one you hear when you speak is a private edition, made for an audience of one.",
        ],
        "parts": [
            C(
                "What is the main purpose of paragraph 1?",
                (
                    "To raise the question the article will answer",
                    'It describes wincing at a voice message and asks "do I really sound like that?", which the rest of the article explains.',
                ),
                [
                    (
                        "To explain in detail how a microphone records sound",
                        "Microphones are explained in paragraph 3, not paragraph 1.",
                    ),
                    (
                        "To persuade readers to stop sending voice messages",
                        "The article never advises against voice messages.",
                    ),
                    (
                        "To show that most phones record voices badly",
                        "The writer says the recording is accurate: it is how you sound to others.",
                    ),
                ],
                "What question does paragraph 1 ask, and where is it answered?",
            ),
            C(
                "Which best describes how the article is organised?",
                (
                    "Question, physics, psychology, reassurance",
                    "Paragraph 1 asks the question, paragraphs 2 to 4 explain the physics, 5 and 6 the psychology, and 7 reassures readers.",
                ),
                [
                    (
                        "Story, tips, warning",
                        "There is no story and no warning; the article explains causes.",
                    ),
                    (
                        "Two opinions, then a verdict",
                        "The article explains causes; it does not set out a debate.",
                    ),
                    (
                        "History of recording, then the ear",
                        "The article is not a history and starts from a modern voice message.",
                    ),
                ],
                'Notice where "Physics is not the whole story" comes.',
            ),
            S(
                "In paragraph 2, what two-word term names the route by which only the speaker hears their voice? Copy the term.",
                ["bone conduction"],
                '"This second route is called bone conduction, and only the speaker hears it."',
                "There are two named routes. Which one do other people not hear?",
            ),
            C(
                "According to paragraph 3, why does a recording of your voice sound thinner to you?",
                (
                    "It misses the low sounds your skull adds",
                    "A microphone picks up only air-conducted sound, so it lacks the extra low notes passed on by bone conduction.",
                ),
                [
                    (
                        "Microphones cut out low sounds to make speech clearer",
                        "The writer says nothing about microphones removing sound; they simply sit outside your head.",
                    ),
                    (
                        "Your voice becomes higher when you speak into a phone",
                        "Your voice does not change; what you hear of it changes.",
                    ),
                    (
                        "Other people's ears pass on high sounds more easily",
                        "The difference lies in your skull passing on low sounds, not in other people's ears.",
                    ),
                ],
                "What does the microphone pick up, and what does it miss?",
            ),
            C(
                "Why does the writer include the test with fingers in the ears (paragraph 4)?",
                (
                    "So readers can feel bone conduction for themselves",
                    "Blocking the air route leaves mainly the bone route, so readers hear the louder, deeper sound described in paragraph 3.",
                ),
                [
                    (
                        "To show how to protect your ears from loud recordings",
                        "The test is about hearing your own voice, not protecting your hearing.",
                    ),
                    (
                        "To prove that air conduction is louder than bone conduction",
                        "With the air route blocked your voice gets louder, which suggests the opposite.",
                    ),
                    (
                        "To explain why people dislike hearing other people's voices",
                        "The test is about your own voice, not other people's.",
                    ),
                ],
                "Which route is blocked, and which is left?",
            ),
            C(
                "According to paragraph 5, why do other people's voices not surprise us on recordings?",
                (
                    "We only ever hear them through the air",
                    "Other voices reach us through the air both in the room and on a recording, so there is no mismatch.",
                ),
                [
                    (
                        "Other people speak more clearly than we do",
                        "Clarity is not mentioned; the point is the route by which we hear them.",
                    ),
                    (
                        "We pay less attention to other people's voices",
                        "The writer explains the difference through hearing routes, not attention.",
                    ),
                    (
                        "Other people's voices are recorded with better equipment",
                        "Equipment is not discussed.",
                    ),
                ],
                "How do we usually hear someone else speak?",
            ),
            C(
                "What does the study in paragraph 6 suggest?",
                (
                    "The dislike comes from recognising the voice",
                    'People rated their own voice kindly when they did not know it was theirs, so "the sound itself... was not the problem".',
                ),
                [
                    (
                        "Most people have more attractive voices than they think",
                        "The study is described as small, and it concerns how people judge their own voice.",
                    ),
                    (
                        "Other listeners are unkind when they judge voices",
                        "The comparison with other listeners shows people's kindness to their own voice, not others' unkindness.",
                    ),
                    (
                        "Recordings make every voice sound less attractive",
                        "People rated their own recorded voice as attractive when they did not recognise it.",
                    ),
                ],
                "What changed when people did not know which voice was theirs?",
            ),
            C(
                'In paragraph 7, what does the writer mean by calling the voice you hear when you speak "a private edition"?',
                (
                    "It is a version of your voice that only you ever hear",
                    'Bone conduction adds depth that nobody else receives, so your version is heard by "an audience of one".',
                ),
                [
                    (
                        "It is a secret recording that you should not share",
                        'No recording is meant; the "edition" is what you hear as you speak.',
                    ),
                    (
                        "It is a more expensive and better version of your voice",
                        '"Edition" here means version, not a costly copy.',
                    ),
                    (
                        "It is the voice you use only with close friends",
                        "The writer means the sound you hear, not a way of speaking to friends.",
                    ),
                ],
                'Read the words that follow: "made for an audience of one".',
            ),
        ],
        "reading": {
            "title": "Bone conduction",
            "source": "Wikipedia",
            "url": "https://en.wikipedia.org/wiki/Bone_conduction",
            "note": "How sound travels through the bones of the skull, and the hearing aids and headphones that use it.",
        },
    },
    {
        "key": "er-l5-309",
        "outcome": "ER5.6",
        "slug": "wallace-of-the-archipelago",
        "title": "The man who wrote to Darwin",
        "kind": "profile",
        "text_type": "informational",
        "paragraphs": [
            "In February 1858, on or near the island of Ternate in what is now eastern Indonesia, a thirty-five-year-old English collector lay shivering with fever. Between attacks, his mind kept returning to a puzzle: why, in every generation of animals, do some survive while most die? Over the following days he wrote out an answer and posted it to a famous naturalist in England, Charles Darwin. The letter would change both their lives, though not equally.",
            "Alfred Russel Wallace was born in 1823 in Wales to a family with little money, and he left school in his early teens. He worked as a surveyor alongside his older brother William, and the long days outdoors, mapping fields and hills, gave him a lasting interest in plants and insects. He taught himself natural history from books. In 1848 he sailed to the Amazon to collect specimens. On the voyage home in 1852 his ship caught fire and sank, taking almost his entire collection with it; he spent ten days in a lifeboat before being rescued. Many people would have chosen a quieter life after that. Two years later, Wallace set off again, this time for the islands of Southeast Asia.",
            "He stayed for eight years. He travelled more than 20,000 kilometres between the islands and collected more than 125,000 specimens, from beetles and butterflies to birds of paradise. He was often ill, frequently short of money and sometimes waited months for letters and supplies from home. He paid for his travels by sending specimens to Britain to be sold to museums and collectors. He did not work alone. Local guides, hunters and boatmen made the journeys possible, and a young man named Ali, who joined him in Sarawak, became his most trusted assistant for years. Ali deserves to be far better known than he is.",
            "Wallace's letter reached Darwin in June 1858. Darwin was shocked: he had been working on almost the same idea, natural selection, for about twenty years without publishing it. His friends arranged for papers by both men to be presented together at a scientific meeting in London that July. Neither man was at the meeting, and few of those present seem to have realised its importance. The following year Darwin published On the Origin of Species, and it made him famous. Wallace, still collecting on the other side of the world, slowly faded from the story.",
            "What is most striking is that Wallace never seems to have resented this. He praised Darwin's work all his life and even called one of his own books Darwinism. Was this generosity or modesty? Perhaps both. But it may also have been realism. Darwin was wealthy, well connected and had two decades of evidence; Wallace had a brilliant idea, a fever and a long way to travel home.",
            "His achievements did not end with that letter. Travelling between the islands, Wallace noticed that the animals of Bali and Borneo resembled those of mainland Asia, while those of Lombok and Sulawesi, only a short distance east, were closer to those of Australia. The invisible boundary he traced between them is still known as the Wallace Line. Scientists have since adjusted it, but the basic pattern he noticed still holds. His book about his journeys, The Malay Archipelago, published in 1869 and dedicated to Darwin, can still be read free online.",
            "Wallace died in 1913. Several animals of the region, including a bird of paradise and a flying frog, are named after him. He is too often remembered, when he is remembered at all, as Darwin's shadow. He deserves better than that, nowhere more than in the islands where he did his greatest work.",
        ],
        "parts": [
            C(
                "Why does the writer begin with Wallace shivering with fever in 1858?",
                (
                    "To show his idea came in hard conditions",
                    "The fever scene grabs attention and introduces the letter that the rest of the profile explains.",
                ),
                [
                    (
                        "To show that Wallace was too ill to finish his work",
                        "He wrote out his answer and posted it, so he did finish.",
                    ),
                    (
                        "To explain how fevers were treated in the 1800s",
                        "No treatment is described; the fever sets the scene.",
                    ),
                    (
                        "To suggest that Darwin had copied Wallace's illness",
                        "Darwin is not described as ill.",
                    ),
                ],
                "What happens straight after the fever in paragraph 1?",
            ),
            C(
                "What does the story of the ship fire in paragraph 2 mainly show about Wallace?",
                (
                    "His determination to carry on",
                    "After losing his collection and ten days in a lifeboat, he left for Southeast Asia two years later.",
                ),
                [
                    (
                        "His carelessness with valuable specimens",
                        "The ship caught fire; nothing suggests it was his fault.",
                    ),
                    (
                        "His wish to give up collecting and live quietly",
                        "The writer says many people would have chosen a quieter life, but Wallace did not.",
                    ),
                    (
                        "His wealth, which let him replace the collection easily",
                        "His family had little money, and he paid his way by selling specimens.",
                    ),
                ],
                "Read the last two sentences of paragraph 2.",
            ),
            C(
                "Which of these sentences from the profile is an opinion rather than a fact?",
                (
                    "Ali deserves to be far better known",
                    'What someone "deserves" is the writer\'s judgement and cannot be checked.',
                ),
                [
                    (
                        "Wallace's letter from the islands reached Darwin in June 1858",
                        "This is a dated, checkable fact.",
                    ),
                    (
                        "The Malay Archipelago was first published in 1869",
                        "This is a publication date that can be checked.",
                    ),
                    (
                        "He collected more than 125,000 specimens in eight years",
                        "This is a count from the historical record.",
                    ),
                ],
                "Which sentence tells you what the writer thinks ought to be true?",
            ),
            C(
                "According to paragraphs 4 and 5, how did the two men's positions differ in 1858?",
                (
                    "Darwin had wealth and friends; Wallace had an idea",
                    'Darwin had "two decades of evidence" and friends in London; Wallace had "a fever and a long way to travel home".',
                ),
                [
                    (
                        "Wallace had worked on the idea longer than Darwin",
                        "Darwin had worked on it for about twenty years; Wallace's answer came in 1858.",
                    ),
                    (
                        "Darwin was unknown, while Wallace was already famous",
                        'The letter went to "a famous naturalist", and Wallace later faded from the story.',
                    ),
                    (
                        "Both men were in London when the papers were presented",
                        'Wallace was "still collecting on the other side of the world".',
                    ),
                ],
                "Compare what each man had, as listed in paragraph 5.",
            ),
            C(
                "In paragraph 5, how does the writer explain why Wallace was not bitter?",
                (
                    "By weighing more than one possible reason",
                    'The writer asks "generosity or modesty?", answers "Perhaps both" and then adds that it may also have been realism.',
                ),
                [
                    (
                        "The writer is sure Wallace never knew Darwin became famous",
                        "Wallace praised Darwin's work all his life, so he knew of it.",
                    ),
                    (
                        "The writer says Wallace was secretly angry but hid it",
                        'The writer says he "never seems to have resented this".',
                    ),
                    (
                        "The writer blames Darwin's friends for cheating Wallace",
                        "The friends arranged a joint presentation; nobody is accused of cheating.",
                    ),
                ],
                "Count the explanations the writer offers.",
            ),
            S(
                "In paragraph 6, what is the name of the boundary between Asian and Australian animals? Copy the three words.",
                ["the Wallace Line", "Wallace Line"],
                'The boundary "is still known as the Wallace Line".',
                "Look for the name in capital letters in paragraph 6.",
            ),
            C(
                'In the final paragraph, what does "Darwin\'s shadow" suggest about how Wallace is often remembered?',
                (
                    "As a lesser figure beside a famous one",
                    'A shadow follows a more important figure; the writer says Wallace "deserves better than that".',
                ),
                [
                    (
                        "As someone who secretly followed Darwin everywhere",
                        "Wallace spent eight years in Southeast Asia, far from Darwin.",
                    ),
                    (
                        "As a dark and unpleasant character",
                        '"Shadow" is about being overlooked, not about character.',
                    ),
                    (
                        "As Darwin's closest friend and partner",
                        "A shadow is not an equal partner; the writer objects to the label.",
                    ),
                ],
                "Who casts a shadow, and who is the shadow?",
            ),
            C(
                "What is the writer's main purpose in this profile?",
                (
                    "To argue that Wallace deserves recognition in his own right",
                    'The profile praises his achievements and ends: "He deserves better than that".',
                ),
                [
                    (
                        "To prove that Wallace thought of natural selection before Darwin",
                        "The writer says Darwin had worked on the idea for about twenty years.",
                    ),
                    (
                        "To explain in detail how natural selection works",
                        "The theory is named but not explained.",
                    ),
                    (
                        "To criticise Darwin for taking credit unfairly",
                        "The writer explains Darwin's position without accusing him.",
                    ),
                ],
                "Read the last two sentences.",
            ),
        ],
        "reading": {
            "title": "Alfred Russel Wallace",
            "source": "Wikipedia",
            "url": "https://en.wikipedia.org/wiki/Alfred_Russel_Wallace",
            "note": "His travels, the Wallace Line and his letter to Darwin. His book The Malay Archipelago is also free on Project Gutenberg.",
        },
    },
    {
        "key": "er-l5-310",
        "outcome": "ER5.6",
        "slug": "rivers-out-of-concrete",
        "title": "Let our rivers out of their concrete",
        "kind": "opinion piece",
        "text_type": "argumentative",
        "paragraphs": [
            "Walk along almost any river in a large Southeast Asian city and you will see the same thing: straight concrete walls, a narrow channel of brown water and, too often, a floating line of plastic. Many of us have never seen these rivers any other way. We tamed our rivers this way for a good reason. Concrete channels move floodwater away quickly, and when cities were growing fast, speed seemed to matter more than anything else. But we have treated our rivers as drains for too long, and it is time to give some of them back their banks.",
            "Seoul shows what is possible. For decades, a stream called Cheonggyecheon ran beneath concrete in the city centre, and an elevated highway was built on top of it. In 2003 the city began tearing the highway down, and in 2005 the restored stream opened to the public, running for several kilometres through the heart of the city. It quickly became one of Seoul's most popular places to walk, and researchers measured air temperatures along the stream that were several degrees lower than on nearby roads during the summer. Families now sit on its stepping stones on hot evenings while children paddle in the shallow water.",
            "Critics have a fair point about Seoul. The project was expensive, and much of the stream's water is pumped in from the Han River, which uses a great deal of electricity. Some have called it an expensive fountain rather than a real river. I accept this. If Seoul were our only example, the case would be weaker.",
            "It is not our only example. In Singapore, a straight concrete canal carrying the Kallang River through Bishan-Ang Mo Kio Park was replaced in 2012 by a winding river with gently sloping, planted banks. This is not decoration. The new river can carry more water than the old canal, and when heavy rain falls, parts of the park are designed to flood safely while warning lights and sirens tell visitors to move away. Plants on the banks help to clean the water, and otters have been seen there. The park, once divided by a fenced canal, is now a single green space that people walk through rather than around.",
            "The most serious objection is that cities like Jakarta are not Singapore. Land is scarce, and in many places houses crowd right up to the riverbank. Widening a river means moving families, and in the past such moves have often been handled badly, with too little warning and too little help. That objection deserves respect, not dismissal. But it is an argument for starting carefully, not for never starting. Families who are moved must be consulted, fairly paid and rehoused nearby, or a project does not deserve to go ahead. There are stretches of river beside parks, school fields and empty land where natural banks could be tried without moving anyone.",
            "There is also a practical argument that is easy to overlook. When rain falls on concrete, almost all of it runs straight into drains and rivers. A concrete channel moves water fast, but it simply pushes the problem downstream, towards neighbourhoods closer to the sea. Natural banks slow the water down, let some of it soak into the ground and give plants a chance to clean it. Speed was the answer we needed fifty years ago. It may not be the answer we need now.",
            "Not every river can become Cheonggyecheon overnight, and none should be changed without the people who live beside it. But the next time a concrete wall cracks and the city prepares to repair it, someone should ask a simple question: should we repair this wall, or should we take it away?",
        ],
        "parts": [
            C(
                "What is the writer's main claim?",
                (
                    "Some city rivers should get natural banks back",
                    'Paragraph 1 ends: "it is time to give some of them back their banks", and the rest of the piece supports this.',
                ),
                [
                    (
                        "Every concrete river channel should be removed immediately",
                        'The writer says "not every river" can change overnight and urges starting carefully.',
                    ),
                    (
                        "Concrete channels were a mistake from the very beginning",
                        'The writer says they were built "for a good reason".',
                    ),
                    (
                        "Seoul's stream is the best river project in the world",
                        "The writer accepts criticism of Seoul's project.",
                    ),
                ],
                "Read the last sentence of paragraph 1.",
            ),
            C(
                "Which of these sentences is an opinion rather than a fact?",
                (
                    "We have treated our rivers as drains for too long",
                    '"For too long" is the writer\'s judgement; it cannot be checked like a date.',
                ),
                [
                    (
                        "In 2005 the restored stream opened to the public",
                        "This is a dated, checkable fact.",
                    ),
                    (
                        "Much of the stream's water is pumped in from the Han River",
                        "This is a checkable fact about how the stream works.",
                    ),
                    (
                        "The canal was replaced by a winding river in 2012",
                        "This is a dated fact about Singapore's park.",
                    ),
                ],
                "Which sentence includes a judgement word?",
            ),
            C(
                'In paragraph 3, why does the writer admit that the critics of Seoul\'s project "have a fair point"?',
                (
                    "To seem fair before a stronger example",
                    'After conceding "the case would be weaker", paragraph 4 begins "It is not our only example".',
                ),
                [
                    (
                        "Because the writer has changed their mind about rivers",
                        "The writer goes on arguing for natural banks.",
                    ),
                    (
                        "To show that Seoul's project should be demolished",
                        "The writer still uses Seoul as an example of what is possible.",
                    ),
                    (
                        "To argue that electricity is too expensive in Asian cities",
                        "Electricity is part of the critics' point, not the writer's argument.",
                    ),
                ],
                "What does the first sentence of paragraph 4 do?",
            ),
            S(
                "In paragraph 3, some people call Seoul's stream an expensive what? Write the one word.",
                ["fountain"],
                'Critics call it "an expensive fountain rather than a real river", because its water is pumped in.',
                "Why might pumped water make a stream seem less like a river?",
            ),
            C(
                "How does the Singapore example answer the weakness in the Seoul example?",
                (
                    "Its natural river does real flood work",
                    '"This is not decoration": the new river carries more water than the old canal and floods safely by design.',
                ),
                [
                    (
                        "It shows that natural rivers cost nothing to build",
                        "Cost is never discussed for Singapore.",
                    ),
                    (
                        "It shows that Singapore pumps less water than Seoul",
                        "Pumping is not mentioned for Singapore.",
                    ),
                    (
                        "It shows that otters can live in concrete channels",
                        "The otters appeared after the concrete was replaced.",
                    ),
                ],
                'Read the sentence "This is not decoration" and what follows it.',
            ),
            C(
                'In paragraph 1, what does "tamed" suggest in "We tamed our rivers this way"?',
                (
                    "We forced rivers under control",
                    "The concrete walls and straight channels show rivers made to behave as people wanted.",
                ),
                [
                    (
                        "We taught the rivers to become gentle and friendly",
                        "Rivers cannot be taught; the word describes control by concrete.",
                    ),
                    (
                        "We made the rivers cleaner and safer to swim in",
                        "The writer describes brown water and plastic, so cleaner is wrong.",
                    ),
                    (
                        "We gave the rivers back their natural banks",
                        "This is what the writer wants now, the opposite of taming.",
                    ),
                ],
                "What did people do to the rivers, according to the same paragraph?",
            ),
            C(
                "What is the role of paragraph 5 in the argument?",
                (
                    "It respects an objection and suggests a first step",
                    "It accepts that moving families is a real problem, then proposes starting where nobody needs to move.",
                ),
                [
                    (
                        "It proves that Jakarta has more space than Singapore",
                        "It says the opposite: land in Jakarta is scarce.",
                    ),
                    (
                        "It dismisses critics as unfair and badly informed",
                        'The writer says the objection "deserves respect, not dismissal".',
                    ),
                    (
                        "It changes the subject from rivers to housing policy",
                        "Housing is discussed only as it affects river projects.",
                    ),
                ],
                'Notice "That objection deserves respect" and what follows.',
            ),
            C(
                "What is the effect of ending the piece with a question?",
                (
                    "It asks readers to rethink an everyday choice",
                    "The final question asks whether to repair or remove a cracked wall, a small, practical choice.",
                ),
                [
                    (
                        "It shows that the writer has no opinion of their own",
                        "The whole piece argues clearly for natural banks.",
                    ),
                    (
                        "It demands that every concrete wall be removed at once",
                        "The writer says not every river can change overnight.",
                    ),
                    (
                        "It warns readers that cracked walls are dangerous",
                        "Safety of walls is not the point of the question.",
                    ),
                ],
                "Is the final question about a huge project or an everyday choice?",
            ),
        ],
        "reading": {
            "title": "Cheonggyecheon",
            "source": "Wikipedia",
            "url": "https://en.wikipedia.org/wiki/Cheonggyecheon",
            "note": "The history of the Seoul stream, from covered drain to restored waterway, and the debate over it.",
        },
    },
]
