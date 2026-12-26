BEGIN;

CREATE OR REPLACE FUNCTION pk665_runtime.require_product_approval()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.kind <> 'product' OR NEW.public_version IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.public_version IS NOT DISTINCT FROM NEW.public_version THEN
    RETURN NEW;
  END IF;
  IF NEW.public_version <> NEW.current OR NOT EXISTS (
    SELECT 1 FROM pk665_runtime.versions v
    JOIN pk665_runtime.audit a ON a.item = v.id AND a.detail = v.version::text
    WHERE v.id = NEW.id AND v.version = NEW.public_version
      AND v.status = 'approved' AND v.approved_by = a.actor
      AND a.kind = 'product' AND a.action = 'approve' AND a.source = 'web'
  ) THEN
    RAISE EXCEPTION 'Cần chủ cửa hàng duyệt đúng phiên bản sản phẩm trên quản trị.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER require_product_approval
BEFORE INSERT OR UPDATE OF public_version ON pk665_runtime.items
FOR EACH ROW EXECUTE FUNCTION pk665_runtime.require_product_approval();

CREATE OR REPLACE FUNCTION pk665_runtime.protect_reviewed_product()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM pk665_runtime.items WHERE id = OLD.id AND kind = 'product')
    AND (OLD.status IN ('approved', 'published') OR NEW.status IN ('approved', 'published'))
    AND (NEW.data IS DISTINCT FROM OLD.data OR NEW.id <> OLD.id OR NEW.version <> OLD.version) THEN
    RAISE EXCEPTION 'Tạo phiên bản mới để thay đổi sản phẩm đã duyệt.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER protect_reviewed_product
BEFORE UPDATE OF data, id, version ON pk665_runtime.versions
FOR EACH ROW EXECUTE FUNCTION pk665_runtime.protect_reviewed_product();

COMMIT;
