-- =============================================================================
-- 0009_recipe_nutrition.sql
-- =============================================================================
-- Estimation nutritionnelle par portion (kcal, protéines, glucides, lipides,
-- sucres, fibres, sel), calculée par le worker à l'import à partir de la
-- table Ciqual 2020 (Anses). Null si non calculée.
-- Lecture via les policies RLS existantes de public.recipes.
-- =============================================================================

alter table public.recipes add column if not exists nutrition jsonb;
