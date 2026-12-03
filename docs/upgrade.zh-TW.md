---
title: 升級
---

升級
====

升級發行版
----------

以下步驟用來升級照[執行與部署](deploy.zh-TW.md)架好的網站。用 root 身分：

 1. 把新的發行版解開到一個新的暫存目錄，然後切換過去。

        cd "$(mktemp -d)"
        tar -xzf /path/to/clovervale-*-bin.tar.gz --strip-components=1 \
            --no-same-owner

 2. 如果[需要額外步驟的升級](#需要額外步驟的升級)有列出這次升級，也要做那裡的
    額外步驟。

 3. 把遊戲伺服器和用戶端複製到 `/srv/www/clovervale`，再重新啟動遊戲伺服器。
    新發行版裡已經沒有的檔案會被刪掉，連結都會留著。

        rsync -a --delete --exclude=/.env \
            server/ /srv/www/clovervale/server/
        rsync -a --delete --exclude=/client.conf \
            client/ /srv/www/clovervale/client/
        systemctl restart clovervale

 4. 如果有裝機器人，也把機器人複製到 `/srv/www/clovervale`，再重新啟動。

        rsync -a --delete --exclude=/.env \
            bots/ /srv/www/clovervale/bots/
        systemctl restart clovervale-bots

需要額外步驟的升級
------------------

### 0.1.0 → 0.2.0

 1. 在第 3 步之前，把 `/etc/systemd/system/clovervale.service` 裡 `ExecStart`
    的 `server.cjs` 改成 `server.mjs`，然後讓 systemd 重新載入設定。

        sed -i 's/server\.cjs/server.mjs/' \
            /etc/systemd/system/clovervale.service
        systemctl daemon-reload

 2. 如果你是手動執行機器人，改跑 0.2.0 發行版的 `bots/bots.mjs`，不要再跑
    `bots/bots.cjs`。想改由 systemd 執行的話，等升級完成之後，照 0.2.0
    發行版 `README.md` 的 Deploying 一節，用它第 3 步的作法複製 `bots/`，再做它的
    第 8 到 10 步。
