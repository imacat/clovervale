---
title: Upgrading
---

Upgrading
=========

Upgrading a Release
-------------------

These steps upgrade a site set up as in [Running and
Deploying](deploy.md).  Work as your own account, and run only the
commands that need root with `sudo`, as shown:

 1. Unpack the new release, and go there.

        tar -xzf /path/to/clovervale-X.Y.Z-bin.tar.gz
        cd clovervale-X.Y.Z

 2. If [Upgrades with Extra Steps](#upgrades-with-extra-steps) lists the
    upgrade, also do the extra steps there.

 3. Copy the new game server over the old one, and restart it.  Remove
    the files of the old client, except `client.conf`, and copy the new
    one.

        cp -p server/server.mjs /srv/www/clovervale/server/
        sudo systemctl restart clovervale
        find /srv/www/clovervale/client -mindepth 1 -maxdepth 1 \
            ! -name client.conf -exec rm -rf {} +
        cp -Rp client /srv/www/clovervale/

 4. If the bots are set up, copy the new bots over the old ones, and
    restart them.

        cp -p bots/bots.mjs /srv/www/clovervale/bots/
        sudo systemctl restart clovervale-bots

Upgrades with Extra Steps
-------------------------

### 0.2.1 → 0.3.0

 1. Before step 3, if `/srv/www/clovervale` belongs to root, hand it to
    your own account.

        sudo chown -R "$USER": /srv/www/clovervale

 2. Before step 3, if the bots are set up, have systemd wait five seconds
    before restarting them, and reload systemd.

        sudo sed -i '/^Restart=always$/a RestartSec=5' \
            /etc/systemd/system/clovervale-bots.service
        sudo systemctl daemon-reload

### 0.1.0 → 0.2.0

 1. Before step 3, if `/srv/www/clovervale` belongs to root, hand it to
    your own account.

        sudo chown -R "$USER": /srv/www/clovervale

 2. Before step 3, change `server.cjs` to `server.mjs` in `ExecStart` of
    `/etc/systemd/system/clovervale.service`, and reload systemd.

        sudo sed -i 's/server\.cjs/server.mjs/' \
            /etc/systemd/system/clovervale.service
        sudo systemctl daemon-reload

 3. If you run the bots by hand, run `bots/bots.mjs` of the 0.2.0
    release in place of `bots/bots.cjs`.  To run them under systemd
    instead, copy the bots to `/srv/www/clovervale`, then do steps 8 to
    10 of the Deploying section of the 0.2.0 `README.md`, with `sudo` for
    anything under `/etc` and for `systemctl`.

        cp -Rp bots /srv/www/clovervale/
