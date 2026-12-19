-- The admin panel uses a local password (no Supabase session), so its requests
-- arrive as "anon". Allow writing ONLY the "Devenir Parfumeur" price list;
-- every other settings key stays protected by "Settings admin write".
DROP POLICY IF EXISTS "Parfumeur prices insert" ON public.settings;
CREATE POLICY "Parfumeur prices insert" ON public.settings
  FOR INSERT TO anon, authenticated
  WITH CHECK (key = 'parfumeur_prices' AND jsonb_typeof(value) = 'object');

DROP POLICY IF EXISTS "Parfumeur prices update" ON public.settings;
CREATE POLICY "Parfumeur prices update" ON public.settings
  FOR UPDATE TO anon, authenticated
  USING (key = 'parfumeur_prices')
  WITH CHECK (key = 'parfumeur_prices' AND jsonb_typeof(value) = 'object');
