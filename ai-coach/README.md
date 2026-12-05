# OpenStats Coach: strokes gained in ChatGPT, Claude, or Gemini

**No coding. No app to install. About 5 minutes to set up.**

You'll make your own golf stats assistant inside the AI chatbot you already use. After each round
you tell it your shots in plain English, and it tells you where you gained and lost strokes: off
the tee, on approach, around the green, and putting. It uses the same strokes gained math and the
same baseline numbers as the OpenStats app.

## What you need

Two files from this folder. To download one, click it, then click the **download** button (the
arrow icon near the top right of the file).

| File | What it is |
|---|---|
| [`instructions.md`](instructions.md) | Tells the chatbot how to be your strokes gained coach |
| [`baseline-tables.md`](baseline-tables.md) | The expected-strokes numbers it calculates from |

Prefer one copy and paste? Use [`all-in-one-prompt.md`](all-in-one-prompt.md) instead. It's both
files in one.

Then pick your chatbot below.

---

## ChatGPT

**Best option: make a custom GPT.** It remembers the setup forever, and you can share it with
your golf buddies.

1. Go to [chatgpt.com/gpts/editor](https://chatgpt.com/gpts/editor) (or **Explore GPTs → Create**).
2. Click the **Configure** tab.
3. **Name:** `OpenStats Coach`. **Description:** `Strokes gained from your shots`.
4. **Instructions:** open `instructions.md`, select all, copy, and paste it into this box.
5. **Knowledge:** click **Upload files** and choose `baseline-tables.md`.
6. **Capabilities:** make sure **Code Interpreter & Data Analysis** is turned on. This lets it do
   the math exactly.
7. Click **Create** (top right). Choose **Only me**, or **Anyone with the link** to share it.

> Can't find "Create"? Making custom GPTs may need a paid plan. Use a **Project** instead: in the
> left sidebar click **New project**, name it `OpenStats Coach`, open the project's settings, paste
> `instructions.md` into **Instructions**, and add `baseline-tables.md` as a file. Or use the
> [one-paste option](#any-chatbot-the-one-paste-option).

## Claude

**Best option: make a Project.**

1. Go to [claude.ai/projects](https://claude.ai/projects) and click **New project** (or
   **+ Create project**).
2. Name it `OpenStats Coach` and create it.
3. Next to **Instructions**, click to edit, paste all of `instructions.md`, and save.
4. In the **Files** (project knowledge) section, click **+** and upload `baseline-tables.md`.
5. Start a new chat inside the project. Every chat there is your coach.

## Gemini

**Best option: make a Gem.**

1. Go to [gemini.google.com](https://gemini.google.com), open the menu, and click **Explore Gems**
   (or **Gem manager**), then **New Gem**.
2. **Name:** `OpenStats Coach`.
3. **Instructions:** paste all of `instructions.md`.
4. **Knowledge:** click **+** / **Upload** and add `baseline-tables.md`.
5. Click **Save**. Open the Gem from your Gems list whenever you want to log a round.

## Any chatbot: the one-paste option

Works in ChatGPT, Claude, Gemini, Copilot, or anything else, on any plan.

1. Open [`all-in-one-prompt.md`](all-in-one-prompt.md), click the **copy** button (two squares
   icon), and paste it as the first message of a new chat.
2. Then send your shots in the same chat.

You'll have to paste it again in each new chat, so the options above are better if your plan has
them.

---

## Using it

Not sure how to write your shots down? See **[how-to-log-shots.md](how-to-log-shots.md)**. The
short version:

```
1 P4: T385, F142, G22, G3, in
```

Hole 1, par 4. Tee shot from 385 yards, then 142 yards from the fairway, then a 22-foot putt, then
a 3-foot putt that went in. `T F R S G` = tee, fairway, rough, sand, green. Green distances are in
feet. Everything else is in yards.

Plain English works too: "Hole 1 par 4, drive left me 142 in the fairway, hit it to 22 feet,
two-putt."

**Things to try:**
- Paste a whole round when you get to the car.
- Send it hole by hole during the round for a running total.
- "Show me every shot on hole 7."
- "What should I practice this week?"
- Paste your saved round lines and ask "How am I trending?"

## Common questions

**Why am I losing strokes everywhere?** The baseline is a very good, tour-level player. Nearly
every amateur loses strokes in every category. What matters is *where* you lose the most, and
whether that number shrinks.

**Is the math right?** It uses the exact numbers from the OpenStats app. With Code Interpreter
(ChatGPT) or code execution turned on, the chatbot calculates in code rather than in its head. Spot
check a shot or two the first time: the coach will show you any shot's numbers if you ask.

**Does it need my course?** No. Strokes gained only needs the lie and the distance to the hole for
each shot. Par is used only to work out your score to par.

**Where do my rounds get saved?** In your chat history, plus the save line the coach gives you at
the end of each round. Keep those lines in one note so you can paste them back in later.

**Want the full app instead?** See the [main README](../README.md#run-the-full-app-for-developers).
