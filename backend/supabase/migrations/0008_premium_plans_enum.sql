-- =============================================================================
-- 0008_premium_plans_enum.sql
-- =============================================================================
-- Monetisation V1.0 (09/11/2026) : on vend 4 formules via RevenueCat / StoreKit.
-- L'enum subscription_plan ne connaissait que 'premium_monthly' et
-- 'premium_annual'. On ajoute les deux manquantes pour que le webhook
-- RevenueCat puisse enregistrer tous les achats dans public.subscriptions :
--   - premium_weekly   : abonnement auto-renouvelable hebdomadaire (3,49 EUR)
--   - premium_lifetime : achat unique non-consommable "a vie" (119,99 EUR)
--
-- Note Postgres : ADD VALUE est autorise dans une transaction (PG 12+) tant que
-- la nouvelle valeur n'est pas UTILISEE dans la meme transaction -- ce qui est
-- le cas ici (on ne fait qu'etendre l'enum). IF NOT EXISTS rend la migration
-- idempotente.
--
-- La logique de quota (checkQuota dans l'Edge Function imports/) traite deja
-- "tout ce qui n'est pas free" comme premium, donc aucune autre table ni vue
-- n'a besoin de changer. 'premium_lifetime' aura status='active' et
-- expires_at=null (pas de renouvellement).
-- =============================================================================

alter type subscription_plan add value if not exists 'premium_weekly';
alter type subscription_plan add value if not exists 'premium_lifetime';
