// Single source of colour truth. 07:36 on 22 December in Germany is blue hour:
// sunrise is ~08:17, so the town is still lit by lamps and a cold pre-dawn sky.
import { Color } from 'three';

export const C = (hex) => new Color(hex).convertSRGBToLinear();

export const PAL = {
  // sky + air
  skyZenith:   0x111d33,
  skyHorizon:  0x2f4f7e,
  skyGlow:     0xc9955c,   // sunrise band, low on the horizon the track runs to
  fog:         0x1a2740,
  fogFar:      0x2b3a4e,

  // ground
  snowLit:     0xdae4f0,
  snowShade:   0x93a5be,
  snowWarm:    0xd6ab76,   // snow under a sodium lamp
  gravel:      0x3b4152,
  asphalt:     0x242b38,
  ice:         0x4d6b86,
  soil:        0x2e2a2c,

  // town
  plaster:     [0xd6cdbd, 0xc8bda9, 0xe0d8c8, 0xbfae97, 0xd2c3ad, 0xcbb9a2],
  timber:      0x5a4234,
  brick:       0x8e4a3c,
  roofSlate:   0x2b3240,
  roofTile:    0x6e4036,
  roofSnow:    0xdce7f3,
  windowLit:   0xffc882,
  windowDark:  0x121a28,
  churchStone: 0xb6b2a6,

  // station
  stationWall: 0xb8ae9c,
  stationRoof: 0x343c4c,
  platform:    0x8b8376,
  canopyIron:  0x7e4a3e,   // York's canopy maroon, a lighter sibling of the loco crimson
  platformEdge:0xd9d2c2,
  railSteel:   0x7b8698,
  sleeper:     0x2f2823,
  lampWarm:    0xffb25e,
  signalRed:   0xff4a3d,
  signalGreen: 0x5ef08a,

  // locomotive. Hexes measured off three crimson-lake engines in the study set:
  // base 0x561a1a, lit face 0x662725, shade face 0x481718, chassis 0x070504, brass 0x876549.
  // Lifted a little because the scene is tone-mapped at blue hour, not shot in daylight.
  locoBody:    0x9a3028,
  locoLit:     0xb44036,
  locoDark:    0x5c1d1c,
  locoBlack:   0x0e1013,
  brass:       0xd4a352,
  gold:        0xe8c478,
  coachBody:   0x8a2a26,
  coachCream:  0xf0e3c6,
  coachRoof:   0x565d69,
  glassLit:    0xbf8d52,
  steam:       0xdfe7f2,
  smoke:       0x4a5162,
  headlamp:    0xfff0c8,

  // life
  skin:        [0xe8b48f, 0xd49a74, 0xa9704f, 0x7a4e36, 0xf0c9a8, 0xc08458],
  // Brighter and far more varied: at this camera distance the coats are most of the colour
  // in the frame, and a December platform is not a field of navy.
  coats:       [0xc8402f, 0x2f6fb0, 0x2e8b67, 0xd98a2b, 0x8e4f9e, 0xd4555f, 0x3fa7a0, 0xe0b23a,
                0x6c4bd0, 0xb8532a, 0x4f7fd8, 0x1f8f5f, 0xe07a4a, 0x9e2f52, 0x5a6fa8, 0xd0cdbf,
                0x7a4a35, 0x33455e, 0x2c3a4c, 0xa8ad3c],
  hats:        [0xe84f3a, 0x2f6fb0, 0xf2e6c6, 0x2fa06c, 0xc4458c, 0x3a4150, 0xf0c441,
                0x7d4fd0, 0xff8a3c, 0x19b5c4, 0xe8e2d4],
  carBody:     [0xb9c0cc, 0x2f5ea8, 0xb33a34, 0x2f7a52, 0xe4ded0, 0x323a46],
  // Advent, on the 22nd of December
  xmasRed:     0xe0392c,
  xmasGreen:   0x1f7a46,
  xmasGold:    0xf5c451,
  bulbWarm:    0xffcf86,
  bulbRed:     0xff5a48,
  bulbGreen:   0x62e08a,
  bulbBlue:    0x6ab4ff,
  awning:      0xd8422f,
  umbrella:    [0xe0392c, 0x2f6fb0, 0x1f7a46, 0xf0b429, 0x8e4f9e, 0xe8e2d4, 0x19a0a8, 0xd4556a],
  headlight:   0xfff2cf,
  taillight:   0xff3b2f,

  // trees. Dark conifer mass photographs blue-black, not green: measured 0x17354b.
  pineDark:    0x16293d,
  pineMid:     0x1d3a49,
  pineLit:     0x274a52,
  bareBranch:  0x3b322e,
  hedge:       0x1e3545,
};

// Convenience: pick from an array with an rng
export const pick = (arr, r) => arr[(r() * arr.length) | 0];
