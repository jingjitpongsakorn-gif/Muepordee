# AI disclosure

## Inside the product
Planned: a Gemini model (ID read from an environment variable) behind our own Cloudflare Worker, used for three things only: turning a chat message into a constraints patch, reading a fridge photo into an ingredient list, and reading a receipt photo into prices.

Not used for: the meal plan, the budget calculation, prices, or allergy decisions. Those are deterministic code with tests.

Inputs sent to the model: the user's typed message, downsized photos with EXIF removed, and non-health constraints. Never sent: health data (allergies, diets, medication-related diets). Status on 25 December 2026: the chat helper and the fridge photo reader are written and tested with a fake network, but they are not deployed and have never called a live model. The receipt photo is not built.

The fridge photo: made smaller on the device, location and other metadata removed, sent alone (no answers, no allergies), not stored or logged by our server. Google handles it under its own API terms. The model may only pick from our list of 80 foods, it never guesses amounts, and nothing enters the plan until the user has checked the list. The words shown are written by us. This section is updated when each feature is built.

## During development
- Tool: an AI coding agent (Claude models, among them Opus 5.6, via the OpenBot "App Builder" agent) writes most of the code under the author's direction.
- Four commits written with a DeepSeek model were taken back out with `git revert` on 22 December and the features were written again. The history shows both.
- What the author does: sets requirements, decides architecture and scope, reviews and tests the code, writes the docs, and approves every release.
- Evidence: commit history, `docs/decisions.md`, `docs/qa-notes.md`.

## Recipe data
500 of the 640 recipes (ids with `_v_`, added 2 January 2027) were drafted with AI: a script fills templates with ingredients the app already had. Nobody has cooked them yet, and the app says so on each recipe page. Their nutrition numbers are estimates and are not shown in the app. Allergy tags come from a fixed ingredient table, not from a model's guess, and a test compares every recipe with that table.

## Assets
No AI-generated images or media so far. The app icons are simple shapes drawn by `scripts/make-icons.mjs`. Any added later are listed here.
