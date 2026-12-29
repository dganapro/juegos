// RETRATOS: dibujo vectorial propio de los personajes.
const FACE = {
  kael: {
    skin: '#e0a27a',
    sh: '#b87455',
    hair: '#c4552b',
    hs: '#8a3418',
    eye: '#e8a13a',
    suit: '#0d4a5c',
    trim: '#ff7a2e',
    back: 'M22 62Q14 22 50 14Q88 16 82 64L76 48 28 48Z',
    front: 'M24 52Q22 30 40 22L36 34 50 21 48 35 62 21 62 35 74 28Q82 40 77 54L70 40 58 44 60 36 46 45 45 37 33 47Z',
    extra:
      '<path d="M25 37Q50 27 76 37L75 44Q50 34 26 44Z" fill="#26303c"/><path d="M33 34l13-3 1 8-13 3zM54 31l13 3-1 8-13-3z" fill="#5fe6f5"/>',
  },
  lira: {
    skin: '#f0cdb8',
    sh: '#cc9c8e',
    hair: '#dfe3ee',
    hs: '#9aa2c0',
    eye: '#9b6cf0',
    suit: '#2b2440',
    trim: '#c9a2ff',
    back: 'M20 92Q12 20 50 13Q90 20 80 74L70 80 72 40 28 40 32 94Z',
    front: 'M25 58Q20 26 50 18Q82 24 76 60L70 42Q52 42 40 28Q38 42 30 46Z',
    extra:
      '<path d="M75 46h7v14h-7z" fill="#2b2440"/><path d="M78 58Q74 72 60 71" stroke="#c9a2ff" stroke-width="2" fill="none"/>',
  },
  dante: {
    skin: '#8d5a3e',
    sh: '#66402d',
    hair: '#1e1a1c',
    hs: '#0d0b0d',
    eye: '#7fc4a0',
    suit: '#4a4d55',
    trim: '#ff8a3d',
    back: 'M27 44Q28 18 50 17Q74 18 74 44Z',
    front: 'M28 42Q30 20 50 19Q72 20 73 42L68 33Q50 27 33 33Z',
    extra:
      '<path d="M34 66Q50 82 67 66L64 76Q50 88 37 76Z" fill="#1e1a1c"/><path d="M62 40l5 18" stroke="#d99a78" stroke-width="2"/>',
  },
  mira: {
    skin: '#d9a37e',
    sh: '#ad7657',
    hair: '#1f6f63',
    hs: '#114a45',
    eye: '#3fd6a8',
    suit: '#e9b04a',
    trim: '#26303c',
    back: 'M24 60Q16 18 50 14Q86 18 77 60L70 66 30 66Z',
    front: 'M26 56Q22 26 50 19Q80 26 75 56Q72 40 62 34Q46 44 32 40Z',
    extra:
      '<circle cx="24" cy="24" r="10" fill="#1f6f63"/><circle cx="77" cy="24" r="10" fill="#1f6f63"/><g fill="rgba(95,230,245,.18)" stroke="#26303c" stroke-width="2"><circle cx="40" cy="54" r="8.5"/><circle cx="61" cy="54" r="8.5"/></g><path d="M48.500 54h4" stroke="#26303c" stroke-width="2"/>',
  },
  nayra: {
    skin: '#c98a62',
    sh: '#9c6343',
    hair: '#f0c04a',
    hs: '#a87a1c',
    eye: '#d9433a',
    suit: '#7c1520',
    trim: '#e8b53a',
    back: 'M20 78Q10 30 34 16Q50 6 68 16Q92 32 80 80L72 62 74 40 27 40 29 64Z',
    front: 'M25 54Q20 24 46 17Q78 18 76 50Q70 36 56 30L60 40 44 29 43 40 34 34Z',
    extra: '<path d="M72 30l14-16-4 20z" fill="#e8b53a"/><circle cx="75" cy="60" r="3" fill="#e8b53a"/>',
  },
  ren: {
    skin: '#e8bd98',
    sh: '#bd8c6c',
    hair: '#23283f',
    hs: '#12152a',
    eye: '#5d8df0',
    suit: '#1c2f66',
    trim: '#d9263a',
    back: 'M25 60Q18 20 50 15Q82 18 76 60L82 88 72 66 28 60Z',
    front: 'M26 56Q22 26 48 19Q76 20 75 54L66 34 60 46 54 33 40 50 40 34 31 48Z',
    extra:
      '<path d="M27 34Q50 26 74 34L74 39Q50 31 27 39Z" fill="#d9263a"/><path d="M74 36l14 8-13-2z" fill="#d9263a"/>',
  },
  vorn: {
    skin: '#d3a68a',
    sh: '#a27660',
    hair: '#8f97a3',
    hs: '#5d6572',
    eye: '#6fa8ff',
    suit: '#18233a',
    trim: '#e9b04a',
    back: 'M26 46Q26 17 50 16Q76 17 75 46Z',
    front: 'M27 48Q26 20 52 18Q76 20 74 48L70 36Q60 28 42 32L32 38Z',
    extra:
      '<path d="M38 70Q50 66 62 70L60 73Q50 70 40 73Z" fill="#8f97a3"/><path d="M33 44l12 3M67 44l-12 3" stroke="#5d6572" stroke-width="3"/>',
  },
};
// gestos: cejas y boca. Sin gesto, la cara de siempre
const MOOD = {
  serio: ['M33 45l12-1M56 44l12 1', 'M45 70.500Q50 70 56 70.500'],
  firme: ['M33 43l12 3M56 46l12-3', 'M44 70Q50 68.500 57 70.500'],
  sonrisa: ['M33 44q6-3 12-1M56 43q6-2 12 1', 'M43 68.500Q50 74.500 58 67.500'],
  duda: ['M33 45l12-3M56 41l12 1', 'M46 71Q50 68.500 55 71'],
  grito: ['M33 42l12 4M56 46l12-4', 'M44 67.500Q50 66 57 67.500Q56 75 50 75.500Q45 75 44 67.500Z'],
};
export function portrait(id, mood) {
  const [brow, mouth] = MOOD[mood] || ['M33 45l12-1M56 44l12 1', 'M45 70Q50 72.500 56 69.500'];
  if (id === 'nemesis')
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#180611"/><g fill="none" stroke="#ff4560" stroke-width="1" opacity=".4"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="38"/></g><path d="M50 6 66 34 61 76 50 94 39 76 34 34Z" fill="#37304f" stroke="#0a0710" stroke-width="2"/><path d="M34 34 12 14 28 52ZM66 34 88 14 72 52Z" fill="#8c7a93" stroke="#0a0710" stroke-width="2"/><path d="M39 44 48 50 48 53 40 49ZM61 44 52 50 52 53 60 49ZM48 60h4l-2 20z" fill="#ff4560"/><circle cx="50" cy="28" r="4" fill="#ff8a3d"/></svg>`;
  const f = FACE[id],
    eye = (x) =>
      `<path d="M${x - 6} 53Q${x} 47 ${x + 6} 53L${x + 5} 57Q${x} 60 ${x - 5} 57Z" fill="#fff"/><ellipse cx="${x}" cy="54" rx="3.400" ry="4" fill="${f.eye}"/><circle cx="${x}" cy="54.500" r="1.700" fill="#10131c"/><circle cx="${x + 1.2}" cy="52.300" r="1.100" fill="#fff"/><path d="M${x - 7} 53Q${x} 45.500 ${x + 7} 53" stroke="#10131c" stroke-width="2.200" fill="none"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#0b2a3a"/><path d="M0 0h100L0 70Z" fill="${f.trim}" opacity=".16"/><path d="${f.back}" fill="${f.hs}"/><path d="M8 100Q12 84 38 80H63Q90 84 93 100Z" fill="${f.suit}"/><path d="M40 70h21v13L50 92 40 83Z" fill="${f.sh}"/><path d="M34 80l16 14 17-14 5 4-22 18-21-18Z" fill="${f.trim}"/><path d="M29 40Q29 24 50 24T72 40V58Q70 72 50 81Q31 72 29 58Z" fill="${f.skin}"/><path d="M61 26Q73 32 72 58Q70 72 50 81Q66 66 61 26Z" fill="${f.sh}" opacity=".55"/><g class="ey">${eye(40)}${eye(61)}</g><path d="${brow}" stroke="${f.hs}" stroke-width="2.600"/><path d="M50 60l-1.500 4h3" stroke="${f.sh}" stroke-width="1.600" fill="none"/><path class="mo" d="${mouth}" stroke="#5c2a26" stroke-width="1.800" fill="${mood === 'grito' ? '#5c2a26' : 'none'}"/>${f.extra && id === 'dante' ? f.extra : ''}<path d="${f.front}" fill="${f.hair}" stroke="${f.hs}" stroke-width="1"/>${id !== 'dante' ? f.extra : ''}</svg>`;
}
