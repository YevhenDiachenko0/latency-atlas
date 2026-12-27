# Data sources

These files hold what the sources say about every link, city and note: the figure, a short quote, the address and the date. `npm run data` packs them into the page.

## Files

| File | What's in it |
| --- | --- |
| `links.json` | The number of every link, such as L000 for the towers from Chicago to New York. A second link of the same kind between two cities stands after the first |
| `atlantic.final.json`, `us-1.final.json` and the others with the name of a region or a kind of radio | The links: path, time, other times for the same link, bandwidth |
| `topic-cities-*.final.json`, `extra-city.json` | Exchanges, data centers and firms of each city |
| `topic-radio-list-*.final.json` | Radio links that no route uses |
| the other `topic-*.final.json`, `extra-facts.json` | The numbered notes |
| `decisions.json` | Choices made by hand. Its first entry explains every field. It wins over the other files |
| `texts.json` | The words about each link |
| `names.json`, `short.json` | One name for each source, and a short one for the card |

The fields are described in `tools/data/research.ts`.

## Where times come from

Take the first of these that exists:

1. **The operator.** Data sheets and contract terms are better than the news about them. McKay, Anova and Raft publish radio times. [RETN](https://rtt.retn.net), Zayo, BSO, Telstra and Flare publish cable times.
2. **A public measurement between the two cities.** [RIPE Atlas](https://atlas.ripe.net) pings between fixed points. Take the middle value of a week or more. [Zenlayer](https://www.zenlayer.com/global-network/performance/) and [Azure](https://learn.microsoft.com/en-us/azure/networking/azure-network-latency) print the times of their own networks. These are ordinary networks, so a private line may be faster.
3. **Our own calculation**, if nobody gives a time. The page makes it from the length of the path.

For the path, length and age of sea cables: [Submarine Cable Map](https://www.submarinecablemap.com), [Submarine Networks](https://www.submarinenetworks.com) and the website of the cable.

## What goes wrong

- Most of these times are there and back. The page shows one way.
- A ping can go a long way around. If it takes more than one and a half times our calculation, we leave it out.
- A press release often gives the time that was planned, not the time that was reached. Look for a newer page.
- The end of a cable is a landing station and not the data center. Write down between which places the time was measured.
- News stories round and copy from each other. Follow them to the first source.
- Pages change. Write down the date on which you read the page if it shows none.
