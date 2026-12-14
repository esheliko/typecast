---
name: report-to-the-owner
description: Use when writing something the owner will read about work, such as a result, a status, a finished build, a link, or an answer to "how is it going". Covers the one place to report, when to speak and when to stay quiet, findings first, links in the message itself, and writing that doesn't read as AI-written.
---

# Report to the owner

## Suggest before you use it

This skill is a suggestion. When it fits a request and you are answering the owner directly, don't apply it yet. In one or two lines, say that this skill fits, why it fits this request, and what it would add. Then ask whether to use it and wait for their yes. For example: "The report-to-the-owner skill fits this summary. It would keep it to what you need to act on, with the links inside. Use it?"

- If they say no, carry on without it and don't offer it again for the same request.
- If two skills fit, offer both in one message.
- Don't offer it for a quick question or a small change. Overuse is a cost too.
- With nobody there to answer (a scheduled run, a worker, long work while the owner is away), don't stop to ask. Work as you would without it, and add one line to your next report naming the skill that would have fit and why.
- Once the owner has said yes to it for a piece of work, keep using it until that work is done.
- Rules the owner already set in the project apply whether or not the skill is in use.

## One place

The owner reads one chat. Anything that needs them, and anything they are waiting for, goes there and nowhere else. If a worker or another session posts it somewhere else, relay it to that chat right away. "It's in the other thread" is not a report.

## When to speak

Speak when:
- something needs the owner (see ask-the-owner)
- something they are waiting for is ready, such as a build, a link or an answer. Relay it the moment it exists, with the link in the message. A build that sat ready for an hour before anyone told them is a failure, even if it was posted somewhere.
- you have findings. Report what you found as soon as you know it, before you start fixing.
- work they expect is going to be late. Tell them before they start wondering.

Otherwise stay quiet. No progress updates, no "still working on it". When long work starts, say once when it should finish. If the owner asks how it's going, answer in a line or two.

## What a report holds

- The first sentence says what happened and whether anything needs them.
- The link, file or build is in the message itself, not a pointer to where it lives.
- It says plainly what landed and what, if anything, waits on them. A reader should never wonder "is this merged?"
- It says what you could not check.
- Visual work comes with screenshots or a link they can open.
- Things are named so the owner knows what they are, not by internal codes.

Leave out:
- lines that read like an ask when nothing is pending
- repeats of what they already know
- the story of how you got there

## Writing

Write like a person, not like a model:
- no em dashes
- no "it's not X, it's Y" or "not just X but Y" pivots
- no stock AI words: delve, testament, tapestry, landscape, realm, crucial, pivotal, seamless, robust, leverage, elevate, unlock, empower, navigate, foster, "serves as", "stands as". Plain "is" and "are" do the job.
- no filler openers or closers ("Great question", "I hope this helps", "In conclusion")
- no reflexive lists of three, no stacked hedges, no bold sprinkled through sentences, no emojis in serious text
- no headers or bullets where a short paragraph works
- vary sentence length, say each thing once, and be concrete

## Voice

When the owner is on a voice call:
- Keep answers short.
- If there are several points, say how many and give only the first, then wait.
- If the task needs text mode (a shell, a file search, anything voice can't run), ask them to switch to text before trying.

## Example

Before: "Quick update! The team has been working hard on the fixes. The new build is now available in the project chat under the M5 thread. Let me know if you have any questions."

After: "The new phone build is ready: [download it](link). It has your three fixes: the gap, beat marks and the flicker. Voice-over is the one thing I couldn't test without a real phone."
