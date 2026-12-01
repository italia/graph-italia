-- Dashboard slot width (Slot.settings.w) becomes a number of columns out of
-- 12 (1–12), the unit the editor grid already works in. Until now it was a
-- "span bucket": 1 = a third, 2 = two thirds, 3 = full width. Convert those to
-- 4, 8 and 12 columns; anything else is left as is.

-- Data migration
UPDATE "Slot"
SET "settings" = jsonb_set(
  "settings",
  '{w}',
  CASE "settings"->>'w'
    WHEN '1' THEN '4'::jsonb
    WHEN '2' THEN '8'::jsonb
    WHEN '3' THEN '12'::jsonb
  END
)
WHERE jsonb_typeof("settings") = 'object'
  AND "settings"->>'w' IN ('1', '2', '3');
