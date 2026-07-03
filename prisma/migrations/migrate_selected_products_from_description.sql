-- Data Migration: Move [SELECTED_PRODUCTS] from description to selectedProducts field
-- Date: 2025-11-06
-- Description: Extracts [SELECTED_PRODUCTS] data from description field and moves it to selectedProducts field
-- This should be run after the schema migration adds the selectedProducts column

-- Update tasks that have [SELECTED_PRODUCTS] in description
UPDATE workflow_tasks
SET 
  selectedProducts = JSON_EXTRACT(
    SUBSTRING_INDEX(description, '[SELECTED_PRODUCTS] ', -1),
    '$'
  ),
  description = TRIM(
    REPLACE(
      description,
      CONCAT(
        '\n\n[SELECTED_PRODUCTS] ',
        SUBSTRING_INDEX(description, '[SELECTED_PRODUCTS] ', -1)
      ),
      ''
    )
  )
WHERE 
  description LIKE '%[SELECTED_PRODUCTS]%'
  AND description REGEXP '\\[SELECTED_PRODUCTS\\] [\\s\\S]*$'
  AND (selectedProducts IS NULL OR JSON_LENGTH(selectedProducts) = 0);

-- Note: The above SQL extracts JSON from description and cleans it
-- If you need a more robust solution, you may want to:
-- 1. Run this in a transaction
-- 2. Add validation to ensure JSON is valid before extracting
-- 3. Handle edge cases where JSON might be malformed

