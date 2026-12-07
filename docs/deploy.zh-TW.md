---
title: 執行與部署
---

四葉谷
======

四葉谷是一個小小的 MMORPG 世界，可以把故事一個個藏進去。
這是可以直接執行的發行版。程式都已經和相依套件打包在一起，除了 [Node.js]
24 以上，什麼都不用裝。

內容
----

| 路徑                       | 是什麼                         |
|----------------------------|--------------------------------|
| `server/server.mjs`        | 遊戲伺服器。                   |
| `client/`                  | 瀏覽器用戶端，全是靜態檔案。   |
| `bots/bots.mjs`            | 不用開畫面的機器人。           |
| `support-files/`           | 架設網站用的範例檔案。         |
| `UPGRADE.zh-TW.md`         | 已部署網站的升級作法。         |
| `CHANGELOG.zh-TW.md`       | 每個版本的變更。               |
| `LICENSE`                  | 四葉谷的授權條款。             |
| `THIRD-PARTY-LICENSES.txt` | 打包進來的相依套件的授權條款。 |

執行
----

先啟動遊戲伺服器。它預設在 8080 連接埠等 WebSocket 連線，也可以用 `--port`
選項換連接埠，或用 `--socket` 選項改聽 Unix socket 檔案。遊戲裡的一天預設是
20 分鐘，可以用 `--day-length` 選項改成別的分鐘數。伺服器一啟動，時鐘是
08:00，除非用 `--hold-time` 選項把時鐘固定在某個時刻，例如
`--hold-time 12:00`。

    node server/server.mjs

遊戲伺服器同時最多收 32 個連線，可以用 `MAX_CONNECTIONS` 設定改數量；人滿了，
後來的玩家就進不來，網頁上會說村子已經客滿了。機器人也算在裡面。設成 0 的話，
遊戲伺服器照樣跑，但誰都進不來。連線斷掉的話，遊戲伺服器會把那個玩家留五分鐘，
這段時間照樣算一個連線，同一個瀏覽器分頁在這段時間連回來，就能拿回原本的玩家；
遊戲伺服器一重新啟動，這些玩家就都沒了。機器人停掉也一樣會被留著。設定可以是
環境變數；沒設的話，如果執行遊戲伺服器的目錄裡有 `.env` 檔案，就看裡面對應的
那一行，範例在 `support-files/.env.server`。環境變數比檔案優先。

    MAX_CONNECTIONS=64 node server/server.mjs

隨便找個靜態網頁伺服器提供 `client/` 目錄，再用瀏覽器打開。例如：

    python3 -m http.server --directory client 8000

用戶端會連到提供網頁那台主機的 8080 連接埠。要用別的遊戲伺服器，就在
`client/` 目錄裡放一個 `client.conf` 指定，例如
`SERVER_URL=ws://game.example.com:9000`，範例在 `support-files/.env.client`。

機器人可跑可不跑。機器人是會自己在村子裡走來走去的玩家，有它們在，村子才不會
冷冷清清；沒有它們，遊戲照樣能玩。預設有 4 個，可以用 `--count`
選項改數量。它們預設連到 `ws://localhost:8080` 的遊戲伺服器，也可以用
`--server` 選項指定 WebSocket 網址。Unix socket 檔案上的遊戲伺服器用
`ws+unix:` 網址表示，例如
`--server ws+unix:/run/clovervale/clovervale.sock`。

    node bots/bots.mjs

`BOT_COUNT` 和 `SERVER_URL` 這兩個設定跟這兩個選項的作用一樣。
設定可以是環境變數；沒設的話，如果執行機器人的目錄裡有 `.env`
檔案，就看裡面對應的那一行，範例在 `support-files/.env.bots`。選項比環境變數優先，環境變數又比檔案優先。

    SERVER_URL=ws://game.example.com:9000 BOT_COUNT=8 node bots/bots.mjs

機器人有自己的紀錄。想讓遊戲伺服器的紀錄也不記機器人的話，就在遊戲伺服器和
機器人兩邊都把 `BOT_KEY` 設成同一把金鑰；兩邊不一樣，或只有一邊有設，
機器人就會跟一般玩家一樣被記下來。金鑰要保密，因為拿到的人也一樣不會被記。
機器人是用 `Authorization` 標頭送出金鑰的，所以遊戲前面的網頁伺服器如果有替
遊戲設 HTTP 認證，這個功能就不能用。

