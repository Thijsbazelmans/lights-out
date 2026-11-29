// The real names of the corners, for the circuit plates (build 44), keyed by
// the corner markers in js/data/plates.js ("1–2" is the game's first two
// corners as one marker). Only where the game's corner matches the real one
// in direction, place on the lap and speed. Re-check these if
// tools/plates.mjs is run after a circuit changes shape (the markers may move).
export const CORNER_NAMES = {
  monaco: {
    1: 'Sainte Dévote',
    2: 'Beau Rivage',
    '3–4': 'Massenet · Casino',
    '5–7': 'Mirabeau · Hairpin',
    '8–10': 'Nouvelle Chicane · Tabac',
    '11–12': 'Piscine',
    '13–17': 'Rascasse · Noghès',
  },
  monza: {
    '1–2': 'Variante del Rettifilo',
    3: 'Curva Biassono',
    '4–5': 'Variante della Roggia',
    6: 'Lesmo 1',
    7: 'Lesmo 2',
    '8–10': 'Variante Ascari',
    11: 'Parabolica',
  },
  spa: {
    1: 'La Source',
    '2–4': 'Eau Rouge · Raidillon',
    '5–6': 'Les Combes',
    7: 'Malmedy',
    8: 'Bruxelles',
    '10–11': 'Pouhon',
    '12–13': 'Fagnes',
    17: 'Blanchimont',
    '18–19': 'Bus Stop',
  },
  suzuka: {
    1: 'First Curve',
    '2–3': 'S Curves',
    '4–6': 'S Curves',
    7: 'Dunlop',
    8: 'Degner 1',
    9: 'Degner 2',
    '10–13': 'Hairpin',
    '14–15': '200R',
    16: 'Spoon',
    18: '130R',
    '19–21': 'Casio Triangle',
  },
  interlagos: {
    '1–3': 'S do Senna',
    4: 'Descida do Lago',
    6: 'Ferradura',
    '7–8': 'Laranjinha · Pinheirinho',
    9: 'Bico de Pato',
    10: 'Mergulho',
    11: 'Junção',
    12: 'Subida dos Boxes',
  },
  montreal: {
    '1–2': 'Virage Senna',
    10: "L'Épingle",
    '11–12': 'Wall of Champions',
  },
  zandvoort: {
    1: 'Tarzan',
    '2–4': 'Gerlach · Hugenholtz',
    7: 'Scheivlak',
    15: 'Arie Luyendyk',
  },
  barcelona: {
    '1–2': 'Elf',
    3: 'Renault',
    4: 'Repsol',
    5: 'Seat',
    9: 'Campsa',
    '10–11': 'La Caixa',
  },
  austria: {
    1: 'Niki Lauda',
    2: 'Remus',
    3: 'Schlossgold',
    7: 'Jochen Rindt',
  },
  silverstone: {
    1: 'Abbey',
    '8–9': 'Brooklands · Luffield',
    10: 'Copse',
    11: 'Maggotts',
    '12–14': 'Becketts · Chapel',
    '17–18': 'Club',
  },
  mexico: {
    '7–9': 'The Esses',
    '13–16': 'Foro Sol',
  },
  baku: {
    '8–10': 'Castle section',
  },
  shanghai: {
    '1–2': 'The Snail',
    10: 'Hairpin',
  },
};

// A corner's name: the real one, else what it is (the first corner, a
// hairpin, a chicane, the last corner), else nothing.
export function cornerName(trackId, c, i, all) {
  const named = CORNER_NAMES[trackId] && CORNER_NAMES[trackId][c.n];
  if (named) return named;
  if (i === 0) return 'Turn 1';
  if (c.kind === 'brake' && c.deg >= 140 && c.kmh <= 130) return 'Hairpin';
  if (c.kind === 'brake' && c.turn && c.turn.length >= 2 && /LR|RL/.test(c.turn)) return 'Chicane';
  if (i === all.length - 1) return 'Final corner';
  return '';
}
