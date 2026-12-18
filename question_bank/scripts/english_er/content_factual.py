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
            "Pak Amir has spent the last forty minutes staring at a hole in a tree. The hole is thirty metres up the trunk of a giant dipterocarp in a forest reserve in Sumatra, and it has been sealed with a crust of dried mud, leaving only a slit no wider than a finger. Then a great black-and-white bird swoops in, clings to the bark and, with a series of jerks of its head, passes fig after fig through the slit. Amir writes in his notebook: the time, the number of fruits. \"Eleven figs,\" he says, lowering his binoculars. \"He is a good husband.\"",
            "The bird is a hornbill, and its nesting habits are among the strangest in the forest. When a pair is ready to breed, the female climbs into a hollow in a large tree and seals the entrance behind her with mud, food and her own droppings, leaving a narrow gap. For several months she stays inside, laying her eggs and raising her chicks, while the male feeds the whole family through the slit. When the chicks are large enough, the female breaks out of the nest.",
            "This arrangement protects the nest from snakes and monkeys, but it makes hornbills unusually dependent on old trees. A hollow big enough for a hornbill can take a century or more to form, and in forests that have been logged, such trees are scarce. Hornbills, in turn, matter to the forest. They swallow large fruits whole and drop the seeds far from the parent tree, which is why they are often called the farmers of the forest. Some trees with big seeds have few other ways of spreading.",
            "Hunting adds to the pressure. The helmeted hornbill carries a solid block on its beak, known as a casque, which can be carved like ivory. Demand for these carvings led to so much poaching that in 2015 the species was listed as Critically Endangered.",
            "The project Amir works for tries a simple idea: pay people who know the forest to protect it. Many of its nest guardians, including Amir, are former hunters. During the breeding season they watch known nests, record feeding visits and report any strangers. \"Nobody knows these trees better than the men who used to climb them for birds,\" says Dewi, the biologist who leads the project. Not everyone is convinced. Some conservationists point out that the payments depend on donations, and they wonder what will happen to the guardians, and the nests, when the money runs out.",
            "The early numbers are encouraging. In the project's first season, the team monitored nine active nests; five seasons later, it monitored twenty-three, and chicks left most of them safely. Dewi, however, is careful not to claim too much. \"Part of that rise is simply that we have become better at finding nests,\" she says. \"It does not yet prove there are more birds.\"",
            "Where suitable trees have vanished, the team has also tried fixing large wooden nest boxes high on trunks. The results so far are mixed: of twelve boxes, two have been used. Dewi sees the boxes as a way to buy time rather than an answer. \"A box can give a pair somewhere to nest this year,\" she says. \"Only a forest can give them somewhere to nest in a hundred years.\"",
            "Back at the tree, the male has flown off to find more fruit. Amir closes his notebook. \"My father taught me to find these trees so that we could take the birds,\" he says. \"Now I find them so that nobody can.\"",
        ],
        "parts": [
            C(
                "Why does the writer open the article with Pak Amir watching the nest (paragraph 1)?",
                ("To draw readers in with a vivid scene that shows the nesting habit before explaining it", "The scene of the sealed hole and the feeding male makes readers curious; paragraph 2 then explains what they have seen."),
                [
                    ("To prove that hornbills feed their young only on figs", "Figs appear in one feeding visit; the article never says they are the only food."),
                    ("To show that Amir is still hunting hornbills secretly", "Amir records feeding visits to protect the nest, as his final words confirm."),
                    ("To explain why the helmeted hornbill is endangered", "The casque and poaching are explained later, in paragraph 4."),
                ],
                "What does paragraph 2 do with the scene from paragraph 1?",
            ),
            C(
                "Which sequence matches the nesting process described in paragraph 2?",
                ("The female enters a hollow, seals it, is fed through a slit, then breaks out", "This is the order given: she climbs in, seals the entrance, stays while the male feeds the family, then breaks out."),
                [
                    ("The male seals the female in, she lays eggs, then she leaves to find food", "The female seals herself in, and she stays inside while the male brings food."),
                    ("The female lays eggs, then finds a hollow, then the male seals it", "She seals the hollow herself before laying her eggs inside it."),
                    ("The pair build a nest of mud, then the chicks break out, then the female leaves", "They use a hollow in a tree, and the female breaks out when the chicks are large enough."),
                ],
                "Follow the female from the first step to the last.",
            ),
            S(
                "In paragraph 3, which four-word phrase is used as a nickname for hornbills because they spread seeds? Copy the phrase.",
                ["farmers of the forest", "the farmers of the forest"],
                "Hornbills are \"often called the farmers of the forest\" because they plant trees by dropping seeds far away.",
                "Look for the words after \"often called\".",
            ),
            C(
                "Which of these statements from the article is an opinion rather than a fact?",
                ("Nobody knows these trees better than the men who used to climb them for birds", "This is Dewi's judgement; it cannot be measured or checked like a date or a count."),
                [
                    ("In 2015 the helmeted hornbill was listed as Critically Endangered", "This is a checkable fact about an official listing."),
                    ("Of twelve nest boxes, two have been used", "This is a count that could be checked."),
                    ("The female seals the entrance with mud, food and droppings", "This describes observed behaviour, which is a fact."),
                ],
                "Which statement could not be checked by counting or looking it up?",
            ),
            C(
                "In paragraph 6, why does Dewi warn that the rise from nine to twenty-three nests \"does not yet prove there are more birds\"?",
                ("The team may simply be finding more of the nests that were already there", "She says \"part of that rise is simply that we have become better at finding nests\"."),
                [
                    ("Many of the nests were empty when the guardians checked them", "Chicks left most of the nests safely, so they were active."),
                    ("The nest boxes have attracted birds away from the old trees", "Only two boxes have been used; this cannot explain the rise."),
                    ("Hunters have been counting the same nests more than once", "No double counting is mentioned; her point is about better searching."),
                ],
                "Read Dewi's words in paragraph 6.",
            ),
            C(
                "In paragraph 7, what does Dewi mean when she says the boxes \"buy time\"?",
                ("They help birds breed now while the long-term need for forest is met", "A box helps \"this year\"; \"only a forest\" can provide nests far into the future."),
                [
                    ("They are expensive and must be bought with donations", "\"Buy\" is not about money here; she is talking about time."),
                    ("They make hornbills nest earlier in the season", "Nothing is said about the timing of nesting."),
                    ("They are a permanent replacement for old trees", "She says they are not \"an answer\", only a short-term help."),
                ],
                "Compare \"this year\" with \"in a hundred years\".",
            ),
            C(
                "How does the article compare the nest guardians with the nest boxes?",
                ("The guardians show clearer early results, while the boxes are a limited stopgap", "Guarded nests rose and most chicks fledged; only two of twelve boxes were used, and Dewi calls them a way to buy time."),
                [
                    ("Both approaches have failed and should be abandoned", "The guardian numbers are called \"encouraging\", and nobody proposes abandoning either approach."),
                    ("The boxes are more successful because they need no payment", "The boxes have been used far less than guarded nests, and their cost is not discussed."),
                    ("The guardians are less reliable than the boxes because they were hunters", "The article presents former hunters as valuable guardians, not unreliable ones."),
                ],
                "Compare the results in paragraph 6 with those in paragraph 7.",
            ),
            C(
                "Which best describes the writer's overall attitude to the project?",
                ("Hopeful but careful: progress is reported alongside doubts and limits", "The article gives encouraging numbers but also funding worries, Dewi's caution and the mixed box results."),
                [
                    ("Openly critical: the project is a waste of donors' money", "The writer reports success and ends with Amir's moving words, not with criticism."),
                    ("Completely certain that hornbills are now safe", "Dewi says the rise \"does not yet prove there are more birds\"."),
                    ("Uninterested: the article lists facts without any view", "The choice of the opening and closing scenes shows sympathy for the project."),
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
]
