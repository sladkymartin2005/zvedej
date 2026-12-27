// Nastavení je v app.json. Při sestavení webu se mění jen adresa: EXPO_PUBLIC_WEB_URL=https://zvedej.com/ → web běží v kořeni,
// https://sladkymartin2005.github.io/zvedej/ → v podadresáři /zvedej. Bez proměnné platí app.json.
module.exports = ({ config }) => {
  const url = process.env.EXPO_PUBLIC_WEB_URL;
  if (!url) return config;
  return { ...config, experiments: { ...config.experiments, baseUrl: new URL(url).pathname.replace(/\/$/, '') } };
};
