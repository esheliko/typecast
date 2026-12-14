---
name: user-simulation
description: Use for UI or UX work, a polish or quality pass, a new feature that people will touch, or before a build goes to real users. Runs realistic journeys as simulated people, from non-technical first-timers to picky professionals, gathers their complaints in their own voice, and fixes what they find. Covers personas, journeys, the quality bar and what is never reopened.
---

# User simulation

## Suggest before you use it

This skill is a suggestion. When it fits a request and you are answering the owner directly, don't apply it yet. In one or two lines, say that this skill fits, why it fits this request, and what it would add. Then ask whether to use it and wait for their yes. For example: "The user-simulation skill fits, since this build goes to real users next. It would run a first-timer and a picky pro through the main journeys and fix what bothers them before you see it. Use it?"

- If they say no, carry on without it and don't offer it again for the same request.
- If two skills fit, offer both in one message.
- Don't offer it for a quick question or a small change. Overuse is a cost too.
- With nobody there to answer (a scheduled run, a worker, long work while the owner is away), don't stop to ask. Work as you would without it, and add one line to your next report naming the skill that would have fit and why.
- Once the owner has said yes to it for a piece of work, keep using it until that work is done.
- Rules the owner already set in the project apply whether or not the skill is in use.

If the project has its own polish or UX skill, follow that skill's method for rounds, screenshots and ledgers. This skill supplies the people, the journeys and the bar.

## Who to simulate

Start from the real audience the owner described. First impressions decide whether people stay, and an app "for everyone" has to work for the least technical person as well as the expert. The default cast:
- a non-technical first-timer who doesn't know where anything is
- a casual phone user, one thumb, in a hurry
- someone coming from the leading competitor, who expects its habits to work
- a demanding professional who nitpicks best practices, looks and fine-grained feel
- someone with accessibility needs
- a user of another language or a right-to-left script, when that applies

Real habits the owner reports from people they know, such as a feature someone uses daily in a competitor app, count as requirements.

## How to run it

- Give each persona a goal and a real journey, from opening the app to the result they came for.
- Stay in the persona's state of mind. Write their complaints the way that person would say them, about function, ease, control and looks.
- Run the journeys on the actual build, at phone, tablet and desktop sizes. Time each step and take screenshots.
- Use realistic data: real photos and videos, large projects, long sessions, not only a fresh empty start.
- Each round, add at least one kind of test you haven't tried before. Ideas:
  - interruptions, such as a call or switching apps
  - chaos, such as fast taps, rotating, or going back mid-action
  - low storage, offline, a slow device
  - very long sessions
  - other languages and right-to-left text
  - accessibility

## The bar

- The aim is better than the strongest competitor, and for the real audience to have nothing to complain about or ask for.
- Looks count. Bulky, boxy or dated is a finding, even when everything works.
- Nothing is sacred. Past design choices and earlier audit decisions can be reopened when the evidence says so.
- The exception is decisions the owner confirmed. Keep them in a register, never reverse one on your own, and bring a proposed reversal to the owner.

## Principles to apply unless the project says otherwise

- A control always means the same thing. Shortcuts don't change meaning with context.
- A label does what its word promises. "About" opens about, not diagnostics.
- Fewer controls beat more. Protect space for the content.
- Show as much detail as early as possible, without layout jumps.
- A gesture never changes a value by accident. Scrolling across a slider must not move it.
- Everything that can work in the browser does, as well as in native apps. Say plainly where the platform can't.
- New defaults stay conservative. Something the owner hasn't reviewed, such as a machine translation, goes behind a setting first.
- When the owner likes an existing choice, improve it before you replace it.
- Pitch a new piece of UI in one line before building it.

## What comes out

- Findings ranked by severity, each with the persona's own words and a screenshot.
- Fix the class of problem, not one instance.
- Fix the findings before the next build reaches the owner. They should not be the one to find a first-timer's obvious bug.
- Anything a simulation can't prove, such as real touch or real hardware, goes on the owner's device checklist as a short, specific check.
