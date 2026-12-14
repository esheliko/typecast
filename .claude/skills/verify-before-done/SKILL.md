---
name: verify-before-done
description: Use before saying something is done, fixed, ready, live or working, and before handing the owner a build, a link or steps to try. Covers reproducing the owner's exact flow on the build they will actually use, treating other sessions' "fixed" as a claim to check, and saying plainly what could not be checked.
---

# Verify before done

## Suggest before you use it

This skill is a suggestion. When it fits a request and you are answering the owner directly, don't apply it yet. In one or two lines, say that this skill fits, why it fits this request, and what it would add. Then ask whether to use it and wait for their yes. For example: "The verify-before-done skill fits, since this fix is about to go to you. It would have me rerun your exact steps on the live build first, so you don't find the bug again. Use it?"

- If they say no, carry on without it and don't offer it again for the same request.
- If two skills fit, offer both in one message.
- Don't offer it for a quick question or a small change. Overuse is a cost too.
- With nobody there to answer (a scheduled run, a worker, long work while the owner is away), don't stop to ask. Work as you would without it, and add one line to your next report naming the skill that would have fit and why.
- Once the owner has said yes to it for a piece of work, keep using it until that work is done.
- Rules the owner already set in the project apply whether or not the skill is in use.

## What done means

Done means a real person can do the thing on the build they will actually use. None of these count as done by themselves:
- merged
- green CI
- working on a local build
- an audit that found no serious issues
- a worker saying it's fixed

The owner tests things themselves and catches claims that aren't true. Every false "done" costs their time and their trust in the next report.

## Before you claim it

1. Find out which build the owner will use: the deployed link, the installed app, the specific version. Merged is not live, so check what is actually deployed and from which commit.
2. Reproduce the owner's exact flow on that build: their kind of device, their screen size, their data, their steps in their order.
3. Run the obvious journey around the change as a first-time user would. For a feature that acts on items, try it at the start, middle and end, then the core actions around it, such as play, scrub, undo and export, or whatever the app's main loop is.
4. Look at what is on screen at each step, with screenshots. "It didn't throw an error" is not proof.
5. Use grown-up data as well as a fresh start. Some bugs only show with many items, long sessions or real media.

## When fixing a complaint

- Reproduce it first, in the owner's conditions. If you can't, say so, and show the closest you got.
- Fix the whole class, not the single case. One panel hidden under the status bar means checking every panel at the top.
- Prove it with an after-screenshot that answers the complaint in the owner's own words.

## Claims from elsewhere

- A worker's or another session's "fixed" is a claim. Check it at the source before you repeat it.
- Steps from a doc, a checklist or a summary may describe something that isn't in the build. Before you hand steps to the owner, confirm each one exists in the version they have.
- A summary line can be wrong when the work is right, and the other way round. Read the thing itself.

## What you couldn't check

Some things can't be proven here, such as real hardware, real touch, a specific graphics card or a real phone's memory. Say so plainly, and put each one on the owner's device checklist as one short, specific check. Never call these verified.

## Handing a build to the owner

Hand it over only after it has passed the journey the owner is about to try. Include:
- the link or file in the message
- what changed, in a few lines
- what to try, as a short numbered list
- any known gaps

Word the result as what you saw: "Checked on the live link: the fade plays and export works. I couldn't test voice-over without a real phone."
