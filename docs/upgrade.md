---
title: Upgrading
---

Upgrading
=========

Upgrading a Release
-------------------

These steps upgrade a site set up as in [Running and
Deploying](deploy.md).  As root:

 1. Unpack the new release into a new temporary directory, and go there.

        cd "$(mktemp -d)"
        tar -xzf /path/to/clovervale-*-bin.tar.gz --strip-components=1 \
            --no-same-owner

 2. If [Upgrades with Extra Steps](#upgrades-with-extra-steps) lists the
    upgrade, also do the extra steps there.

 3. Copy the game server and the client to `/srv/www/clovervale`, and
    restart the game server.  This removes the files that the new
    release no longer has, and keeps the links.

        rsync -a --delete --exclude=/.env \
            server/ /srv/www/clovervale/server/
        rsync -a --delete --exclude=/client.conf \
            client/ /srv/www/clovervale/client/
        systemctl restart clovervale

 4. If the bots are set up, copy them to `/srv/www/clovervale` as well,
    and restart them.

        rsync -a --delete --exclude=/.env \
            bots/ /srv/www/clovervale/bots/
        systemctl restart clovervale-bots

Upgrades with Extra Steps
-------------------------

### 0.1.0 → 0.2.0

 1. Before step 3, change `server.cjs` to `server.mjs` in `ExecStart` of
    `/etc/systemd/system/clovervale.service`, and reload systemd.

        sed -i 's/server\.cjs/server.mjs/' \
            /etc/systemd/system/clovervale.service
        systemctl daemon-reload

 2. If you run the bots by hand, run `bots/bots.mjs` of the 0.2.0
    release in place of `bots/bots.cjs`.  To run them under systemd
    instead, once the upgrade is done, follow the Deploying section of
    the 0.2.0 release's `README.md`: copy `bots/` as its step 3 does,
    then do its steps 8 to 10.
