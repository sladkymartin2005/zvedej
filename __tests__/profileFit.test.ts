import { expect, test } from '@jest/globals';
import { fitProfile, PORTRAIT, profileHeight, videoRow } from '../src/lib/profileFit';

const tile = (width: number) => Math.floor((width - 36) / 3);
/** plný vlastní profil: klub, kategorie, motto, osobáky i historie */
const full = (width: number) => ({ info: 73, rows: 88, tile: tile(width), flush: true });

// šířka a výška okna, místo zabrané stavovým řádkem, záhlavím a spodní lištou
test.each([
  ['iPhone SE 2 a 3, 8', 375, 647, 140],
  ['Android 360 × 640', 360, 616, 140],
  ['iPhone 8 Plus', 414, 716, 140],
  ['iPhone 12 mini a 13 mini', 375, 812, 212],
  ['iPhone 14', 390, 844, 209],
  ['iPhone 16 Pro', 402, 874, 224],
  ['iPhone 16 Pro Max', 440, 956, 224],
  ['Android 360 × 740', 360, 740, 164],
  ['Android 412 × 915', 412, 915, 164],
])('první řada videí se vejde celá: %s', (_, width, height, taken) => {
  const room = height - taken;
  const input = full(width);
  expect(profileHeight(fitProfile({ ...input, room }), input)).toBeLessThanOrEqual(room);
});

test('na vysokém displeji jsou mezery větší, písmo už neroste', () => {
  const input = full(412);
  const mid = fitProfile({ ...input, room: 640 });
  const tall = fitProfile({ ...input, room: 760 });
  expect(tall.far).toBeGreaterThan(mid.far);
  expect(tall.name).toBe(44);
});

test('naležato se profil nezmenšuje, videa by se stejně nevešla', () => {
  const sizes = fitProfile({ ...full(844), room: 250 });
  expect(sizes.name).toBe(44);
  expect(sizes.ratio).toBe(1.5);
});

test.each([
  [343, 134],
  [288, 76],
  [380, 190],
  [317, 121],
  [580, 285],
])('náhledy videí mají poměr telefonu a vyplní řadu (%i × %i)', (width, height) => {
  const row = videoRow(width, height);
  expect(Math.abs(row.width / row.height - PORTRAIT)).toBeLessThan(0.02);
  expect(row.height).toBeLessThanOrEqual(height);
  const n = Math.round((width + row.gap) / (row.width + row.gap));
  const used = n * row.width + (n - 1) * row.gap;
  expect(used).toBeLessThanOrEqual(width);
  expect(width - used).toBeLessThan(n);
});
