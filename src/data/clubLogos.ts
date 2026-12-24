// Loga klubů patří klubům, proto je tu jen logo toho, kdo s ním písemně souhlasil. Ostatní mají iniciály.
// Nové logo: PNG do assets/images/clubs/<id klubu>.png, řádek sem a záznam do docs/vydani/prava-a-licence.md.

export const CLUB_LOGOS: Record<number, number> = {
  // 5: require('../../assets/images/clubs/5.png'),
};

/** loga s tmavým písmem/kresbou na průhledném pozadí – v tmavém režimu dostanou světlý kruh */
export const CLUB_LOGOS_DARK_INK = new Set<number>([5, 6, 13, 15, 26, 31, 40, 42, 44, 54]);
