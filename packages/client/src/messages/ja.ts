// The Clovervale project.
// Copyright 2026 imacat.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
//
// Authors:
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/18
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/messages/ja The text of the page in Japanese.
 */

import type { MessageTable } from './en.ts';

/** The text of the page in Japanese, by message. */
export const JA_MESSAGES: MessageTable = {
  title: 'クローバーヴェイル',

  'server.connecting': '接続中',
  'server.connected': '接続済み（プロトコル {version}）',
  'server.incompatible': '非互換（プロトコル {version}）',
  'server.misbehaving': '不正な応答',
  'server.disconnected': '切断',
  'server.full': '村はいっぱいです',

  'models.loading': '読み込み中',
  'models.shown': '{shown} 個表示',
  'models.shownWithProblem': '{shown} 個表示、問題 {problems} 件',
  'models.shownWithProblems': '{shown} 個表示、問題 {problems} 件',
  'model.missing': 'ファイルなし',
  'model.failed': '読み込み失敗',
  'model.failedWithDetail': '読み込み失敗：{detail}',

  'panel.server': 'サーバー',
  'panel.models': 'モデル',
  'panel.timeOfDay': '時刻',
  'panel.camera': 'カメラ対象',
  'panel.trailingCamera': '追従カメラ',
  'panel.turnRate': '旋回速度（°/s）',
  'panel.deadZone': '不感帯（°）',
  'panel.easeTime': '加減速時間（s）',
  'panel.angleLimit': '角度上限（°）',
  'panel.recenterDelay': '復帰待ち時間（s）',
  'panel.predict': '予測',
  'panel.smooth': '補正の平滑化',
  'panel.foreseePushes': '押しのけの先読み',
  'panel.netDelay': '通信遅延（ms）',
  'panel.interpolate': '補間',
  'panel.delay': '補間遅延（ms）',
  'panel.compensate': 'ラグ補償',
  'panel.obstacles': '障害物を表示',
  'panel.previewTime': '時刻プレビュー',
  'panel.previewHour': 'プレビュー時刻',
  'panel.music': '音楽',
  'panel.volume': '音楽の音量',
  'panel.language': '言語',
  'panel.snapshot': '最新スナップショット',
  'panel.player': 'プレイヤー',
  'panel.players': 'プレイヤー数',
  'panel.position': '位置',
  'panel.yaw': 'ヨー角',
  'panel.action': 'アクション',
  'panel.health': '体力',
  'panel.monster': 'モンスター',
  'panel.monsterMode': 'モンスター状態',
  'panel.monsterAction': 'モンスターのアクション',
  'panel.monsterHealth': 'モンスターの体力',
  'panel.monsterAt': 'モンスターの位置',
  'panel.prediction': '予測',
  'panel.predicted': '予測位置',
  'panel.corrections': '補正回数',
  'panel.spaceKey': 'スペースキー',
  'panel.displayed': '表示',
  'panel.drawnAt': '描画位置',
  'panel.behind': '遅れ',
  'panel.lastSlash': '直前の斬撃',
  'panel.result': '結果',
  'panel.judgedBack': '巻き戻し判定',
  'panel.modelProblems': 'モデルの問題',

  'camera.own': '自キャラ',
  'camera.ownWithId': '自キャラ（{id}）',

  'readout.player': '{id}、外見 {appearance}',
  'readout.dead': '{health}、死亡',
  'readout.corrections': '{count} 回、直近 {size} m',
  'readout.timeOfDay': '{time}、{phase}',
  'action.Idle': '待機',
  'action.Walk': '歩行',
  'action.Slash': '斬撃',
  'action.Drink': '水飲み',
  'action.Talk': '会話',
  'action.Die': '死亡',
  'monsterAction.Idle': '待機',
  'monsterAction.Walk': '歩行',
  'monsterAction.Attack': '攻撃',
  'monsterAction.Die': '死亡',
  'monsterAction.Sit': '座る',
  'monsterMode.idle': '待機',
  'monsterMode.wander': '徘徊',
  'monsterMode.chase': '追跡',
  'monsterMode.return': '帰還',
  'monsterMode.dead': '死亡',
  'monsterMode.approach': '接近',
  'monsterMode.talk': '会話',
  'monsterMode.sit': '座り込み',
  'monster.gone': '不在',
  'slash.hit': '命中',
  'slash.missed': 'ミス',
  'dayPhase.dawn': '夜明け',
  'dayPhase.day': '昼',
  'dayPhase.dusk': '夕暮れ',
  'dayPhase.night': '夜',

  'prompt.drink': 'スペースキーで噴水の水を飲む',
  'prompt.talk': 'スペースキーで{name}と話す',
  'prompt.pick': 'スペースキーで{item}を拾う',
  'prompt.full': '持ち物がいっぱいで{item}を拾えない',
  'prompt.enter': 'スペースキーで巣穴に潜る',
  'prompt.climb': 'スペースキーでロープを登る',
  'prompt.open': 'スペースキーで{container}を開ける',
  'prompt.fullContainer': '持ち物がいっぱいで{container}から何も取り出せない',
  'prompt.empty': '{container}は空っぽだ',
  'touchPrompt.drink': 'アクションボタンで噴水の水を飲む',
  'touchPrompt.talk': 'アクションボタンで{name}と話す',
  'touchPrompt.pick': 'アクションボタンで{item}を拾う',
  'touchPrompt.enter': 'アクションボタンで巣穴に潜る',
  'touchPrompt.climb': 'アクションボタンでロープを登る',
  'touchPrompt.open': 'アクションボタンで{container}を開ける',
  'padPrompt.drink': 'A ボタンで噴水の水を飲む',
  'padPrompt.talk': 'A ボタンで{name}と話す',
  'padPrompt.pick': 'A ボタンで{item}を拾う',
  'padPrompt.enter': 'A ボタンで巣穴に潜る',
  'padPrompt.climb': 'A ボタンでロープを登る',
  'padPrompt.open': 'A ボタンで{container}を開ける',
  'spaceKey.slash': '斬る',
  'spaceKey.drink': '噴水の水を飲む',
  'spaceKey.talk': '{name}と話す',
  'spaceKey.nothing': 'なし',
  'spaceKey.pick': '{item}を拾う',
  'spaceKey.full': 'なし（持ち物がいっぱい）',
  'spaceKey.enter': '巣穴に潜る',
  'spaceKey.climb': 'ロープを登る',
  'spaceKey.open': '{container}を開ける',
  'spaceKey.empty': 'なし（{container}は空っぽ）',

  'inventory.title': '持ち物',
  'inventory.icon': '持ち物 (I)',
  'inventory.padIcon': '持ち物 (Y)',
  'inventory.silverOne': '銀貨 1枚',
  'inventory.silver': '銀貨 {count}枚',
  'inventory.hint': '矢印キーで選択、Enter で使う、Esc か I で閉じる',
  'dialogue.hint': '矢印キーで選択、Enter で答える',
  'dialogue.hintEnd': 'Enter で閉じる',
  'inventory.touchHint': 'アイテムをタップして操作を選ぶ、左上の袋で閉じる',
  'dialogue.touchHint': '答えをタップして選ぶ',
  'dialogue.touchHintEnd': 'ここをタップして閉じる',
  'inventory.padHint': '左スティックで選択、A で使う、B か Y で閉じる',
  'dialogue.padHint': '左スティックで選択、A で答える',
  'dialogue.padHintEnd': 'A で閉じる',
  'touch.action': 'アクション',
  'touch.stick': '移動',
  'chat.icon': 'チャット (Enter)',
  'chat.input': '近くのプレイヤーにひとこと',
  'chat.send': '送信',
  'chat.cancel': 'キャンセル',
  'restart.icon': 'はじめから (R)',
  'restart.padIcon': 'はじめから (BACK)',
  'restart.question':
    '今の旅はここまでにして、はじめからやり直しますか？',
  'help.title': '操作説明',
  'help.icon': '操作説明 (H)',
  'help.padIcon': '操作説明 (START)',
  'help.close': '閉じる',
  'help.ok': 'OK',
  'help.walk': '移動',
  'help.turn': '視点を回す',
  'help.mouse': 'ドラッグで視点を回す、ホイールでズーム',
  'help.interact': '調べる・話す・攻撃',
  'help.chat': '近くのプレイヤーに話しかける',
  'help.bag': '持ち物を開く',
  'help.choose': '持ち物や会話で選んで決定',
  'help.escape': '持ち物やこの説明を閉じる',
  'help.help': 'この説明を開く',
  'help.restart': 'ゲームをはじめからやり直す',
  'help.keyboard': 'キーボードとマウス',
  'help.gamepad': 'ゲームパッド',
  'help.padInteract': '調べる・話す・攻撃、この説明を閉じる',
  'help.padBag': '持ち物を開く・閉じる',
  'help.zoom': 'ズームアウト・イン、説明のページ切り替え',
  'help.padHelp': 'この説明を開く・閉じる',
  'help.previous': '前のページ（← か LB）',
  'help.next': '次のページ（→ か RB）',
  'help.page': '{page} / {count} ページ',
  'help.touch': 'タッチ',
  'help.touchWalk': '左下のスティックを押したままドラッグして移動',
  'help.touchTurn': '画面のほかの場所をドラッグして視点を回す',
  'help.touchZoom': '2本指でつまんでズームイン・アウト',
  'help.touchAction': '右下のアクションボタンで調べる・話す・攻撃',
  'help.touchChoose': '持ち物や会話ではタップして選ぶ',
  'help.touchButtons':
    '左上のボタンで持ち物・この説明・チャットを開いたり、' +
    'はじめからやり直したりする',
  'help.credits': 'クレジット',
  'help.source': 'ソースコード：',
  'help.docs': '開発者向けドキュメント',
  'welcome.title': 'クローバーヴェイルへようこそ。',
  'welcome.village':
    '山あいにひっそりとたたずむこの小さな村は、' +
    '大きな木と水晶の噴水を囲むように広がり、' +
    '村の人たちは穏やかに暮らしています。',
  'welcome.unrest': 'でも最近、このあたりはどうも様子がおかしいようで……',
  'welcome.invite': 'あちこち歩いて、村の人たちと話してみましょう。',
  'welcome.hint': '何かキーを押して続ける',
  'welcome.touchHint': 'タップして続ける',
  'welcome.padHint': '何かボタンを押して続ける',
  'ending.text': '証拠と情報を携えて、あなたは王都へ向かった。',
  'ending.end': '（完）',
  'notice.full': '村は人でいっぱいです。また後で来てくださいね。',
  'notice.lost': '接続が切れました。再接続しています…',
  'credits.title': 'クレジット',
  'credits.version': 'バージョン {version}',
  'credits.author': '作者',
  'credits.authorName': 'imacat',
  'credits.ai': 'AI 支援',
  'credits.music': '音楽',
  'credits.musicTitle': '「{title}」',
  'credits.musicSource': '{author} 作、{source} より',
  'credits.libraries': 'ライブラリ',
  'credits.license': 'ライセンス',
  'credits.gameLicense':
    'このゲームプロジェクトは {license} で公開しています。音楽とライブラリはそれぞれのライセンスに従います。',
  'itemNotice.gained': '{item}を手に入れた',
  'silverNotice.gainedOne': '銀貨を1枚手に入れた',
  'silverNotice.gained': '銀貨を{count}枚手に入れた',
  'itemAction.use': '使う',
  'itemAction.drop': '捨てる',
  'item.clover': '四つ葉のクローバー',
  'item.clover.specific': '四つ葉のクローバー',
  'item.clover.received': '四つ葉のクローバー',
  'item.sword': '短剣',
  'item.sword.specific': '短剣',
  'item.sword.received': '短剣',
  'item.leatherArmor': '革の鎧',
  'item.leatherArmor.specific': '革の鎧',
  'item.leatherArmor.received': '革の鎧',
  'item.healingPotion': '回復薬',
  'item.healingPotion.specific': '回復薬',
  'item.healingPotion.received': '回復薬',
  'item.clovervaleMessage': '四葉谷の情報',
  'item.clovervaleMessage.specific': '四葉谷の情報',
  'item.clovervaleMessage.received': '四葉谷の情報',
  'item.spyToken': '四葉谷のスパイの証',
  'item.spyToken.specific': '四葉谷のスパイの証',
  'item.spyToken.received': '四葉谷のスパイの証',
  'item.marthaOintment': 'マーサの塗り薬',
  'item.marthaOintment.specific': 'マーサの塗り薬',
  'item.marthaOintment.received': 'マーサの塗り薬',
  'container.chest': '宝箱',
  'container.barrel': '樽',

  'villager.nancy.name': 'ナンシー',
  'villager.nancy.line.1':
    'クローバーヴェイルへようこそ！何かあったら村長さんのところに行ってね。奥のいちばん大きな家に住んでるから。',
  'villager.nancy.line.2':
    '村の入り口に野犬がいて、みんな外に出られないの。どうしよう……',
  'villager.emma.name': '鍛冶屋のエマ',
  'villager.emma.line.1': 'ちょっと待ってて。先にこの刀を打っちゃうから。',
  'villager.emma.line.2': 'あんまり近づかないでね。火花が飛ぶよ。',
  'villager.martha.name': '村長マーサ',
  'villager.martha.line.1':
    'クローバーヴェイルへようこそ。村長のマーサよ。何かあったら、いつでもいらっしゃい。',
  'villager.martha.line.2':
    'あの井戸はとっくに涸れちゃってね。子どもが落ちないように、ふさいでおいたのよ。',
  'villager.toby.name': 'トビー',
  'villager.toby.line.1':
    'ママがね、おそとに出ちゃダメだって。野良犬がいるんだって。',
  'villager.toby.line.2':
    '用があるなら、村長さんのところに行ってね。いちばん大きい' +
    'おうちに住んでるよ。',
  'villager.toby.line.3':
    '四つ葉のをさがしてるんだ！見つけたら、いいことがあるんだよ。',
  'villager.toby.found': 'あった！',
  'villager.toby.gift': 'これ、あげる！いいことがあるよ。',
  'villager.basil.name': 'バジル',
  'villager.guard.name': '関所の衛兵',
  'villager.guard.line.1':
    '悪いね、王様の命令なんだ。ここは誰も通せないよ。',
  'villager.edwin.name': '囚人',
  'villager.edwin.knownName': '使者エドウィン',
  'villager.edwin.call': '助けてくれ！誰かいないのか？',
  'dialogue.edwin.plea': '助けてくれ！頼む！',
  'dialogue.edwin.askWho': '誰？どうしてそんなところにいるの？',
  'dialogue.edwin.identity':
    '私は王国の使者、エドウィンだ。敵国の様子を探りに来たんだが、捕まって、ここに閉じ込められてるんだ。',
  'dialogue.edwin.offerKey': '待ってて。鍵を見つけて、出してあげるから。',
  'dialogue.edwin.errand':
    'いや、もう間に合わない。陛下にすぐ知らせなきゃならない大事な情報があるんだ。この布に書いておいたから、急いで陛下に届けてくれ。一刻を争うんだ、早く！',
  'dialogue.edwin.reminder':
    'まだ陛下のところに行ってないのか？早く行ってくれ！',
  'dialogue.edwin.wonder':
    '陛下のところに行ったんじゃないのか？なんでまだここにいるんだ？',
  'dialogue.edwin.tellLost': '預かった情報、なくしちゃった。',
  'dialogue.edwin.rewrite':
    '大丈夫だ、もう一度書く。急いで陛下に届けてくれ。一刻を争うんだ、早く！',
  'dialogue.martha.ask': 'あなた、誰？どうして井戸から出てきたの？',
  'dialogue.martha.tellEnvoy':
    '村長！井戸の中に王国の使者が閉じ込められてるんだ。早く助けてあげて！',
  'dialogue.martha.tellPrisoner':
    '村長！井戸の中に人が閉じ込められてるんだ。早く助けてあげて！',
  'dialogue.martha.confession':
    'ふん、バレちゃったのね！私は敵国のスパイよ。あの王国の使者が情報を持ってこっそり逃げようとしたから、捕まえて閉じ込めてやったの。知られたからには、あなたにも残ってもらうわ。あの人と一緒にね！',
  'dialogue.martha.welcome': 'あら、こんにちは、旅の人！何かご用？',
  'dialogue.martha.askMedicine':
    'トビーが外で遊んでて、転んでけがしちゃったんだ。何か薬はある？',
  'dialogue.martha.ointment':
    'あらまあ！子どもってのは、遊びだすと夢中なんだから。けがはひどいの？ほら、この薬、早くトビーに持っていってあげて！',
  'dialogue.martha.hurry': '早くトビーに持っていってあげて！',
  'dialogue.martha.wonder': 'トビーはどう？薬、塗ってあげた？',
  'dialogue.martha.tellLost': 'ごめん、薬をなくしちゃった。',
  'dialogue.martha.replace':
    'いいのよ、もうひと瓶あげるから。ほら、早くトビーに持っていってあげて！',
  'dialogue.toby.hurt':
    'うえーん……さっき転んじゃった。いたいよう。パパもママも畑に行ってるの。ママがね、なにかあったら村長さんのところに行きなさいって……',
  'dialogue.toby.promise':
    '村長さんに聞いてくるね。ここで待ってて。どこにも行っちゃだめだよ。',
  'dialogue.toby.moan': 'いたいよう……',
  'dialogue.toby.dress':
    'じっとしてて。薬、塗ってあげるね。はい、できた。これからは気をつけて遊ぶんだよ！',
  'dialogue.toby.thanks': 'うん。ありがとう！これ、あげる！',
  'dialogue.basil.offer':
    'こんにちは、こんにちは！回復薬、いかがですか？一本たったの銀貨3枚ですよ！',
  'dialogue.basil.buy': '一本ください。',
  'dialogue.basil.decline': 'いえ、けっこうです。',
  'dialogue.basil.sold':
    'はい、どうぞ！これは……うん、たぶん回復薬で合ってます。落として割らないように気をつけてくださいね！',
  'dialogue.basil.short':
    'あっ、銀貨が足りないみたいです。すみません、ぼくも食べていかなきゃいけないので……',
  'dialogue.basil.full':
    'かばん、もういっぱいみたいですね。ちょっと整理してから、また来てください！',
  'dialogue.basil.farewell': 'はい、また必要になったら、いつでも来てくださいね！',
  'dialogue.guard.showToken':
    '待って、この証を見て！村長は敵国のスパイだったんだ。' +
    '王様に届けなきゃいけない情報もあるんだよ。',
  'dialogue.guard.pass':
    'これは確かに敵国の印だ！村長がスパイだって？' +
    'それなら王様に知らせないと。さあ、通っていいよ。急いで！',
  'dialogue.guard.welcomeBack': 'ああ、君か。ほら、入って。',
  'dialogue.guard.farewell': 'まだ道は長いよ。気をつけてね。',

  'phrase.herbScent': 'この草、何ですか？いい香りですね。',
  'phrase.headacheHerb': '頭痛に効く薬草って、ありますか？',
  'phrase.swordPrice': 'この剣、いくらですか？',
  'phrase.lighterSword': 'もう少し軽いの、ありませんか？これだと重くて……',
  'phrase.slowDown': 'ねえ、そんなに走ると転んじゃうよ。ゆっくりね。',
  'phrase.stayInside': '村の外に出ちゃだめだよ。野犬がいるからね。',
  'phrase.askInn': 'この辺に、休める宿ってありますか？',
  'phrase.askApothecary': 'すみません、薬草屋さんにはどう行けばいいですか？',
  'phrase.askEmma': 'すみません、エマさんはどこにいますか？',
  'phrase.askBasil': 'すみません、バジルさんはどこにいますか？',
  'phrase.askNancy': 'すみません、ナンシーさんはどこにいますか？',
};
