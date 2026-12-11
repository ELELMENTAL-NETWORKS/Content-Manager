-- 0006 · Publicación en TikTok (E3)
-- TikTok exige que, antes de publicar, la app muestre la cuenta, deje elegir la privacidad (sin valor por defecto),
-- las interacciones y la declaración de contenido comercial. Lo elegido se guarda por publicación.
-- El worker consulta la información de la cuenta (creator_info) y la deja en conexiones.datos para la app.
-- Correr en Supabase → SQL Editor. Se puede correr más de una vez.

alter table publicaciones add column if not exists opciones jsonb;  -- TikTok: privacy_level, disable_comment, disable_duet, disable_stitch, brand_content_toggle, brand_organic_toggle
alter table conexiones add column if not exists datos jsonb;        -- TikTok: cuenta, opciones de privacidad, límites (lo escribe el worker)
