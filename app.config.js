// Nastavení je v app.json. Při sestavení webu se mění jen adresa: EXPO_PUBLIC_WEB_URL=https://zvedej.com/ → web běží v kořeni,
// https://sladkymartin2005.github.io/zvedej/ → v podadresáři /zvedej. Bez proměnné platí app.json.
// EXPO_PUBLIC_* se kopíruje do aplikace. Při záměně klíčů zastavíme sestavení bez výpisu hodnoty.
function publicKey(key) {
  if (/^sb_publishable_[\w-]+$/.test(key)) return true;
  try {
    const parts = key.split('.');
    return parts.length === 3 && JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role === 'anon';
  } catch {
    return false;
  }
}

module.exports = ({ config }) => {
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (anon && !publicKey(anon)) throw new Error('Zvedej vyžaduje veřejný klíč Supabase.');
  for (const [name, value] of Object.entries(process.env)) {
    if (name.startsWith('EXPO_PUBLIC_') && value && (/^sb_secret_/.test(value) || /SERVICE_ROLE|PRIVATE_KEY|SECRET|PASSWORD/.test(name))) {
      throw new Error('Soukromá hodnota nepatří do veřejné konfigurace aplikace.');
    }
  }
  const url = process.env.EXPO_PUBLIC_WEB_URL;
  if (!url) return config;
  return { ...config, experiments: { ...config.experiments, baseUrl: new URL(url).pathname.replace(/\/$/, '') } };
};
