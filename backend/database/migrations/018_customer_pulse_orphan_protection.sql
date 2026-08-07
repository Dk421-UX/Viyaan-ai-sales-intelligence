-- Migration 018: Customer Pulse — Orphan Protection
-- ============================================================
-- Context:
--   The `customers` table uses SOFT DELETE (deleted_at IS NOT NULL).
--   PostgreSQL ON DELETE CASCADE FKs on customer_pulse_* tables
--   only fire on a physical DELETE, not on a soft-delete UPDATE.
--
-- Fix applied in backend (admin.service.ts):
--   deleteCustomer() now explicitly hard-deletes customer_pulse_sessions
--   before soft-deleting the customer row. Since:
--     customer_pulse_answers  → ON DELETE CASCADE  → customer_pulse_sessions
--     customer_pulse_summary  → ON DELETE CASCADE  → customer_pulse_sessions
--   deleting sessions is sufficient to cascade clean everything.
--
-- This migration adds two additional layers of protection:
--   1. A PostgreSQL function + trigger that auto-cleans pulse records
--      whenever a customer's deleted_at is set (soft-delete event).
--   2. A convenience view `v_active_customer_pulse_sessions` that
--      joins sessions only to non-deleted customers, which all queries
--      can use as a drop-in replacement for the raw table.
-- ============================================================

-- ── 1. Auto-cleanup trigger on customers soft-delete ─────────────────────────
CREATE OR REPLACE FUNCTION fn_purge_pulse_on_customer_soft_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Only act when deleted_at transitions from NULL → a timestamp
  IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
    DELETE FROM customer_pulse_sessions
      WHERE customer_id = NEW.id;
    -- customer_pulse_answers and customer_pulse_summary cascade automatically
    -- because of their ON DELETE CASCADE FKs on customer_pulse_sessions.id
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_purge_pulse_on_customer_soft_delete ON customers;
CREATE TRIGGER trg_purge_pulse_on_customer_soft_delete
  AFTER UPDATE OF deleted_at ON customers
  FOR EACH ROW
  EXECUTE FUNCTION fn_purge_pulse_on_customer_soft_delete();

-- ── 2. Safe view: only sessions for active (non-deleted) customers ────────────
CREATE OR REPLACE VIEW v_active_customer_pulse_sessions AS
  SELECT cps.*
  FROM customer_pulse_sessions cps
  INNER JOIN customers c
    ON c.id = cps.customer_id
   AND c.deleted_at IS NULL;

COMMENT ON VIEW v_active_customer_pulse_sessions IS
  'Customer pulse sessions joined only to active (non-soft-deleted) customers.
   Use this view instead of the raw customer_pulse_sessions table in analytics queries
   to ensure orphaned sessions from deleted customers are never included.';
