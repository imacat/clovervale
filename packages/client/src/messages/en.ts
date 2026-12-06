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
 * @module client/messages/en The text of the page in English, which names
 *   every message the page has.
 */

import type { VillagerId } from '@clovervale/shared';

/**
 * The text of the page in English, by message.  A name in braces, as in
 * `{name}`, stands for a value the message takes.  What a villager says is
 * a list of lines, numbered from one, as in `villager.nancy.line.1`.  A
 * phrase a player says goes by its code, as in `phrase.askInn`.
 */
export const EN_MESSAGES = {
  title: 'Clovervale',
  author: 'imacat',
  version: 'Version {version}',

  'server.connecting': 'connecting',
  'server.connected': 'connected (protocol {version})',
  'server.incompatible': 'incompatible (protocol {version})',
  'server.misbehaving': 'misbehaving',
  'server.disconnected': 'disconnected',
  'server.full': 'the village is full',

  'models.loading': 'loading',
  'models.shown': '{shown} shown',
  'models.shownWithProblem': '{shown} shown, {problems} problem',
  'models.shownWithProblems': '{shown} shown, {problems} problems',
  'model.missing': 'missing',
  'model.failed': 'failed to load',
  'model.failedWithDetail': 'failed to load: {detail}',

  'panel.server': 'Server',
  'panel.models': 'Models',
  'panel.timeOfDay': 'Time of day',
  'panel.camera': 'Camera on',
  'panel.trailingCamera': 'Trailing camera',
  'panel.turnRate': 'Turn rate (°/s)',
  'panel.deadZone': 'Dead zone (°)',
  'panel.easeTime': 'Ease time (s)',
  'panel.angleLimit': 'Angle limit (°)',
  'panel.recenterDelay': 'Recenter delay (s)',
  'panel.predict': 'Predict',
  'panel.smooth': 'Smooth corrections',
  'panel.foreseePushes': 'Foresee pushes',
  'panel.netDelay': 'Net delay (ms)',
  'panel.interpolate': 'Interpolate',
  'panel.delay': 'Delay (ms)',
  'panel.compensate': 'Compensate lag',
  'panel.obstacles': 'Show obstacles',
  'panel.previewTime': 'Time preview',
  'panel.previewHour': 'Time',
  'panel.previewEnding': 'Preview ending',
  'panel.snapshot': 'Latest snapshot',
  'panel.player': 'Player',
  'panel.players': 'Players',
  'panel.position': 'Position',
  'panel.yaw': 'Yaw',
  'panel.action': 'Action',
  'panel.health': 'Health',
  'panel.monster': 'Monster',
  'panel.monsterMode': 'Monster',
  'panel.monsterAction': 'Monster action',
  'panel.monsterHealth': 'Monster health',
  'panel.monsterAt': 'Monster at',
  'panel.prediction': 'Prediction',
  'panel.predicted': 'Predicted',
  'panel.corrections': 'Corrections',
  'panel.spaceKey': 'Space key',
  'panel.displayed': 'Displayed',
  'panel.drawnAt': 'Drawn at',
  'panel.behind': 'Behind',
  'panel.lastSlash': 'Last slash',
  'panel.result': 'Result',
  'panel.judgedBack': 'Judged back',
  'panel.modelProblems': 'Model problems',

  'camera.own': 'Own player',
  'camera.ownWithId': 'Own player ({id})',

  'readout.player': '{id}, appearance {appearance}',
  'readout.dead': '{health}, dead',
  'readout.corrections': '{count}, last {size} m',
  'readout.timeOfDay': '{time}, {phase}',
  'action.Idle': 'Idle',
  'action.Walk': 'Walk',
  'action.Slash': 'Slash',
  'action.Drink': 'Drink',
  'action.Talk': 'Talk',
  'action.Die': 'Die',
  'monsterAction.Idle': 'Idle',
  'monsterAction.Walk': 'Walk',
  'monsterAction.Attack': 'Attack',
  'monsterAction.Die': 'Die',
  'monsterAction.Sit': 'Sit',
  'monsterMode.idle': 'idle',
  'monsterMode.wander': 'wander',
  'monsterMode.chase': 'chase',
  'monsterMode.return': 'return',
  'monsterMode.dead': 'dead',
  'monsterMode.approach': 'approach',
  'monsterMode.talk': 'talk',
  'monsterMode.sit': 'sit',
  'monster.gone': 'gone',
  'slash.hit': 'hit',
  'slash.missed': 'missed',
  'dayPhase.dawn': 'dawn',
  'dayPhase.day': 'day',
  'dayPhase.dusk': 'dusk',
  'dayPhase.night': 'night',

  'prompt.drink': 'Press Space to drink from the fountain',
  'prompt.talk': 'Press Space to talk to {name}',
  'prompt.pick': 'Press Space to pick up {item}',
  'prompt.full': 'Your backpack is full, so you cannot pick up {item}',
  'prompt.enter': 'Press Space to go down the burrow',
  'prompt.climb': 'Press Space to climb up the rope',
  'prompt.open': 'Press Space to open the {container}',
  'prompt.fullContainer':
    'Your backpack is full, so you cannot take anything from the {container}',
  'prompt.empty': 'The {container} is empty',
  'touchPrompt.drink': 'Tap the action button to drink from the fountain',
  'touchPrompt.talk': 'Tap the action button to talk to {name}',
  'touchPrompt.pick': 'Tap the action button to pick up {item}',
  'touchPrompt.enter': 'Tap the action button to go down the burrow',
  'touchPrompt.climb': 'Tap the action button to climb up the rope',
  'touchPrompt.open': 'Tap the action button to open the {container}',
  'padPrompt.drink': 'Press A to drink from the fountain',
  'padPrompt.talk': 'Press A to talk to {name}',
  'padPrompt.pick': 'Press A to pick up {item}',
  'padPrompt.enter': 'Press A to go down the burrow',
  'padPrompt.climb': 'Press A to climb up the rope',
  'padPrompt.open': 'Press A to open the {container}',
  'spaceKey.slash': 'slash',
  'spaceKey.drink': 'drink from the fountain',
  'spaceKey.talk': 'talk to {name}',
  'spaceKey.nothing': 'nothing',
  'spaceKey.pick': 'pick up {item}',
  'spaceKey.full': 'nothing, as the backpack is full',
  'spaceKey.enter': 'go down the burrow',
  'spaceKey.climb': 'climb up the rope',
  'spaceKey.open': 'open the {container}',
  'spaceKey.empty': 'nothing, as the {container} is empty',

  'inventory.title': 'Backpack',
  'inventory.icon': 'Backpack (I)',
  'inventory.padIcon': 'Backpack (Y)',
  'inventory.silverOne': '1 silver coin',
  'inventory.silver': '{count} silver coins',
  'inventory.hint': 'Arrow keys to choose, Enter to use, Esc or I to close',
  'dialogue.hint': 'Arrow keys to choose, Enter to reply',
  'dialogue.hintEnd': 'Enter to close',
  'inventory.touchHint':
    'Tap an item for options; tap the backpack at top left to close',
  'dialogue.touchHint': 'Tap a reply to answer',
  'dialogue.touchHintEnd': 'Tap here to close',
  'inventory.padHint': 'Left stick to choose, A to use, B or Y to close',
  'dialogue.padHint': 'Left stick to choose, A to reply',
  'dialogue.padHintEnd': 'A to close',
  'touch.action': 'Action',
  'touch.stick': 'Walk',
  'chat.icon': 'Chat (Enter)',
  'chat.input': 'Say something to the players nearby',
  'chat.send': 'Say it',
  'chat.cancel': 'Cancel',
  'radar.icon': 'Minimap (M)',
  'radar.padIcon': 'Minimap (BACK)',
  'radar.title': 'Minimap',
  'radar.north': 'N',
  'journal.icon': 'Quests (J)',
  'journal.padIcon': 'Quests (X)',
  'journal.iconNew': 'Quests (J): new',
  'journal.padIconNew': 'Quests (X): new',
  'journal.new': 'New',
  'journal.title': 'Quests',
  'journal.done': 'Done',
  'journal.back': 'Back to the quests',
  'journal.you': 'You',
  'journal.empty': "You haven't started any quests yet.",
  'journal.hint': 'Arrow keys to choose, Enter to read, Esc or J to close',
  'journal.questHint': 'Arrow keys to scroll, Esc to go back, J to close',
  'journal.padHint': 'Left stick to choose, A to read, B or X to close',
  'journal.padQuestHint': 'Left stick to scroll, B to go back, X to close',
  'journal.touchHint': 'Tap a quest to read it, tap the book to close',
  'journal.touchQuestHint': 'Swipe to scroll, tap the arrow to go back',
  'quest.tobyHurt': 'Toby Takes a Tumble',
  'quest.clovervale': 'Beneath the Valley',
  'restart.question': 'Leave this journey behind and start over?',
  'settings.icon': 'Settings (Esc)',
  'settings.padIcon': 'Settings (START)',
  'settings.title': 'Settings',
  'settings.language': 'Language',
  'settings.music': 'Music',
  'settings.volume': 'Volume',
  'settings.on': 'On',
  'settings.off': 'Off',
  'settings.percent': '{percent}%',
  'settings.quieter': 'Turn it down',
  'settings.louder': 'Turn it up',
  'settings.restart': 'Start over',
  'settings.look': 'Look',
  'look.count': 'Look {number} / {count}',
  'look.previous': 'Previous look',
  'look.next': 'Next look',
  'look.confirm': 'Confirm',
  'look.hint':
    'Left and right arrows to choose, Enter to confirm, Esc to cancel',
  'look.padHint': 'Left stick to choose, A to confirm, B to cancel',
  'settings.hint':
    'Arrow keys to choose and adjust, Enter to select, Esc to close',
  'settings.padHint':
    'Left stick to choose and adjust, A to select, B or START to close',
  'help.title': 'Controls',
  'help.close': 'Close',
  'help.ok': 'OK',
  'help.walk': 'Walk',
  'help.turn': 'Turn the view',
  'help.mouse': 'Drag to turn the view, scroll to zoom',
  'help.interact': 'Interact, talk, attack',
  'help.chat': 'Say something to the players nearby',
  'help.bag': 'Open the backpack',
  'help.choose': 'Choose and confirm in menus and dialogues',
  'help.escape': "Go back, or close what's open",
  'help.settings': "Open the settings, or close what's open",
  'help.keyboard': 'Keyboard and mouse',
  'help.gamepad': 'Gamepad',
  'help.padInteract': 'Interact, talk, attack, or close this help',
  'help.padBag': 'Open or close the backpack',
  'help.radar': 'Show or hide the minimap',
  'help.journal': 'Open the quest list',
  'help.padJournal': 'Open or close the quest list',
  'help.zoom': 'Zoom out / in, or turn the pages of this help',
  'help.previous': 'Previous page (← or LB)',
  'help.next': 'Next page (→ or RB)',
  'help.page': 'Page {page} of {count}',
  'help.touch': 'Touch',
  'help.touchWalk': 'Hold and drag the stick at the bottom left to walk',
  'help.touchTurn': 'Drag anywhere else on the screen to turn the view',
  'help.touchZoom': 'Pinch with two fingers to zoom in or out',
  'help.touchAction':
    'Tap the action button at the bottom right to interact, talk, attack',
  'help.touchChoose': 'Tap to choose in the backpack and in dialogues',
  'help.touchButtons':
    'The buttons at the top left open the backpack, the minimap, the ' +
    'quests, the chat and the settings',
  'help.credits': 'Credits',
  'help.source': 'Source code: ',
  'help.docs': 'Developer docs',
  'help.author': 'By {author}',
  'welcome.title': 'Welcome to Clovervale.',
  'welcome.village':
    'Tucked away among the mountains, this little village gathers around ' +
    'a great tree and a fountain, and its people live quiet lives.',
  'welcome.unrest':
    "Lately, though, something hasn't felt quite right around here...",
  'welcome.invite': 'Take a look around, and have a chat with the villagers.',
  'welcome.hint': 'Press any key to continue',
  'welcome.touchHint': 'Tap to continue',
  'welcome.padHint': 'Press any button to continue',
  'ending.text':
    'With the evidence and the intelligence in hand, you set off for the capital of the kingdom.',
  'ending.end': 'The End',
  'notice.full': 'The village is too crowded. Please come back later.',
  'notice.lost': 'Lost connection. Reconnecting…',
  'credits.title': 'Credits',
  'credits.author': 'Author',
  'credits.ai': 'AI assistance',
  'credits.music': 'Music',
  'credits.musicTitle': '“{title}”',
  'credits.musicSource': 'by {author}, from {source}',
  'credits.libraries': 'Libraries',
  'credits.license': 'License',
  'credits.gameLicense':
    'This game project is licensed under the {license}; the music and the libraries are under their own licenses.',
  'itemNotice.gained': 'You got {item}',
  'silverNotice.gainedOne': 'You got 1 silver coin',
  'silverNotice.gained': 'You got {count} silver coins',
  'itemAction.use': 'Use',
  'itemAction.drop': 'Drop',
  'item.clover': 'four-leaf clover',
  'item.clover.specific': 'the four-leaf clover',
  'item.clover.received': 'a four-leaf clover',
  'item.sword': 'short sword',
  'item.sword.specific': 'the short sword',
  'item.sword.received': 'a short sword',
  'item.leather-armor': 'leather armor',
  'item.leather-armor.specific': 'the leather armor',
  'item.leather-armor.received': 'some leather armor',
  'item.healing-potion': 'healing potion',
  'item.healing-potion.specific': 'the healing potion',
  'item.healing-potion.received': 'a healing potion',
  'item.clovervale-message': 'message from Clovervale',
  'item.clovervale-message.specific': 'the message from Clovervale',
  'item.clovervale-message.received': 'the message from Clovervale',
  'item.spy-token': 'token of the Clovervale spy',
  'item.spy-token.specific': 'the token of the Clovervale spy',
  'item.spy-token.received': 'the token of the Clovervale spy',
  'item.martha-ointment': "jar of Martha's ointment",
  'item.martha-ointment.specific': "the jar of Martha's ointment",
  'item.martha-ointment.received': "a jar of Martha's ointment",
  'container.chest': 'chest',
  'container.barrel': 'barrel',

  'villager.nancy.name': 'Nancy',
  // The lines of the villagers are written whole, each in one string, so
  // that the values they take are known.
  'villager.nancy.line.1':
    'Welcome to Clovervale! If you need anything, go see the village chief. She lives in the biggest house, right at the back.',
  'villager.nancy.line.2':
    "A pack of wild dogs has been hanging around the village gate lately, and everyone's too scared to go outside. Nobody knows where they came from. What are we going to do?",
  'villager.emma.name': 'Blacksmith Emma',
  'villager.emma.line.1': 'Just a moment, let me finish this blade first.',
  'villager.emma.line.2': "Don't stand too close, the sparks will catch you.",
  'villager.martha.name': 'Chief Martha',
  'villager.martha.line.1':
    "Welcome to Clovervale. I'm Martha, the village chief. If you need anything, just come see me.",
  'villager.martha.line.2':
    'That well dried up long ago, so I boarded it up to keep the children from falling in.',
  'villager.toby.name': 'Toby',
  'villager.toby.line.1':
    "Mommy says I can't go outside. There are wild dogs out there.",
  'villager.toby.line.2':
    'If you want something, go see the village chief. She lives in the biggest house!',
  'villager.toby.line.3':
    "I'm looking for a four-leaf one! If you find one, you'll have good luck.",
  'villager.toby.found': 'Found one!',
  'villager.toby.gift': "Here, this one's for you! It brings good luck.",
  'villager.basil.name': 'Basil',
  'villager.guard.name': 'Gate Guard',
  'villager.guard.line.1':
    "Sorry, king's orders. Nobody gets through this gate.",
  'villager.edwin.name': 'Prisoner',
  'villager.edwin.knownName': 'Envoy Edwin',
  'villager.edwin.call': 'Help! Is anyone there?',
  'dialogue.edwin.plea': 'Help! Please help me!',
  'dialogue.edwin.askWho': 'Who are you? What are you doing in there?',
  'dialogue.edwin.identity':
    "I'm Edwin, a royal envoy. I came to spy on the enemy, but I got caught, and now I'm locked up in here.",
  'dialogue.edwin.offerKey': "Hang on, I'll find the key and get you out.",
  'dialogue.edwin.errand':
    "No, there's no time. I've got news the king has to hear right away. I've written it on this bit of cloth. Take it to him, quick. It's urgent. Go!",
  'dialogue.edwin.reminder': "Haven't you gone to the king yet? Go on, hurry!",
  'dialogue.edwin.wonder':
    "I thought you'd gone to the king. What are you still doing here?",
  'dialogue.edwin.tellLost': 'I lost the message.',
  'dialogue.edwin.rewrite':
    "Never mind, I'll write another. Take it to the king, quick. It's urgent. Go!",
  'dialogue.martha.ask': 'Who are you? What were you doing down the well?',
  'dialogue.martha.tellEnvoy':
    "Chief! There's a royal envoy locked up down the well. Quick, go save him!",
  'dialogue.martha.tellPrisoner':
    "Chief! There's someone locked up down the well. Quick, go save them!",
  'dialogue.martha.confession':
    "Hmph, so you found out! I'm an enemy spy. That royal envoy tried to sneak off with what he'd learned, so I caught him and locked him up. Now that you know too, you can stay and keep him company!",
  'dialogue.martha.welcome': 'Hello, stranger! What can I do for you?',
  'dialogue.martha.askMedicine':
    'Toby was playing outside and fell down and hurt himself. Do you have any medicine?',
  'dialogue.martha.ointment':
    "Oh my goodness! Children, always running around. Is it bad? Here, take this ointment to Toby, quick!",
  'dialogue.martha.hurry': 'Go on, take it to Toby, quick!',
  'dialogue.martha.wonder':
    "How's Toby doing? Did you put the ointment on him?",
  'dialogue.martha.tellLost': "Sorry, I've lost the ointment.",
  'dialogue.martha.replace':
    "Never mind, I'll fetch you another jar. Here, take it to Toby, quick!",
  'dialogue.toby.hurt':
    "Waaah… I fell down just now and it really hurts. Mommy and Daddy have both gone to the fields. Mommy said if anything's wrong, I can go to the village chief…",
  'dialogue.toby.promise':
    "I'll go ask the village chief. You wait here, and don't wander off.",
  'dialogue.toby.moan': 'Owww, it hurts…',
  'dialogue.toby.dress':
    "Hold still, I'll put some ointment on it. There, all done. Be careful when you're playing from now on, OK?",
  'dialogue.toby.thanks': "Okay. Thank you! This one's for you!",
  'dialogue.basil.offer':
    'Hi, hi! Want a healing potion? Just three silver coins a bottle!',
  'dialogue.basil.buy': "I'll take one.",
  'dialogue.basil.decline': 'No, thanks.',
  'dialogue.basil.sold':
    "Here you go! This one's… a healing potion, I'm pretty sure. Careful not to drop it!",
  'dialogue.basil.short':
    "Oh, you're a bit short on silver. Sorry, but I've got to eat too…",
  'dialogue.basil.full':
    'Looks like your backpack is full. Sort it out a bit and come back!',
  'dialogue.basil.farewell': 'Okay! Come find me whenever you need one!',
  'dialogue.guard.showToken':
    "Wait, look at this token! The village chief's an enemy spy, and " +
    "I've got an urgent message for the king.",
  'dialogue.guard.pass':
    "That's the enemy's mark, all right! The chief's a spy? Then the " +
    "king's got to hear about this. Go on through, and hurry!",
  'dialogue.guard.welcomeBack': "Oh, it's you. Come on in.",
  'dialogue.guard.farewell': "The road's still long. Take care.",

  'phrase.herbScent': "What's this herb? It smells really good.",
  'phrase.headacheHerb': 'Do you have any herbs for a headache?',
  'phrase.swordPrice': 'How much for this sword?',
  'phrase.lighterSword': 'Do you have a lighter one? I can hardly lift this.',
  'phrase.slowDown': "Slow down, little one, or you'll trip.",
  'phrase.stayInside':
    "Don't go running out of the village, now. There are wild dogs out there.",
  'phrase.askInn': 'Is there an inn around here where I could rest?',
  'phrase.askApothecary': 'Excuse me, how do I get to the apothecary?',
  'phrase.askEmma': 'Excuse me, where can I find Emma?',
  'phrase.askBasil': 'Excuse me, where can I find Basil?',
  'phrase.askNancy': 'Excuse me, where can I find Nancy?',
} as const;

