---
title: 升級
---

升級
====

升級發行版
----------

以下步驟用來升級照[執行與部署](deploy.zh-TW.md)架好的網站。用你自己的帳號做，
只有需要 root 的指令才加 `sudo`，如下：

 1. 把新的發行版解開，然後切換過去。

        tar -xzf /path/to/clovervale-X.Y.Z-bin.tar.gz
        cd clovervale-X.Y.Z

 2. 如果[需要額外步驟的升級](#需要額外步驟的升級)有列出這次升級，也要做那裡的
    額外步驟。

 3. 把新的遊戲伺服器蓋掉舊的，再重新啟動。刪掉舊的用戶端檔案，但留著
    `client.conf`，再把新的複製過去。

        cp -p server/server.mjs /srv/www/clovervale/server/
        sudo systemctl restart clovervale
        find /srv/www/clovervale/client -mindepth 1 -maxdepth 1 \
            ! -name client.conf -exec rm -rf {} +
        cp -Rp client /srv/www/clovervale/

 4. 如果有裝機器人，也把新的機器人蓋掉舊的，再重新啟動。

        cp -p bots/bots.mjs /srv/www/clovervale/bots/
        sudo systemctl restart clovervale-bots

需要額外步驟的升級
------------------

### 0.2.1 → 0.3.0

 1. 在第 3 步之前，如果 `/srv/www/clovervale` 是 root 的，把它交給你自己的
    帳號。

        sudo chown -R "$USER": /srv/www/clovervale

 2. 在第 3 步之前，如果有裝機器人，讓 systemd 等五秒再重新啟動它們，然後讓
    systemd 重新載入設定。

        sudo sed -i '/^Restart=always$/a RestartSec=5' \
            /etc/systemd/system/clovervale-bots.service
        sudo systemctl daemon-reload

### 0.1.0 → 0.2.0

 1. 在第 3 步之前，如果 `/srv/www/clovervale` 是 root 的，把它交給你自己的
    帳號。

        sudo chown -R "$USER": /srv/www/clovervale

 2. 在第 3 步之前，把 `/etc/systemd/system/clovervale.service` 裡 `ExecStart`
    的 `server.cjs` 改成 `server.mjs`，然後讓 systemd 重新載入設定。

        sudo sed -i 's/server\.cjs/server.mjs/' \
            /etc/systemd/system/clovervale.service
        sudo systemctl daemon-reload

 3. 如果你是手動執行機器人，改跑 0.2.0 發行版的 `bots/bots.mjs`，不要再跑
    `bots/bots.cjs`。想改由 systemd 執行的話，把機器人複製到
    `/srv/www/clovervale`，再做 0.2.0 的 `README.md` 裡 Deploying 一節的第 8
    到 10 步，凡是動到 `/etc` 底下的，還有 `systemctl`，都要加 `sudo`。

        cp -Rp bots /srv/www/clovervale/
