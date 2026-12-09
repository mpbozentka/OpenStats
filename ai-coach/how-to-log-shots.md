# How to log your shots

You only need two things for every shot: **where the ball was** (the lie) and **how far it was
from the hole**. That's it. No GPS, no special app, no course data.

Write it in your phone's notes app, say it into voice-to-text, or text it to the chatbot hole by
hole. Plain English works fine. The shorthand below is just faster.

## The shorthand

| Write | Means | Distance in |
|---|---|---|
| `T` | Tee | yards |
| `F` | Fairway | yards |
| `R` | Rough (also trees, pine straw, any trouble) | yards |
| `S` | Sand / bunker | yards |
| `G` | Green | **feet** |
| `+1` | That shot cost a penalty stroke | |
| `in` | Holed it | |

One hole per line: the hole number, the par, then every shot in order.

```
1 P4: T385, F142, G22, G3, in
```

That reads: hole 1, par 4. Tee shot from 385 yards. Second shot from the fairway, 142 yards out.
Then a 22-foot putt, then a 3-foot putt, which went in. Score: 4.

## Tips

- **Distance is always to the hole**, not how far you hit it. Use the yardage book, sprinkler
  heads, a rangefinder, or your best guess. Close enough is fine.
- **Putts:** pace it off. One big step is about 3 feet.
- **Penalty:** put `+1` on the shot that went in the water or out of bounds, then log the next
  shot from wherever you play it. Example: `T410 +1, R220, ...`
- **Re-tee after out of bounds:** log the second tee shot as normal. `T410 +1, T410, F150, ...`
- **Forgot something?** Just tell the coach what you remember. It will ask about anything it needs.

## A full example (9 holes)

```
Example Golf Club, front nine, men's baseline
1 P4: T385, F142, G22, G3, in
2 P5: T512, F265, R95, G12, G2, in
3 P3: T168, S15, G8, in
4 P4: T402, R171, S20, G5, in
5 P4: T356, F118, G30, G4, in
6 P3: T145, G35, G6, G2, in
7 P5: T498 +1, R230, F120, G18, G3, in
8 P4: T420, F190, R40, G9, in
9 P4: T371, F135, G15, in
```

Paste that into your OpenStats coach and you'll get your score, your strokes gained off the tee,
on approach, around the green and putting, and the one thing to work on.

**Use it to check your setup.** With the men's baseline, the correct answer is:

| | |
|---|---|
| Score | 37 (+1) |
| Off the Tee | −2.10 |
| Approach | −1.00 |
| Around the Green | +0.33 |
| Putting | +0.47 |
| **Total strokes gained** | **−2.30** |
| Fairways / Greens / Putts | 5 of 7 / 5 of 9 / 15 |

If your coach is more than a few hundredths off, ask it to "recalculate using code and the
baseline file", and check that code tools are turned on (Code Interpreter in a custom GPT).

## After the round

The coach finishes with a one-line **save line**. Copy it into a single note called
"OpenStats rounds". Next time, paste that note into the chat and ask "How am I trending?"