/** A message of the page. */
export type MessageId = keyof typeof EN_MESSAGES;

/**
 * A message a language may leave out: the name of a villager as it reads
 * inside a sentence, as in `villager.edwin.name.inSentence`, where that
 * differs from the name the villager goes by.
 */
export type OptionalMessageId = `villager.${VillagerId}.name.inSentence`;

/**
 * The text of the page in a language, by message, with every message, any
 * of the messages a language may leave out, and no other.
 */
export type MessageTable = Readonly<Record<MessageId, string>> &
  Readonly<Partial<Record<OptionalMessageId, string>>>;

/** The messages a language may leave out that English has. */
export const EN_OPTIONAL_MESSAGES: Readonly<
  Partial<Record<OptionalMessageId, string>>
> = {
  'villager.guard.name.inSentence': 'the gate guard',
  'villager.edwin.name.inSentence': 'the prisoner',
};

/**
 * The names of the values a message takes.
 *
 * @template T - The message.
 */
export type PlaceholderOf<T extends string> =
  T extends `${string}{${infer Name}}${infer Rest}`
    ? Name | PlaceholderOf<Rest>
    : never;

/**
 * The values a message takes, by their names, as the rest of the
 * arguments to word it: nothing for a message without a value.
 *
 * @template Id - The message.
 */
export type MessageValues<Id extends MessageId> = [
  PlaceholderOf<(typeof EN_MESSAGES)[Id]>,
] extends [never]
  ? []
  : [values: Readonly<Record<PlaceholderOf<(typeof EN_MESSAGES)[Id]>, string>>];

/** A message that takes no value. */
export type PlainMessageId = {
  [Id in MessageId]: MessageValues<Id> extends [] ? Id : never;
}[MessageId];
