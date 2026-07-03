-- Data Migration: Move [HVAC_SUMMARY] from description to hvacSummary field
-- Date: 2025-11-06
-- Description: Extracts [HVAC_SUMMARY] data from description field and moves it to hvacSummary field
-- This should be run after the schema migration adds the hvacSummary column

-- Update tasks that have [HVAC_SUMMARY] in description
UPDATE workflow_tasks
SET 
  hvacSummary = JSON_EXTRACT(
    SUBSTRING_INDEX(description, '[HVAC_SUMMARY] ', -1),
    '$'
  ),
  description = TRIM(
    REPLACE(
      description,
      CONCAT(
        '\n\n[HVAC_SUMMARY] ',
        SUBSTRING_INDEX(description, '[HVAC_SUMMARY] ', -1)
      ),
      ''
    )
  )
WHERE 
  description LIKE '%[HVAC_SUMMARY]%'
  AND description REGEXP '\\[HVAC_SUMMARY\\] [\\s\\S]*$'
  AND (hvacSummary IS NULL OR JSON_LENGTH(hvacSummary) = 0);

-- Note: The above SQL extracts JSON from description and cleans it
-- If you need a more robust solution, you may want to:
-- 1. Run this in a transaction
-- 2. Add validation to ensure JSON is valid before extracting
-- 3. Handle edge cases where JSON might be malformed

