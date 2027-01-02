# Cat Cafe

A cozy sandbox game for iPad Safari, made by a parent with two kids. Players build a cafe, invent objects, and get to know cats that have their own personalities and their own language.

## Principles

- No scores, coins, timers, unlocks, or fail states. All building tools are available from the start.
- Nothing gets worse because a player was away. Bonds never decay.
- Depth comes from simple things that affect each other, not from a large amount of content.
- Cat behaviour may be surprising, but a player who watches closely can work out the reason.
- The kids are the designers. Cats, objects, words, and sounds live in simple data files and an assets folder that they can edit.

## Technical rules

- Plain HTML, CSS, and JavaScript modules. No build step for the game itself.
- Touch first, landscape, large touch targets. Test on real iPads.
- Installable to the Home Screen, playable offline in a local cafe, saved automatically on the device. Provide export and import of a cafe as a file.
- Keep the cafe simulation in its own module, with no browser or display code. Every change goes through a small, serializable action. Use a seeded random generator so behaviour can be replayed and tested.
- The display only draws the simulation state and sends actions.
- Do not commit real names, photos, or voice recordings of the kids.

## Hosting and workflow

- Repository: `smithk/cat-cafe` on GitHub, public. The game is served by GitHub Pages from the `main` branch at `https://smithk.github.io/cat-cafe/`.
- The game is not hosted on the developer's computer. The kids open the Pages link on their iPads.
- Use relative paths everywhere, so the game works under `/cat-cafe/`.
- Show a small version number in the game and raise it with every release. Make sure the offline cache does not keep an iPad on an old version.
- Before pushing, check that the game loads without errors and run the simulation tests.
- Pushing to `main` publishes the game. Ask before each push.
- The repository and its full history are public. Check new images and sounds for personal information before committing, including photo location data.
- GitHub Pages only serves files. Shared cafes need Cloudflare, from step 2 of the build order.

## Current status

Step 1, version 0.4.0, is built and tested in desktop Chrome with touch emulation. It has not been tried on a real iPad.

- **Works:** drag, flip, remove; three cats with utility AI; diary; debug view (menu, "Show cat thoughts"); sounds; autosave; export and import; offline play and automatic updates.
- **Look:** storybook style (watercolour and wobbly pencil), chosen so the kids' own drawings will fit in. Day or night and ceiling lights are part of the cafe state; the lamp and stove also cast light. They only change the look so far, not what the cats do.
- **Art:** pictures in `assets/objects/` and `assets/room/` are painted by `tools/art/`. `node tools/make-art.js [name]` repaints them and overwrites hand-made replacements. Cats are drawn live from a skeleton in `src/draw-cat.js` (paws stay pinned to the floor between steps; walking towards or away from the player has its own front and back view; and moving towards or away from the player counts double, `DEPTH` in `src/sim/cats.js`; jumps are part of the simulation, in `src/sim/cats.js`), using the colours, pattern, build, `tail` style and collar in `data/cats.json`.
- **Next:** play it on the iPads and tune the cats until step 1's "done when" is true.
- **Placeholders:** the cats and objects were not chosen by the kids yet. They edit `data/cats.json`, `data/objects.json` and `assets/objects/`.
- **Tail language:** `src/sim/tail.js` turns what a cat really feels into one tail signal, the same for every cat. The `tail` style in `data/cats.json` only adds an accent. The debug view translates it.
- **Decisions:** food refills and tipped things right themselves after a while, so nothing is lost. The first tap on an object selects it, the second uses it. Replacing a cafe keeps the previous one, which the menu can bring back. Petting lowers a cat's need for company, more on a spot it likes (`petting` in `data/cats.json`); a disliked spot costs nothing, but the cat shows it and leaves if it goes on; after four pats it enjoys, a cat rolls over and then every cat welcomes belly rubs; bonds come in step 4. Only the actions and triggers used by the first ten objects exist (see `src/sim/content.js`).
- **Commands:** `npm test`, `npm run watch-cats -- 5 1` (prints five minutes of cat events), `node tools/serve.js` (play locally).
- **Each release:** raise the version in both `src/version.js` and `sw.js`, and list new files in `sw.js`. A test checks this.

## Cats

Each cat has:

- **Needs:** sleepy, hungry, playful, curious, wants company
- **Traits:** for example shy, greedy, clumsy, bossy, brave
- **Memory:** favourite places, cats and people it likes, things that scared it
- **Bonds:** one separate bond with each player

