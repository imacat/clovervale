Clovervale
==========

![Clovervale concept art](packages/client/public/cover.jpg)

Clovervale is a small MMORPG world to tuck stories into.

Play it at <https://clovervale.imacat.idv.tw/>, and read its
documentation at <https://clovervale.imacat.idv.tw/docs/>.


Requirements
------------

- [Node.js] 24 or later, with npm.
- [Firefox], only for the browser check.


Commands
--------

Run them all at the project root.

### `npm install`

Installs the dependencies of all packages.

### `npm run build`

Type-checks everything and builds all packages.

### `npm test`

Runs the tests of all packages.

### `npm run coverage`

Runs the tests and reports coverage in `coverage/`.

### `npm run lint`

Lints everything.

### `npm run docs`

Generates the API documentation in `docs/api/`, with a copy in Traditional
Chinese in `docs/api/zh-tw/`.

### `npm run release:stage`

Builds the release and stages it in `release/clovervale-<version>/`,
ready to be packed.

### `npm run clean`

Removes everything the commands above generate.

### `npm run typecheck`

Type-checks everything without building.

### `npm run test:watch`

Runs the tests again whenever a file changes.

### `npm run test:browser`

Builds everything and checks the client in Firefox.

### `npm run build:models`

Regenerates the 3D models of the client.

### `npm run test:models`

Checks that the 3D models are valid glTF and meet the needs of the game.

### For development

#### `npm run dev:server`

Runs the server, restarting it on changes.  Options for the server
follow a `--`, as in `npm run dev:server -- --port 9000`.

#### `npm run dev:client`

Serves the client at <http://localhost:5173/>.

#### `npm run dev:bots`

Runs bots, players that walk around the village by themselves.  Options
for the bots follow a `--`, as in `npm run dev:bots -- --count 8`.


Configuration
-------------

The server listens on port 8080, or on the port of its `--port` option,
or on the Unix socket file of its `--socket` option.  Its day lasts 20
minutes, or as many minutes as its `--day-length` option tells, and the
clock of the world reads 08:00 when the server starts; its `--hold-time`
option instead holds the clock at a fixed time of day, as in
`--hold-time 12:00`.  The server takes 32 connections at once, or as
many as its `MAX_CONNECTIONS` setting tells, and turns away a player
beyond them, whose page tells the village is full; a setting of 0 turns
every player away so.  When the connection of a page drops, the server
keeps its player for five minutes, out of sight, and still counts it
among the connections; a page in the same browser tab that connects
again in that time, by itself or once reloaded, gets that player back
where it left it, with everything it had, and is never turned away; a
copy of the tab gets a player of its own.  A server that has restarted
keeps no players.  A setting of the server is
an environment variable, or else a line of the `.env` file in the
directory that the server is run in, which is `packages/server/.env` for
`npm run dev:server`.  The client connects to port 8080 of the host
that serves its page, or to the server named in the `SERVER_URL` setting
of the `client.conf` file in the directory of the page, as in
`SERVER_URL=ws://game.example.com:9000`, which is
`packages/client/public/client.conf` for `npm run dev:client`.  There
are four bots, or as many as the `--count` option tells, and they
connect to `ws://localhost:8080`, or to the server URL of the `--server`
option, as in `--server ws://game.example.com:9000`, or to the server on
a Unix socket file, named with a `ws+unix:` URL, as in
`--server ws+unix:/run/clovervale/clovervale.sock`.  The `BOT_COUNT`
and `SERVER_URL` settings tell the same as the two options, which take
precedence over them.  A setting is an environment variable, or else a
line of the `.env` file in the directory that the bots are run in,
which is `packages/bots/.env` for `npm run dev:bots`.

Firefox is run as `firefox`, or as the command in the `FIREFOX`
environment variable.


License
-------

Copyright 2026 imacat.

Licensed under the Apache License, Version 2.0.  See [LICENSE](LICENSE).

The exception is the music, "Embers on the Flagstone" by Kaazoom, from
[Pixabay], which is under the [Pixabay Content License].

[Node.js]: https://nodejs.org/
[Firefox]: https://www.mozilla.org/firefox/
[Pixabay]: https://pixabay.com/
[Pixabay Content License]: https://pixabay.com/service/license-summary/
