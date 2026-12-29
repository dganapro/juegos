// GUION: escenas cortas entre pilotos, por misión y momento. Solo texto: la puesta en escena está en scenes.js.
// Momentos: 'inicio' al despegar, 1 y 3 al superar esa oleada (contadas desde 0), 'final' tras el jefe.
// Línea: [quién, gesto de la cara, texto, { alt, vuelo }].
//   {p} es el nombre del protagonista: Kael, o tu piloto si Kael no vuela contigo.
//   alt: lo que dice tu piloto cuando le toca la línea de Kael. vuelo: maniobra de su unidad al hablar.
export const STORY = {
  m01: {
    1: [
      ['dante', 'serio', 'Nada mal, {p}. He visto a veteranos romper la formación antes.'],
      [
        'kael',
        'sonrisa',
        '¿Eso fue un cumplido, Dante?',
        { alt: { nayra: 'Guarda el aplauso. Todavía me queda munición.', ren: 'Una formación es distancia y tiempo. Nada más.' }, vuelo: 'tonel' },
      ],
      ['dante', 'firme', 'Fue una advertencia. Los que vuelan bien se confían.'],
      ['lira', 'sonrisa', 'En su idioma es lo mismo.', { vuelo: 'alas' }],
    ],
    3: [
      ['lira', 'duda', '{p}, esos pulsos iban al compás de tu reactor. Lo medí dos veces.'],
      ['kael', 'duda', '¿Se lo dijiste a Vorn?', { alt: { nayra: '¿Y qué dice Vorn?', ren: '¿Lo sabe Vorn?' } }],
      ['lira', 'serio', 'Sí. Cortó el canal antes de que terminara la frase.'],
      ['dante', 'firme', 'Luego pedimos cuentas. Ahora, que nadie se quede atrás.', { vuelo: 'alas' }],
    ],
  },
  m02: {
    inicio: [
      ['dante', 'serio', 'Doce mil personas y tres transportes. No me gustan las cuentas.'],
      ['lira', 'firme', 'Un viaje a la vez. Nosotros ponemos el tiempo.'],
      [
        'kael',
        'firme',
        'De mi colonia no salió ni un transporte. De aquí salen los tres.',
        { alt: { nayra: 'Tres transportes, tres motivos para no fallar.', ren: 'Entonces no contemos. Cortemos.' } },
      ],
      ['dante', 'sonrisa', 'Eso sí es una orden. Ala con ala.', { vuelo: 'alas' }],
    ],
    1: [
      ['lira', 'sonrisa', 'Dante, llevas un trozo de antena clavado en el ala.'],
      ['dante', 'firme', 'Es un recuerdo. Su dueño ya no la necesita.', { vuelo: 'tonel' }],
      ['mira', 'grito', '¡Los estoy oyendo! Esa reparación la paga Dante.'],
      [
        'kael',
        'sonrisa',
        'Tranquila, Mira. Le cobro yo con intereses.',
        { alt: { nayra: 'Yo prefiero no dejar pedazos que recoger.', ren: 'Te desvía el viraje medio grado. Quítala.' } },
      ],
    ],
    3: [
      [
        'kael',
        'duda',
        'Vorn dijo «semilla». La misma palabra que la voz de Kessandra.',
        { alt: { nayra: 'Vorn dijo «semilla». Esa palabra no es suya.', ren: '«Semilla». Vorn no elige palabras al azar.' } },
      ],
      ['lira', 'serio', 'Yo también lo anoté. Está en mis registros, no en los suyos.'],
      ['dante', 'duda', '¿Desde cuándo grabas al comandante?'],
      ['lira', 'firme', 'Desde que deja las frases a medias.'],
    ],
    final: [
      ['dante', 'serio', '{p}. Si un día me quedo atrás, quiero que seas tú quien me cubra.'],
      ['kael', 'sonrisa', 'No te vas a quedar atrás.', { alt: { nayra: 'Quedarse atrás no está en el plan.', ren: 'Entonces no te quedes.' } }],
      ['lira', 'sonrisa', 'Qué tiernos. Rompan formación, a la de tres.', { vuelo: 'abanico' }],
    ],
  },
  m03: {
    inicio: [
      ['dante', 'sonrisa', 'Miren eso. Toda la gente que conozco cabe detrás de mi pulgar.'],
      [
        'kael',
        'duda',
        'Desde mi colonia la Tierra era solo un punto.',
        { alt: { nayra: 'Bonita vista. Disfrútala rápido.', ren: 'De lejos todo parece en calma.' } },
      ],
      ['lira', 'serio', 'Voy a entrar en el archivo. Si Vorn pregunta, cubro el flanco.'],
      ['dante', 'firme', 'Entonces yo no he oído nada. Vamos.', { vuelo: 'alas' }],
    ],
    1: [
      ['dante', 'grito', '¿Vieron ese salto? ¡Cuarenta toneladas y floto como una pluma!', { vuelo: 'tonel' }],
      ['mira', 'sonrisa', 'Son cincuenta y dos, Dante. Comiste antes de salir.'],
      [
        'kael',
        'sonrisa',
        'Las plumas no dejan cráteres al aterrizar.',
        { alt: { nayra: 'Flotas como un blanco fácil. Baja de ahí.', ren: 'Caes tarde. Calcula el corte antes de saltar.' } },
      ],
    ],
    3: [
      ['lira', 'duda', '{p}, encontré el expediente cero. Hay un nombre tachado y una hora de muerte.'],
      [
        'kael',
        'serio',
        '¿La muerte de quién?',
        { alt: { nayra: '¿De quién? Habla claro.', ren: 'Un nombre tachado pesa más que uno escrito.' } },
      ],
      ['lira', 'serio', 'De un piloto del Proyecto VARIABLE. Anterior a todos nosotros.'],
      ['dante', 'firme', 'Termina de copiarlo. Nosotros te damos el tiempo.', { vuelo: 'alas' }],
    ],
    final: [
      ['lira', 'serio', 'Lo tengo completo. Se lo voy a preguntar delante de todos.'],
      ['dante', 'duda', 'Es nuestro comandante, Lira.'],
      [
        'kael',
        'firme',
        'Por eso mismo tiene que responder.',
        { alt: { nayra: 'Pues que responda como comandante.', ren: 'La verdad no pide permiso.' } },
      ],
      ['lira', 'firme', 'Volvamos juntos. Esta vez nadie corta el canal.', { vuelo: 'abanico' }],
    ],
  },
};
// reparto: quién dice cada línea según los pilotos que están en el aire
export function script(mission, moment, pilot, wing) {
  const lines = STORY[mission]?.[moment];
  if (!lines) return null;
  const kael = pilot === 'kael' || wing.includes('kael'),
    hero = kael ? 'kael' : pilot;
  return lines.map(([who, mood, text, o = {}]) => ({
    who: who === 'kael' ? hero : who,
    mood,
    text: (who === 'kael' && o.alt?.[hero]) || text,
    fly: o.vuelo,
    hero,
  }));
}
