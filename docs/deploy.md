---
title: Running and Deploying
---

Clovervale
==========

Clovervale is a small MMORPG world to tuck stories into.  This is a
ready-to-run release.  The programs are bundled with their dependencies, so
there is nothing to install except [Node.js] 24 or later.

Contents
--------

| Path                       | What it is                                  |
|----------------------------|---------------------------------------------|
| `server/server.mjs`        | The game server.                            |
| `client/`                  | The browser client, as static files.        |
| `bots/bots.mjs`            | The headless bots.                          |
| `support-files/`           | Example files for deploying on a web site.  |
| `UPGRADE.md`               | How to upgrade a deployed site.             |
| `CHANGELOG.md`             | The changes in each release.                |
| `LICENSE`                  | The license of Clovervale.                  |
| `THIRD-PARTY-LICENSES.txt` | The licenses of the bundled dependencies.   |

Running
-------

Start the game server.  It listens for WebSocket connections on port
8080, or on the port of the `--port` option, or on the Unix socket file
of the `--socket` option.  Its day lasts 20 minutes, or as many minutes
as the `--day-length` option tells, and its clock reads 08:00 when it
starts, unless the `--hold-time` option holds the clock at a fixed time
of day, as in `--hold-time 12:00`.

    node server/server.mjs

The game server takes 32 connections at once, or as many as the
`MAX_CONNECTIONS` setting tells, and turns away a player beyond them,
whose page tells the village is full.  The bots count among them.  A
setting of 0 turns every player away as full, while the game server runs
on.  When a connection drops, the game server keeps its player for five
minutes, still counted among the connections, for the page to get it
back if it connects again in that time from the same browser tab; a
restart of the game server lets every such player go.  A bot that stops
is kept the same way.  A setting is an environment variable, or else a
line of the `.env` file in the directory that the game server is run in,
if there is one; `support-files/.env.server` is an example of it.  An
environment variable takes precedence over the file.

    MAX_CONNECTIONS=64 node server/server.mjs

Serve the `client/` directory with any static web server, and open it in
a web browser.  For example:

    python3 -m http.server --directory client 8000

The client connects to port 8080 of the host that serves the page.  To
use another game server, name it in a `client.conf` in the `client/`
directory, for example `SERVER_URL=ws://game.example.com:9000`;
`support-files/.env.client` is an example of it.

Running the bots is optional.  The bots are players that walk around the
village by themselves, so that the village does not feel empty; the game
works the same without them.  There are 4 of them, or as many as the
`--count` option tells, and they connect to the game server at
`ws://localhost:8080`, or at the WebSocket URL of the `--server` option.
A game server on a Unix socket file is named with a `ws+unix:` URL, as
in `--server ws+unix:/run/clovervale/clovervale.sock`.

    node bots/bots.mjs

The `BOT_COUNT` and `SERVER_URL` settings tell the same as the two
options.  A setting is an environment variable, or else a line of the
`.env` file in the directory that the bots are run in, if there is
one; `support-files/.env.bots` is an example of it.  An option takes
precedence over an environment variable, and an environment variable
over the file.

    SERVER_URL=ws://game.example.com:9000 BOT_COUNT=8 node bots/bots.mjs

The bots keep their own log.  To keep them out of the log of the game
server too, set the same secret key as `BOT_KEY` on both the game server
and the bots; a key that differs, or is set on one side only, leaves
the bots in the log like any player.  Keep the key secret, as anyone
with it is left out of the log too.  The bots send the key in the
`Authorization` header, so this does not work when the web server in
front of the game server uses HTTP authentication for the game.

Deploying
---------

The files in `support-files/` are an example of a deployment at
`https://clovervale.example.com/`, with Apache serving the client and
passing the WebSocket connections at `/ws` on to the game server
through a Unix socket file, and with systemd running the game server.
The bots are covered separately, in
[Deploying the Bots](#deploying-the-bots-optional) below.  Change the
site name and the paths in the files to your own.  Work as your own
account, and run only the commands that need root with `sudo`, as shown:

 1. Create the user and the group of the game server and the bots, and
    let Apache into the group.

        sudo adduser --system --group --no-create-home clovervale
        sudo adduser www-data clovervale

 2. Unpack the release, and go there.

        tar -xzf /path/to/clovervale-X.Y.Z-bin.tar.gz
        cd clovervale-X.Y.Z

 3. Create `/srv/www/clovervale`, hand it to your own account, and copy
    the game server and the client there.

        sudo mkdir -p /srv/www/clovervale
        sudo chown "$USER": /srv/www/clovervale
        cp -Rp server client /srv/www/clovervale/

 4. Copy the example settings files of the client and the game server to
    `/etc/node/`, and edit them.  The user of the game server must be
    able to read its file.

        sudo mkdir -p /etc/node
        sudo cp support-files/.env.client /etc/node/clovervale.client.conf
        sudo cp support-files/.env.server /etc/node/clovervale.server.conf
        sudo chgrp clovervale /etc/node/clovervale.server.conf
        sudo chmod 640 /etc/node/clovervale.server.conf

 5. Link the settings files to where the client and the game server look
    for them.

        ln -s /etc/node/clovervale.client.conf \
            /srv/www/clovervale/client/client.conf
        ln -s /etc/node/clovervale.server.conf \
            /srv/www/clovervale/server/.env

 6. Copy `support-files/clovervale.service` to `/etc/systemd/system/`,
    edit it, and start the game server.

        sudo cp support-files/clovervale.service /etc/systemd/system/
        sudo systemctl daemon-reload
        sudo systemctl enable --now clovervale

 7. Obtain a TLS certificate for the site.  Copy
    `support-files/clovervale-apache2.conf` to
    `/etc/apache2/sites-available/clovervale.example.com.conf`, edit
    it, and enable the site.

        sudo cp support-files/clovervale-apache2.conf \
            /etc/apache2/sites-available/clovervale.example.com.conf
        sudo mkdir -p /var/log/apache2/clovervale
        sudo a2enmod ssl headers proxy proxy_http
        sudo a2ensite clovervale.example.com
        sudo systemctl restart apache2

To upgrade, see [Upgrading](upgrade.md).

Deploying the Bots (Optional)
-----------------------------

Set up the bots after the site.  Here systemd runs the bots, and they
connect through Apache, as the players do.  They may instead connect
straight to the Unix socket file of the game server, if their user can;
`support-files/.env.bots` shows how.  In the directory of the unpacked
release (see step 2 of [Deploying](#deploying)), as your own account:

 1. Copy the bots to `/srv/www/clovervale`.

        cp -Rp bots /srv/www/clovervale/

 2. Copy the example settings file of the bots to `/etc/node/`, and
    edit it.  The user of the bots must be able to read it.

        sudo cp support-files/.env.bots /etc/node/clovervale.bots.conf
        sudo chgrp clovervale /etc/node/clovervale.bots.conf
        sudo chmod 640 /etc/node/clovervale.bots.conf

 3. Link the settings file to where the bots look for it.

        ln -s /etc/node/clovervale.bots.conf \
            /srv/www/clovervale/bots/.env

 4. Copy `support-files/clovervale-bots.service` to
    `/etc/systemd/system/`, edit it, and start the bots.

        sudo cp support-files/clovervale-bots.service /etc/systemd/system/
        sudo systemctl daemon-reload
        sudo systemctl enable --now clovervale-bots

To upgrade the bots, see [Upgrading](upgrade.md).

[Node.js]: https://nodejs.org/
