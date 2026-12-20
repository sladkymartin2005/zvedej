-- Bezplatný tarif Supabase povolí nejvýš 50 MB na soubor; buckety s videi sjednoceny s limitem v aplikaci (VIDEO_MAX_MB).
update storage.buckets set file_size_limit = 52428800 where id in ('challenge-videos', 'training-videos', 'moderated-videos');
