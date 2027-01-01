# What Brazework is now

**This page wins.** If another page, a prompt or an old screenshot says something different about what the product is, this one is right and the other is history. How work ships is [AGENTS.md](../AGENTS.md); this is what we ship. Its words come from `web/src/lib/product.ts`, and `web/tests/product.test.ts` fails when the app, Torch, the iPhone app and this page disagree.

Updated 30 December 2026.

## In one sentence

Brazework is the record of what people build, signed by the people who saw it, and it takes them to opportunities: anyone can ask a record a question, and Torch puts the signed work next to what an internship, a job, a lab, a grad program, a competition or a funder asks for.

The line people read first, word for word: "Your work, signed by the people who saw it. Torch, your career engine, takes it to the opportunities looking for it."

The homepage opens on the pain, then one line for both sides: "Interviews should be about the work." "Brazework starts the conversation with something a person really built." Two doors of the same size: "Get asked about what you built" for builders and "Know what to ask" for companies. The Companies page opens on the fix: "Brazework tells your engineers what to ask a job candidate, based on work the candidate has already done." We never promise a reply: we have no numbers for that yet. "Build it. Prove it. Own it." is still our slogan, and how the homepage tells the story underneath.

## Who it's for, and what it costs

Anyone who builds, in any field: students, professionals and founders. That's who it's for. Who we start with is smaller: one engineering club, and one company that hires from it.

Your record is free, always, and so is signing. Plus is optional, for anyone who wants more. Companies pay.

## The loop

1. Put work in: a link, a photo or one sentence. Torch writes it up.
2. Someone who saw it signs it, by name.
3. Anyone can ask the record a question. Every answer points at the signed work behind it.
4. Torch reads that work against what opportunities ask for, writes the note, and it goes when you say so.
5. What a record couldn't answer, or an opportunity still needs, is the next thing to get signed.

## The places

| Place | What it's for | Inside it |
|---|---|---|
| **Home** | The feed: what people built, what broke and how they fixed it, who signed it and who's stuck, with openings marked among the posts; the box to post, and your own next step in one line | Explore (projects with signed work, to look through), Torch (talk your work through; its box is also on every page), Notifications |
| **Portfolio** | What you've made, what you explained about it, who signed it, and your portfolio with one public link | Portfolio, Projects, Cards, Progress |
| **Openings** | Companies that read your signed work and ask to talk, and real ways to get further: research, competitions, funding, open source and jobs elsewhere, next to what you've had signed ([the career engine](career-engine.md)). Not a job board: companies say what they're working on, you choose to be found, and you answer yes or no | Openings, Groups, Chats, Events |
| **Torch** | Your AI agent: a box on every page and its own chat | |

A company has its own menu: Briefs first (one page per candidate, what to ask), then Matches (people whose signed work fits what it's working on, with the result that shows each need, never a score), the cards sent to it, and its page.

## Rules that don't bend

- **Nothing happens without the person.** Torch prepares; they press the button.
- **An answer needs a signed result behind it.** With none, it says so.
- **People are never scored or ranked,** by Torch or to a company.
- **Nobody is asked to sign without proof attached:** a photo, a video or a link.
- **Colour is only ever proof:** green is signed, blue is backed by GitHub, dashed is waiting.

## Words

| Say | Not | Why |
|---|---|---|
| Torch, your agent ("our AI agent" to a company or a signer) | Ember, Copilot, assistant, teammate | Its name since November. The code still says `ember` and `copilot` |
| the brain, "ask the record" | proof graph | You can question it, not only look at it |
| Opportunities | Clubs, as a place in the menu | A club is people who can sign your work. It's a group beside Openings, not where the product starts |
| Groups | Clubs, as a tab | It holds clubs, teams and labs. A club is still called a club |
| signed / verified / backed | vouched, endorsed | [words.md](words.md) |

## What it isn't any more

- Not a home base for clubs, a club feed or a replacement for Discord. Clubs still work; they aren't the pitch.
- Not a course or gradebook tool (cut in December).
- Not a social feed. What other people are building is Explore.

## Where the detail is

Design: [design/app.md](design/app.md). Database steps: [next-migration.md](next-migration.md). How we got here: [history.md](history.md).
