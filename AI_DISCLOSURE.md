# AI disclosure

## Inside the product
Planned: a Gemini model (ID read from an environment variable) behind our own Cloudflare Worker, used for three things only: turning a chat message into a constraints patch, reading a fridge photo into an ingredient list, and reading a receipt photo into prices.

Not used for: the meal plan, the budget calculation, prices, or allergy decisions. Those are deterministic code with tests.

Inputs sent to the model: the user's typed message, downsized photos with EXIF removed, and non-health constraints. Never sent: health data (allergies, diets, medication-related diets). Nothing here exists yet; this section is updated when each feature is built.

## During development
- Tool: an AI coding agent (Claude Sonnet 5.5 via the OpenBot "App Builder" agent) writes most of the code under the author's direction.
- What the author does: sets requirements, decides architecture and scope, reviews and tests the code, writes the docs, and approves every release.
- Evidence: commit history, `docs/decisions.md`, `docs/qa-notes.md`.

## Assets
No AI-generated images or media so far. Any added later are listed here.
