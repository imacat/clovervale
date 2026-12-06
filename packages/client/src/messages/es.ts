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
//   imacat@mail.imacat.idv.tw (imacat), 2026/11/22
// AI assistance: Claude Code (Anthropic)

/**
 * @module client/messages/es The text of the page in Spanish, as it is
 *   understood across Latin America and Spain.
 */

import type { MessageTable } from './en.ts';

/** The text of the page in Spanish, by message. */
export const ES_MESSAGES: MessageTable = {
  title: 'Valtrébol',
  author: 'imacat',
  version: 'Versión {version}',

  'server.connecting': 'conectando',
  'server.connected': 'conectado (protocolo {version})',
  'server.incompatible': 'incompatible (protocolo {version})',
  'server.misbehaving': 'respuesta anómala',
  'server.disconnected': 'desconectado',
  'server.full': 'el pueblo está lleno',

  'models.loading': 'cargando',
  'models.shown': 'Mostrados: {shown}',
  'models.shownWithProblem': 'Mostrados: {shown}; problemas: {problems}',
  'models.shownWithProblems': 'Mostrados: {shown}; problemas: {problems}',
  'model.missing': 'falta el archivo',
  'model.failed': 'error al cargar',
  'model.failedWithDetail': 'error al cargar: {detail}',

  'panel.server': 'Servidor',
  'panel.models': 'Modelos',
  'panel.timeOfDay': 'Hora del día',
  'panel.camera': 'La cámara sigue a',
  'panel.trailingCamera': 'Cámara de seguimiento',
  'panel.turnRate': 'Velocidad de giro (°/s)',
  'panel.deadZone': 'Zona muerta (°)',
  'panel.easeTime': 'Tiempo de suavizado (s)',
  'panel.angleLimit': 'Límite de ángulo (°)',
  'panel.recenterDelay': 'Espera para recentrar (s)',
  'panel.predict': 'Predecir',
  'panel.smooth': 'Suavizar correcciones',
  'panel.foreseePushes': 'Prever empujones',
  'panel.netDelay': 'Retardo de red (ms)',
  'panel.interpolate': 'Interpolar',
  'panel.delay': 'Retardo (ms)',
  'panel.compensate': 'Compensar latencia',
  'panel.obstacles': 'Mostrar obstáculos',
  'panel.previewTime': 'Vista previa de la hora',
  'panel.previewHour': 'Hora',
  'panel.previewEnding': 'Vista previa del final',
  'panel.snapshot': 'Última instantánea',
  'panel.player': 'Jugador',
  'panel.players': 'Jugadores',
  'panel.position': 'Posición',
  'panel.yaw': 'Guiñada',
  'panel.action': 'Acción',
  'panel.health': 'Vida',
  'panel.monster': 'Monstruo',
  'panel.monsterMode': 'Estado del monstruo',
  'panel.monsterAction': 'Acción del monstruo',
  'panel.monsterHealth': 'Vida del monstruo',
  'panel.monsterAt': 'Posición del monstruo',
  'panel.prediction': 'Predicción',
  'panel.predicted': 'Posición predicha',
  'panel.corrections': 'Correcciones',
  'panel.spaceKey': 'Tecla Espacio',
  'panel.displayed': 'En pantalla',
  'panel.drawnAt': 'Dibujado en',
  'panel.behind': 'Retraso',
  'panel.lastSlash': 'Último tajo',
  'panel.result': 'Resultado',
  'panel.judgedBack': 'Retroceso al evaluar',
  'panel.modelProblems': 'Problemas de modelos',

  'camera.own': 'Tu personaje',
  'camera.ownWithId': 'Tu personaje ({id})',

  'readout.player': '{id}, aspecto {appearance}',
  'readout.dead': '{health}, sin vida',
  'readout.corrections': '{count}, la última de {size} m',
  'readout.timeOfDay': '{time}, {phase}',
  'action.Idle': 'Reposo',
  'action.Walk': 'Caminar',
  'action.Slash': 'Tajo',
  'action.Drink': 'Beber',
  'action.Talk': 'Hablar',
  'action.Die': 'Morir',
  'monsterAction.Idle': 'Reposo',
  'monsterAction.Walk': 'Caminar',
  'monsterAction.Attack': 'Atacar',
  'monsterAction.Die': 'Morir',
  'monsterAction.Sit': 'Sentarse',
  'monsterMode.idle': 'reposa',
  'monsterMode.wander': 'deambula',
  'monsterMode.chase': 'persigue',
  'monsterMode.return': 'regresa',
  'monsterMode.dead': 'sin vida',
  'monsterMode.approach': 'se acerca',
  'monsterMode.talk': 'habla',
  'monsterMode.sit': 'se sienta',
  'monster.gone': 'no está',
  'slash.hit': 'acertó',
  'slash.missed': 'falló',
  'dayPhase.dawn': 'amanecer',
  'dayPhase.day': 'día',
  'dayPhase.dusk': 'atardecer',
  'dayPhase.night': 'noche',

  'prompt.drink': 'Presiona Espacio para beber de la fuente',
  'prompt.talk': 'Presiona Espacio para hablar con {name}',
  'prompt.pick': 'Presiona Espacio para recoger {item}',
  'prompt.full': 'Tu mochila está llena: no puedes recoger {item}',
  'prompt.enter': 'Presiona Espacio para bajar por la madriguera',
  'prompt.climb': 'Presiona Espacio para subir por la cuerda',
  'prompt.open': 'Presiona Espacio para abrir el {container}',
  'prompt.fullContainer':
    'Tu mochila está llena: no puedes sacar nada del {container}',
  'prompt.empty': 'El {container} está vacío',
  'touchPrompt.drink': 'Toca el botón de acción para beber de la fuente',
  'touchPrompt.talk': 'Toca el botón de acción para hablar con {name}',
  'touchPrompt.pick': 'Toca el botón de acción para recoger {item}',
  'touchPrompt.enter': 'Toca el botón de acción para bajar por la madriguera',
  'touchPrompt.climb': 'Toca el botón de acción para subir por la cuerda',
  'touchPrompt.open': 'Toca el botón de acción para abrir el {container}',
  'padPrompt.drink': 'Presiona A para beber de la fuente',
  'padPrompt.talk': 'Presiona A para hablar con {name}',
  'padPrompt.pick': 'Presiona A para recoger {item}',
  'padPrompt.enter': 'Presiona A para bajar por la madriguera',
  'padPrompt.climb': 'Presiona A para subir por la cuerda',
  'padPrompt.open': 'Presiona A para abrir el {container}',
  'spaceKey.slash': 'dar un tajo',
  'spaceKey.drink': 'beber de la fuente',
  'spaceKey.talk': 'hablar con {name}',
  'spaceKey.nothing': 'nada',
  'spaceKey.pick': 'recoger {item}',
  'spaceKey.full': 'nada, porque la mochila está llena',
  'spaceKey.enter': 'bajar por la madriguera',
  'spaceKey.climb': 'subir por la cuerda',
  'spaceKey.open': 'abrir el {container}',
  'spaceKey.empty': 'nada, porque el {container} está vacío',

  'inventory.title': 'Mochila',
  'inventory.icon': 'Mochila (I)',
  'inventory.padIcon': 'Mochila (Y)',
  'inventory.silverOne': '1 moneda de plata',
  'inventory.silver': '{count} monedas de plata',
  'inventory.hint': 'Flechas para elegir, Enter para usar, Esc o I para cerrar',
  'dialogue.hint': 'Flechas para elegir, Enter para responder',
  'dialogue.hintEnd': 'Enter para cerrar',
  'inventory.touchHint':
    'Toca un objeto para elegir; para cerrar, toca la mochila arriba a la ' +
    'izquierda',
  'dialogue.touchHint': 'Toca una respuesta para contestar',
  'dialogue.touchHintEnd': 'Toca aquí para cerrar',
  'inventory.padHint':
    'Stick izquierdo para elegir, A para usar, B o Y para cerrar',
  'dialogue.padHint': 'Stick izquierdo para elegir, A para responder',
  'dialogue.padHintEnd': 'A para cerrar',
  'touch.action': 'Acción',
  'touch.stick': 'Caminar',
  'chat.icon': 'Chat (Enter)',
  'chat.input': 'Di algo a quien esté cerca',
  'chat.send': 'Decir',
  'chat.cancel': 'Cancelar',
  'radar.icon': 'Minimapa (M)',
  'radar.padIcon': 'Minimapa (BACK)',
  'radar.title': 'Minimapa',
  'radar.north': 'N',
  'journal.icon': 'Misiones (J)',
  'journal.padIcon': 'Misiones (X)',
  'journal.iconNew': 'Misiones (J): novedades',
  'journal.padIconNew': 'Misiones (X): novedades',
  'journal.new': 'Nueva',
  'journal.title': 'Misiones',
  'journal.done': 'Completada',
  'journal.back': 'Volver a las misiones',
  'journal.you': 'Tú',
  'journal.empty': 'Todavía no tienes ninguna misión.',
  'journal.hint': 'Flechas para elegir, Enter para leer, Esc o J para cerrar',
  'journal.questHint':
    'Flechas para desplazarte, Esc para volver, J para cerrar',
  'journal.padHint':
    'Stick izquierdo para elegir, A para leer, B o X para cerrar',
  'journal.padQuestHint':
    'Stick izquierdo para desplazarte, B para volver, X para cerrar',
  'journal.touchHint': 'Toca una misión para leerla; toca el libro para cerrar',
  'journal.touchQuestHint':
    'Desliza para desplazarte; toca la flecha para volver',
  'quest.tobyHurt': 'Tobi se cayó',
  'quest.clovervale': 'Bajo el valle',
  'restart.question': '¿Quieres dejar tu viaje aquí y empezar de cero?',
  'settings.icon': 'Ajustes (Esc)',
  'settings.padIcon': 'Ajustes (START)',
  'settings.title': 'Ajustes',
  'settings.language': 'Idioma',
  'settings.music': 'Música',
  'settings.volume': 'Volumen',
  'settings.on': 'Activada',
  'settings.off': 'Desactivada',
  'settings.percent': '{percent} %',
  'settings.quieter': 'Bajar el volumen',
  'settings.louder': 'Subir el volumen',
  'settings.restart': 'Empezar de nuevo',
  'settings.look': 'Aspecto',
  'look.count': 'Aspecto {number} / {count}',
  'look.previous': 'Aspecto anterior',
  'look.next': 'Aspecto siguiente',
  'look.confirm': 'Confirmar',
  'look.hint':
    'Flechas izquierda y derecha para elegir, Enter para confirmar, ' +
    'Esc para cancelar',
  'look.padHint':
    'Stick izquierdo para elegir, A para confirmar, B para cancelar',
  'settings.hint':
    'Flechas para elegir y ajustar, Enter para seleccionar, Esc para cerrar',
  'settings.padHint':
    'Stick izquierdo para elegir y ajustar, A para seleccionar, ' +
    'B o START para cerrar',
  'help.title': 'Controles',
  'help.close': 'Cerrar',
  'help.ok': 'Aceptar',
  'help.walk': 'Caminar',
  'help.turn': 'Girar la vista',
  'help.mouse': 'Arrastra para girar la vista; rueda para acercar o alejar',
  'help.interact': 'Interactuar, hablar, atacar',
  'help.chat': 'Decir algo a los jugadores cercanos',
  'help.bag': 'Abrir la mochila',
  'help.choose': 'Elegir y confirmar en los menús y diálogos',
  'help.escape': 'Volver atrás, o cerrar lo que esté abierto',
  'help.settings': 'Abrir los ajustes, o cerrar lo que esté abierto',
  'help.keyboard': 'Teclado y ratón',
  'help.gamepad': 'Gamepad',
  'help.padInteract': 'Interactuar, hablar, atacar o cerrar esta ayuda',
  'help.padBag': 'Abrir o cerrar la mochila',
  'help.radar': 'Mostrar u ocultar el minimapa',
  'help.journal': 'Abrir la lista de misiones',
  'help.padJournal': 'Abrir o cerrar la lista de misiones',
  'help.zoom': 'Alejar / acercar, o pasar las páginas de esta ayuda',
  'help.previous': 'Página anterior (← o LB)',
  'help.next': 'Página siguiente (→ o RB)',
  'help.page': 'Página {page} de {count}',
  'help.touch': 'Pantalla táctil',
  'help.touchWalk':
    'Mantén presionada la palanca, abajo a la izquierda, y arrástrala para caminar',
  'help.touchTurn':
    'Arrastra en cualquier otra parte de la pantalla para girar la vista',
  'help.touchZoom': 'Pellizca con dos dedos para acercar o alejar',
  'help.touchAction':
    'Toca el botón de acción, abajo a la derecha, para interactuar, hablar o atacar',
  'help.touchChoose': 'Toca para elegir en la mochila y en los diálogos',
  'help.touchButtons':
    'Los botones de la esquina superior izquierda abren la mochila, ' +
    'el minimapa, las misiones, el chat y los ajustes',
  'help.credits': 'Créditos',
  'help.source': 'Código fuente: ',
  'help.docs': 'Documentación para desarrolladores',
  'help.author': 'Hecho por {author}',
  'welcome.title': 'Te damos la bienvenida a Valtrébol.',
  'welcome.village':
    'Escondido entre las montañas, este pequeño pueblo se reúne alrededor ' +
    'de un gran árbol y una fuente, y su gente lleva una vida tranquila.',
  'welcome.unrest': 'Pero últimamente, algo no anda del todo bien por aquí…',
  'welcome.invite': 'Date una vuelta y charla con la gente del pueblo.',
  'welcome.hint': 'Pulsa cualquier tecla para continuar',
  'welcome.touchHint': 'Toca para continuar',
  'welcome.padHint': 'Pulsa cualquier botón para continuar',
  'ending.text':
    'Con las pruebas y la información en tu poder, partes hacia la capital del reino.',
  'ending.end': 'Fin',
  'notice.full': 'Hay demasiada gente en el pueblo. Vuelve más tarde.',
  'notice.lost': 'Se perdió la conexión. Reconectando…',
  'credits.title': 'Créditos',
  'credits.author': 'Autoría',
  'credits.ai': 'Asistencia de IA',
  'credits.music': 'Música',
  'credits.musicTitle': '«{title}»',
  'credits.musicSource': 'de {author}, tomada de {source}',
  'credits.libraries': 'Bibliotecas',
  'credits.license': 'Licencia',
  'credits.gameLicense':
    'Este juego se distribuye bajo la licencia {license}; la música y las bibliotecas, bajo sus propias licencias.',
  'itemNotice.gained': 'Obtienes {item}',
  'silverNotice.gainedOne': 'Obtienes 1 moneda de plata',
  'silverNotice.gained': 'Obtienes {count} monedas de plata',
  'itemAction.use': 'Usar',
  'itemAction.drop': 'Soltar',
  'item.clover': 'trébol de cuatro hojas',
  'item.clover.specific': 'el trébol de cuatro hojas',
  'item.clover.received': 'un trébol de cuatro hojas',
  'item.sword': 'espada corta',
  'item.sword.specific': 'la espada corta',
  'item.sword.received': 'una espada corta',
  'item.leather-armor': 'armadura de cuero',
  'item.leather-armor.specific': 'la armadura de cuero',
  'item.leather-armor.received': 'una armadura de cuero',
  'item.healing-potion': 'poción curativa',
  'item.healing-potion.specific': 'la poción curativa',
  'item.healing-potion.received': 'una poción curativa',
  'item.clovervale-message': 'mensaje de Valtrébol',
  'item.clovervale-message.specific': 'el mensaje de Valtrébol',
  'item.clovervale-message.received': 'el mensaje de Valtrébol',
  'item.spy-token': 'insignia de la espía de Valtrébol',
  'item.spy-token.specific': 'la insignia de la espía de Valtrébol',
  'item.spy-token.received': 'la insignia de la espía de Valtrébol',
  'item.martha-ointment': 'frasco de ungüento de Marta',
  'item.martha-ointment.specific': 'el frasco de ungüento de Marta',
  'item.martha-ointment.received': 'un frasco de ungüento de Marta',
  'container.chest': 'cofre',
  'container.barrel': 'barril',

  'villager.nancy.name': 'Nancy',
  'villager.nancy.line.1':
    '¡Hola! Te damos la bienvenida a Valtrébol. Si necesitas algo, ve a ver a la alcaldesa. Vive en la casa más grande, al fondo del pueblo.',
  'villager.nancy.line.2':
    'Hace poco llegó una jauría de perros salvajes a la entrada del pueblo, y todos tienen miedo de salir. Nadie sabe de dónde vinieron. ¿Qué vamos a hacer?',
  'villager.emma.name': 'Emma la herrera',
  'villager.emma.line.1': 'Espera un momento, que primero termino esta hoja.',
  'villager.emma.line.2': 'No te acerques tanto, que te saltan las chispas.',
  'villager.martha.name': 'Alcaldesa Marta',
  'villager.martha.name.inSentence': 'la alcaldesa Marta',
  'villager.martha.line.1':
    'Te doy la bienvenida a Valtrébol. Soy Marta, la alcaldesa. Si necesitas algo, ven a verme con toda confianza.',
  'villager.martha.line.2':
    'Ese pozo se secó hace mucho, así que lo tapé con tablas para que no se caigan los niños.',
  'villager.toby.name': 'Tobi',
  'villager.toby.line.1':
    'Mamá dice que no salga del pueblo, que hay perros salvajes.',
  'villager.toby.line.2':
    'Si necesitas algo, ve a ver a la alcaldesa. ¡Vive en la casa más grande!',
  'villager.toby.line.3':
    '¡Estoy buscando un trébol de cuatro hojas! Dicen que si encuentras uno, te da buena suerte.',
  'villager.toby.found': '¡Aquí hay uno!',
  'villager.toby.gift': '¡Toma, este es para ti! Da buena suerte.',
  'villager.basil.name': 'Basilio',
  'villager.guard.name': 'Guardia de la puerta',
  'villager.guard.name.inSentence': 'la guardia de la puerta',
  'villager.guard.line.1':
    'Lo siento, son órdenes del rey: por aquí no pasa nadie.',
  'villager.edwin.name': 'Prisionero',
  'villager.edwin.name.inSentence': 'el prisionero',
  'villager.edwin.knownName': 'Edwin el emisario',
  'villager.edwin.call': '¡Socorro! ¿Hay alguien ahí?',
  'dialogue.edwin.plea': '¡Socorro! ¡Ayúdame, por favor!',
  'dialogue.edwin.askWho': '¿Quién eres? ¿Qué haces ahí dentro?',
  'dialogue.edwin.identity':
    'Soy Edwin, emisario del rey. Vine a espiar al enemigo, pero me descubrieron y ahora me tienen aquí encerrado.',
  'dialogue.edwin.offerKey':
    'Aguanta, voy a buscar la llave y te saco de ahí.',
  'dialogue.edwin.errand':
    'No, no hay tiempo. Tengo noticias que el rey tiene que saber cuanto antes. Las escribí en este trozo de tela. Llévaselo, rápido. Es urgente. ¡Corre!',
  'dialogue.edwin.reminder':
    '¿Todavía no has ido a ver al rey? ¡Vamos, rápido!',
  'dialogue.edwin.wonder':
    '¿No ibas a ver al rey? ¿Qué haces aquí todavía?',
  'dialogue.edwin.tellLost': 'Perdí el mensaje.',
  'dialogue.edwin.rewrite':
    'No importa, te escribo otro. Llévaselo al rey, rápido. Es urgente. ¡Corre!',
  'dialogue.martha.ask': '¿Y tú quién eres? ¿Qué hacías ahí abajo, en el pozo?',
  'dialogue.martha.tellEnvoy':
    '¡Alcaldesa! Hay un emisario del rey encerrado en el fondo del pozo. ¡Vaya a salvarlo, rápido!',
  'dialogue.martha.tellPrisoner':
    '¡Alcaldesa! Hay alguien encerrado en el fondo del pozo. ¡Vaya a salvarlo, rápido!',
  'dialogue.martha.confession':
    '¡Ja! Así que ya lo sabes. Soy espía del enemigo. Ese emisario del rey quería escabullirse con todo lo que había averiguado, así que lo atrapé y lo encerré. Y como ahora tú también lo sabes, ¡te vas a quedar a hacerle compañía!',
  'dialogue.martha.welcome':
    '¡Hola! Tú no eres de por aquí, ¿verdad? ¿En qué te puedo ayudar?',
  'dialogue.martha.askMedicine':
    'Tobi estaba jugando, se cayó y se hizo una herida. ¿Tiene algo para curarlo?',
  'dialogue.martha.ointment':
    '¡Ay, por Dios! Estos niños, siempre corriendo de un lado a otro. ¿Es grave? Toma, llévale este ungüento a Tobi, ¡rápido!',
  'dialogue.martha.hurry': '¡Anda, llévaselo a Tobi, rápido!',
  'dialogue.martha.wonder': '¿Cómo está Tobi? ¿Ya le pusiste el ungüento?',
  'dialogue.martha.tellLost': 'Disculpe, perdí el ungüento.',
  'dialogue.martha.replace':
    'No pasa nada, te traigo otro frasco. Toma, ¡llévaselo a Tobi, rápido!',
  'dialogue.toby.hurt':
    'Buaaa… Me caí y me duele mucho. Mamá y papá están en el campo. Mamá dice que si pasa algo, vaya a ver a la alcaldesa…',
  'dialogue.toby.promise':
    'Voy a preguntarle a la alcaldesa. Tú espera aquí y no te muevas.',
  'dialogue.toby.moan': 'Ay, ay, cómo duele…',
  'dialogue.toby.dress':
    'No te muevas, que te pongo el ungüento. Listo, ya está. Y ten más cuidado cuando juegues, ¿eh?',
  'dialogue.toby.thanks': 'Sí. ¡Gracias! ¡Esto es para ti!',
  'dialogue.basil.offer':
    '¡Hola, hola! ¿Quieres una poción curativa? ¡Solo tres monedas de plata el frasco!',
  'dialogue.basil.buy': 'Me llevo una.',
  'dialogue.basil.decline': 'No, gracias.',
  'dialogue.basil.sold':
    '¡Aquí tienes! Esta es… una poción curativa, casi seguro. ¡Cuidado, que no se te caiga!',
  'dialogue.basil.short':
    'Uy, te faltan monedas de plata. Lo siento, es que yo también tengo que comer…',
  'dialogue.basil.full':
    'Parece que ya no te cabe nada en la mochila. ¡Haz un poco de espacio y vuelve!',
  'dialogue.basil.farewell': '¡Bueno! ¡Aquí estaré cuando necesites una!',
  'dialogue.guard.showToken':
    '¡Espere, mire esta insignia! La alcaldesa es espía del enemigo, y ' +
    'llevo un mensaje urgente para el rey.',
  'dialogue.guard.pass':
    '¡Sí, es la marca del enemigo! ¿La alcaldesa, una espía? Entonces el ' +
    'rey tiene que enterarse ya. Anda, pasa. ¡Date prisa!',
  'dialogue.guard.welcomeBack': '¡Ah, eres tú! Anda, pasa.',
  'dialogue.guard.farewell': 'Todavía te queda mucho camino. Cuídate.',

  'phrase.herbScent': '¿Qué hierba es esta? ¡Qué bien huele!',
  'phrase.headacheHerb': '¿Tiene alguna hierba para el dolor de cabeza?',
  'phrase.swordPrice': '¿Cuánto cuesta esta espada?',
  'phrase.lighterSword':
    '¿Tiene una más ligera? Esta casi no la puedo levantar.',
  'phrase.slowDown': 'Más despacio, pequeño, que te vas a caer.',
  'phrase.stayInside':
    'Y no salgas del pueblo, ¿eh? Que hay perros salvajes.',
  'phrase.askInn': '¿Hay por aquí alguna posada donde descansar?',
  'phrase.askApothecary': 'Disculpe, ¿cómo se llega a la botica?',
  'phrase.askEmma': 'Disculpe, ¿dónde puedo encontrar a Emma?',
  'phrase.askBasil': 'Disculpe, ¿dónde puedo encontrar a Basilio?',
  'phrase.askNancy': 'Disculpe, ¿dónde puedo encontrar a Nancy?',
};
