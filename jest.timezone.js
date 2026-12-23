/** Testy běží v pražském čase, stejně jako telefony uživatelů (i dny, kdy se mění čas). */
module.exports = () => {
  process.env.TZ = 'Europe/Prague';
};
