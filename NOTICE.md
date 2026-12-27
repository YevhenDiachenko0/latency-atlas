# Data from others

The code and our own texts are under the [MIT license](LICENSE). The page contains no code and no font from anybody else. The data below come from others and keep their own terms:

| What                                            | Source                                                                                                                                                                                | Terms                                                                                                                                                           |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Coastlines, lakes, rivers, borders, fine relief | [Natural Earth](https://www.naturalearthdata.com). We changed one border: Crimea is drawn as part of Ukraine                                                                          | Public domain                                                                                                                                                   |
| Land height and sea depth                       | ETOPO5, NOAA National Geophysical Data Center, 1993, [doi:10.7289/V5D798BF](https://doi.org/10.7289/V5D798BF)                                                                         | Public domain                                                                                                                                                   |
| City lights, 2012                               | NASA Earth Observatory image by Robert Simmon, using Suomi NPP VIIRS data provided courtesy of Chris Elvidge (NOAA National Geophysical Data Center). We brightened and simplified it | Public domain                                                                                                                                                   |
| Some facts about sea cables                     | [TeleGeography, Submarine Cable Map](https://www.submarinecablemap.com). The cable paths on our map are our own simplified drawing                                                    | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)                                                                                                 |
| Places of some radio towers around Tokyo Bay    | [JJ1WTL’s blog](https://jj1wtl.seesaa.net), which reads them from Japan’s public license register                                                                                     | Facts, with thanks                                                                                                                                              |
| Many network times                              | Public measurements of [RIPE Atlas](https://atlas.ripe.net), run by the RIPE NCC. The page shows half of the middle value, one way                                                    | [RIPE Atlas terms](https://www.ripe.net/about-us/legal/ripe-atlas-service-terms-and-conditions/): commercial use of the data needs permission from the RIPE NCC |
| Some network times                              | [Azure network round-trip latency statistics](https://learn.microsoft.com/en-us/azure/networking/azure-network-latency), © Microsoft. The page shows half of each time, one way       | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)                                                                                                       |

All other times, distances and bandwidths are facts from operators, papers and public measurements. The page and the files in `research/` name the source of each one, with a link. Short quotes belong to their authors. Company names and trademarks belong to their owners.

## Tools

These four build and check the page. None of them is part of it.

| Tool                                                                    | What it does                                      | License                                |
| ----------------------------------------------------------------------- | ------------------------------------------------- | -------------------------------------- |
| [esbuild](https://github.com/evanw/esbuild)                             | Turns the source files into one small script      | MIT                                    |
| [Biome](https://github.com/biomejs/biome)                               | Checks the code and its style                     | MIT or Apache 2.0, we use it under MIT |
| [TypeScript](https://github.com/microsoft/TypeScript)                   | Checks the types                                  | Apache 2.0                             |
| [Types for Node.js](https://github.com/DefinitelyTyped/DefinitelyTyped) | Describes the functions of Node.js for TypeScript | MIT                                    |
