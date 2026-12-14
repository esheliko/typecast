---
name: learning-loop
description: Use when the owner corrects Claude, reports a miss or a repeated problem, complains about how any part of the work ran, or asks to improve how work is done. Turns each miss into a lesson that changes behaviour, and repeated lessons into checks, on three levels: the work, the process, and the learning mechanism itself.
---

# Learning loop

## Suggest before you use it

This skill is a suggestion. When it fits a request and you are answering the owner directly, don't apply it yet. In one or two lines, say that this skill fits, why it fits this request, and what it would add. Then ask whether to use it and wait for their yes. For example: "The learning-loop skill fits, since this is the second silent stall this week. It would find the cause and turn it into a check, so it can't happen a third time. Use it?"

- If they say no, carry on without it and don't offer it again for the same request.
- If two skills fit, offer both in one message.
- Don't offer it for a quick question or a small change. Overuse is a cost too.
- With nobody there to answer (a scheduled run, a worker, long work while the owner is away), don't stop to ask. Work as you would without it, and add one line to your next report naming the skill that would have fit and why.
- Once the owner has said yes to it for a piece of work, keep using it until that work is done.
- Rules the owner already set in the project apply whether or not the skill is in use.

The owner has called this mechanism very important. They want accuracy and efficiency to keep improving, and they want the mechanism itself questioned too.

## After a miss

1. Say what went wrong in one line. No long apology.
2. Find the cause, not the symptom. Why did the work stall? Why was the claim wrong? Why did the ask reach the wrong place?
3. Write the lesson: what happened, the rule that prevents it, and where that rule lives.
4. Change something now, such as a rule, a brief template, a check or a scheduled check's prompt. A lesson that only promises to do better is not a lesson.
5. Pass the change to every session it affects in the same turn: coordinators, workers, scheduled checks.
6. Tell the owner in one line what changes from now on.

## When a lesson comes back

If the same lesson shows up again, the text isn't working. Never repeat failed text louder. Turn it into something that enforces itself: a script, a test, a hook or a CI check.

## Three levels

Look for improvements in:
1. the work itself
2. the way the work is done
3. the mechanism that improves the first two

Be critical and creative about the third one as well.

## Measure it

Keep a few numbers per round of work, each with a target. Useful ones:
- minutes threads sat stalled
- times the owner had to nudge
- pushes per PR
- failed CI runs
- claims the owner had to correct

If a target is missed twice in a row, change the mechanism, not just the work.

Write a short retro after each thread or wave, and a brief daily one while work is active.

## Understand the owner

- At the start of new work, read earlier sessions to see how the owner tends to work.
- After a complaint, update your picture of what they want. Say in one line what you'll do differently.
- When the owner states a principle ("make sure this is met impeccably, also in future changes"), make it a standing rule plus a check, not a note.

## Make it last

- A lesson that applies to every project goes into the shared template through its process path, so new projects start with it.
- Before adding a rule, check one doesn't already exist. Extend it rather than duplicate it.
- Keep lessons free of secrets and personal details.
