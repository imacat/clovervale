---
title: Changelog
---

Changelog
=========

0.2.1 (2026/11/25)
------------------

- Add a link preview with the concept art for when the game is shared.
- Use the placeholder site `clovervale.example.com` in `support-files/`,
  and rename the Apache example to `clovervale-apache2.conf`.
- Move setting up the bots to an optional section of its own in the
  deployment guide.
- Let the bots connect to the game server's Unix socket file with a
  `ws+unix:` URL.
- Move the release's README to `docs/deploy.md`, titled "Running and
  Deploying".

0.2.0 (2026/11/24)
------------------

- Replace the cottage at the back of the village with the village chief's
  two-story house.
- Add Martha, the village chief.
- Add Toby.
- Add the debug panel switches Smooth corrections and Foresee pushes.
- Let players talk to Emma the blacksmith.
- Add a trailing camera.
- Add an Inventory of sixteen slots.
- Add four-leaf clovers, a short sword, leather armor, healing potions
  and silver coins.
- Make Space slash at a nearby monster first, rather than talk to a
  villager.
- Make the clover patches three-leaf.
- Make the dialogue more colloquial in all languages.
- Make the arrow keys turn the view; W, A, S and D walk.
- Add the Controls help, shown on the first visit.
- Add gamepad controls.
- Add touch controls.
- Keep speech bubbles on the screen.
- Have Nancy welcome players the first time they talk to her.
- Add Basil.
- Have the bots stroll around the village and say a line now and then.
- Add the story's ending and the credits.
- Start the debug panel collapsed.
- Add nearby chat.
- Add Spanish.
- List the languages in the Unicode order of their names.
- Let the bots read `SERVER_URL` and `BOT_COUNT` from a `.env` file or
  the environment.
- Add a systemd unit for the bots.
- Use a placeholder host in the client's example settings.
- Harden the game server's networking.
- Change English to American spelling and usage.
- Replace `npm run release` with `npm run release:stage`, which only
  stages the release and no longer packs the archives.
- Rename the game server and bots bundles from `server/server.cjs` and
  `bots/bots.cjs` to `server/server.mjs` and `bots/bots.mjs`.

0.1.0 (2026/11/19)
------------------

- First release.
