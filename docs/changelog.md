---
title: Changelog
---

Changelog
=========

0.4.0 (2026/12/6)
-----------------

- Run the browser check in Chromium through Playwright instead of
  Firefox, so it needs a GPU but no display.  Install Chromium for it once
  with `npm run install:browser`.
- Stop the browser check at once with a clear error when the browser has
  no WebGL or draws in software.
- Add a minimap, shown and hidden with M, the gamepad's BACK or the map
  button, with the players, villagers and monsters nearby, the villagers
  and monsters marked by whether they are friendly, hostile or defeated.
- Add a quest list, opened with J, the gamepad's X or the book button,
  with each quest's dialogues and the replies chosen.
- List finished quests in the quest list most recently finished first.
- Mark new quests with a red dot in the quest list and on its button until
  they are read.
- Rename the Inventory to the Backpack, and open it in the middle of the
  screen over a picture of a leather backpack.
- Give the parchment sheets torn edges, folded corners and an aged look,
  different each time one opens.
- Mark the chosen row of Settings and the quest list with a small clover.
- Frame Settings, the Look picker, the Start over question and the
  connection notice in wood.
- Turn the crystal fountain in the plaza back into a water fountain.
- Add a Preview ending button to the debug panel that shows the ending on
  this page alone, leaving the player's progress as it is.
- Tear the left and right edges of the ending scroll as well.
- Ring the minimap with a wooden rim.
- Hang up on an incompatible game server when the page first connects to
  it, instead of leaving an idle player in the village.
- Have the game server catch up at most a second of simulation after a
  stall, and skip the rest.
- Reword Nancy's line about the wild dogs at the village gate, giving
  players more of a hint about the story.
- Begin every log line of the game server and the bots with the date
  and time, the IP address and the player's number.
- Have the game server and the bots log their version at startup, along
  with the main player events such as joining, leaving and finishing the
  game.
- Add an optional `BOT_KEY` setting that keeps the bots out of the game
  server's log.

0.3.0 (2026/12/3)
-----------------

- Add fenced farm fields behind the village houses.
- Let players walk out across the valley to the foot of its slopes.
- Scatter clover patches over the open grass around the village.
- Remove the two paths behind the village.
- Show a welcome message to first-time players before Controls.
- Add links to the source code and the developer docs to Controls.
- Add a Traditional Chinese version of the documentation.
- Rename `og-image.jpg` to `cover.jpg`.
- Show the gamepad's button names in prompts and hints while a gamepad is
  in use.
- Keep the shadows of distant buildings, trees and characters.
- Create the game server's Unix socket file with its final permissions
  from the start.
- Remove the `?server=` parameter of the game page's URL.
- Stop players from dropping or using items during a dialogue.
- Limit the game server's connections with `MAX_CONNECTIONS`, 32 by
  default, and tell turned-away players the village is too crowded.
- Show a notice and reconnect every five seconds when the connection to
  the game server is lost.
- Make a dialogue line take effect when it is answered, not when it is
  shown.
- Keep a disconnected player for five minutes, and resume it when the same
  tab reconnects.
- Add Start over.
- Disconnect clients that send messages too fast.
- Update the hints when switching between touch and mouse.
- Set the village in a valley among the mountains.
- Give joining players one of the least-used looks at random.
- Have each bot rejoin as a new player every five to ten minutes.
- Stop printing the bots' player numbers at startup.
- Add Settings, opened by a gear button, Esc or the gamepad's START, with
  Controls, Language, Music, Volume and Start over.
- Remove the Controls button and the H key.
- Move Language, Music and Volume out of the debug panel.
- Let players change their Look in Settings.
- Add a stream down the valley past the village.
- Have the bots' systemd unit wait five seconds before restarting them.
- Add the "Changelog" and "Upgrading" documents.
- Show the game's version and author in Controls.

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