部署
----

`support-files/` 裡的檔案，是部署在 `https://clovervale.example.com/`
的範例：Apache 負責提供用戶端，並把 `/ws` 的 WebSocket 連線透過 Unix socket
檔案轉給遊戲伺服器，systemd 則負責執行遊戲伺服器。機器人另外寫在下面的
[部署機器人](#部署機器人)。請把檔案裡的網站名稱和路徑改成你自己的。用你自己
的帳號做，只有需要 root 的指令才加 `sudo`，如下：

 1. 建立遊戲伺服器和機器人用的使用者和群組，再把 Apache 加進這個群組。

        sudo adduser --system --group --no-create-home clovervale
        sudo adduser www-data clovervale

 2. 把發行版解開，然後切換過去。

        tar -xzf /path/to/clovervale-X.Y.Z-bin.tar.gz
        cd clovervale-X.Y.Z

 3. 建立 `/srv/www/clovervale`，交給你自己的帳號，再把遊戲伺服器和用戶端
    複製過去。

        sudo mkdir -p /srv/www/clovervale
        sudo chown "$USER": /srv/www/clovervale
        cp -Rp server client /srv/www/clovervale/

 4. 把用戶端和遊戲伺服器的範例設定檔複製到 `/etc/node/`，再改成你要的內容。
    遊戲伺服器的使用者必須讀得到它的設定檔。

        sudo mkdir -p /etc/node
        sudo cp support-files/.env.client /etc/node/clovervale.client.conf
        sudo cp support-files/.env.server /etc/node/clovervale.server.conf
        sudo chgrp clovervale /etc/node/clovervale.server.conf
        sudo chmod 640 /etc/node/clovervale.server.conf

 5. 把設定檔連結到用戶端和遊戲伺服器會去找的位置。

        ln -s /etc/node/clovervale.client.conf \
            /srv/www/clovervale/client/client.conf
        ln -s /etc/node/clovervale.server.conf \
            /srv/www/clovervale/server/.env

 6. 把 `support-files/clovervale.service` 複製到 `/etc/systemd/system/`，
    改好之後啟動遊戲伺服器。

        sudo cp support-files/clovervale.service /etc/systemd/system/
        sudo systemctl daemon-reload
        sudo systemctl enable --now clovervale

 7. 幫網站申請 TLS 憑證。把 `support-files/clovervale-apache2.conf` 複製成
    `/etc/apache2/sites-available/clovervale.example.com.conf`，改好之後
    啟用網站。

        sudo cp support-files/clovervale-apache2.conf \
            /etc/apache2/sites-available/clovervale.example.com.conf
        sudo mkdir -p /var/log/apache2/clovervale
        sudo a2enmod ssl headers proxy proxy_http
        sudo a2ensite clovervale.example.com
        sudo systemctl restart apache2

升級的作法見[升級](upgrade.zh-TW.md)。

部署機器人
----------

這一段可以略過。要裝機器人，請先把網站架好。這裡由 systemd 執行機器人，它們跟
玩家一樣透過 Apache 連線。如果機器人的使用者有權限，也可以直接連遊戲伺服器的
Unix socket 檔案，作法見 `support-files/.env.bots`。用你自己的帳號，在解開
發行版的目錄裡（見[部署](#部署)第 2 步）：

 1. 把機器人複製到 `/srv/www/clovervale`。

        cp -Rp bots /srv/www/clovervale/

 2. 把機器人的範例設定檔複製到 `/etc/node/`，再改成你要的內容。機器人的使用者
    必須讀得到這個檔案。

        sudo cp support-files/.env.bots /etc/node/clovervale.bots.conf
        sudo chgrp clovervale /etc/node/clovervale.bots.conf
        sudo chmod 640 /etc/node/clovervale.bots.conf

 3. 把設定檔連結到機器人會去找的位置。

        ln -s /etc/node/clovervale.bots.conf \
            /srv/www/clovervale/bots/.env

 4. 把 `support-files/clovervale-bots.service` 複製到
    `/etc/systemd/system/`，改好之後啟動機器人。

        sudo cp support-files/clovervale-bots.service /etc/systemd/system/
        sudo systemctl daemon-reload
        sudo systemctl enable --now clovervale-bots

機器人的升級作法見[升級](upgrade.zh-TW.md)。

[Node.js]: https://nodejs.org/