Cats use utility AI. Every few seconds a cat scores the available actions using its needs, traits, memory, and nearby objects, then picks among the best with some randomness.

Cats respond to object properties, never to specific object names. A newly invented object must work with no new cat code.

Include a debug view that shows each cat's needs and action scores. Include a short cafe diary of real events.

## Objects

An object is a picture plus choices from fixed lists.

- **Properties:** warm, soft, high, noisy, smelly, breakable, scary, shiny, tasty, hideable
- **Actions:** launch, make a sound, glow, roll, open and close, attract, scare, shake
- **Triggers:** timer, tap, cat touches it, person comes near, another object activates

Players can:

- draw an object with a finger or Apple Pencil, name it, and choose its properties, actions, and triggers
- combine two objects into one that merges their properties and actions, up to a sensible limit
- connect objects so one activates another
- send an object to another player as a small file

Limit chain reactions so connected objects cannot loop forever.

## Cat language

- About 25 words, each with a symbol and a sound. Most words match object properties, plus a few such as want, come, like, no, you, and food.
- The language follows fixed rules and comes from a data file. A language model never generates it.
- What a cat says always reflects its real state: what it feels, wants, or notices.
- Thought bubbles show symbols, not translations.
- A stronger bond means longer sentences, more repetition, and more showing (the cat walks to the warm thing while saying "warm").
- Players write guesses in a notebook. The game never marks a guess right or wrong. The cats' reactions are the feedback.
- Players can speak to cats by choosing symbols. Cats respond according to meaning, mood, and bond.
- Cats name invented objects from their properties and actions, for example warm + noisy + launch.
- Each cat can have an accent and one private word. Cats that spend time together may share private words.
- The debug view shows translations. Hide it from normal play, so whoever wants the mystery can keep it.

## Playing together

Joining should feel instant: open a link, tap Play, and you are in the cafe. No accounts.

**Private cafes**
- Joined through a long, unguessable invite link.
- Drawings and object names are visible to everyone in the cafe.
- Nicknames, emotes, and cat language. No text chat.
- The owner can remove objects, remove people, and replace the invite link.

**Public cafes (last step)**
- Players get a generated nickname and communicate only with emotes and cat language.
- No player drawings, typed names, or typed text are shown or sent. Built-in objects only.
- The server enforces these rules. Hiding things in the display is not enough.

**Technology**
- One Cloudflare Durable Object per cafe, using WebSockets. It runs the simulation and is the only authority on its state.
- Players send actions. The server validates and rate-limits them, then broadcasts changes.
- Limit cafe size, drawing size, and number of objects. Handle reconnects and two players moving the same object.
- Pause the simulation when nobody is in the cafe so the room can sleep.
- Stay within the free plan. Check current limits in Cloudflare's documentation before building this.

## Optional in-browser language model

- Use Transformers.js in a Web Worker. Start by testing Gemma 3 270M.
- First build a test page that reports download size, load time, speed, and crashes on our iPads. Stop here if it does not run reliably.
- Use it only to suggest object properties and actions from a typed description, turn a cat description into traits, and write short diary lines.
- Validate every output against the fixed lists. Players can change every suggestion.
- Filter free text and keep it short. Never use it in public cafes.
- Everything must work without it.

## Build order

Finish and play each step on an iPad before starting the next. Show a short plan before coding each one.

1. **Three cats, one room, ten objects.** Drag, flip, and remove furniture. Utility AI, diary, debug view, autosave. *Done when watching the cats for five minutes is funny.*
2. **Private cafes.** Move the simulation into a Durable Object. Join by link. *Done when two iPads see the same cat steal the same bun.*
3. **Inventing objects.** Drawing, properties, actions, triggers. *Done when a cat does something unexpected with a kid's drawing.*
4. **Cat language and bonding.** Symbols, sounds, notebook, speaking to cats. *Done when a player works out a word without being told.*
5. **Combining and connecting objects.**
6. **Language model,** if the iPad test page works.
7. **Public cafes,** only if we still want them.

Do not build ahead. If step 1 is not fun, tune the cats instead of adding content.

## For the kids to decide

- The first three cats: what each loves, what it fears, and one bad habit
- What the cafe looks like
- The words, symbols, and sounds of the cat language
- The first ten objects
