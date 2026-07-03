-- Migration: Update Procurement Items Remaining Quantity Calculation
-- This migration updates remainingQuantity calculation:
-- If availableQuantity >= requiredQuantity: remainingQuantity = 0 (we have enough, procurement complete)
-- If availableQuantity < requiredQuantity: remainingQuantity = availableQuantity - requiredQuantity (negative, shows shortage)
-- Example: available=6, required=1 -> remaining=0 (complete)
-- Example: available=5, required=6 -> remaining=-1 (need 1 more, pending)
-- It also ensures usedQuantity is properly set for existing records

-- Update existing procurement items to recalculate remainingQuantity
-- If we have enough stock, remainingQuantity = 0 (procurement complete)
-- If we don't have enough, remainingQuantity = availableQuantity - requiredQuantity (negative)
UPDATE `procurement_items`
SET 
  `remainingQuantity` = CASE 
    WHEN `availableQuantity` >= `requiredQuantity` THEN 0
    ELSE `availableQuantity` - `requiredQuantity`
  END,
  `updatedAt` = CURRENT_TIMESTAMP(3)
WHERE `remainingQuantity` != (
  CASE 
    WHEN `availableQuantity` >= `requiredQuantity` THEN 0
    ELSE `availableQuantity` - `requiredQuantity`
  END
);

-- Ensure usedQuantity is not null and set based on available and required
-- usedQuantity should be min of availableQuantity and requiredQuantity
UPDATE `procurement_items`
SET 
  `usedQuantity` = LEAST(`availableQuantity`, `requiredQuantity`),
  `remainingQuantity` = CASE 
    WHEN `availableQuantity` >= `requiredQuantity` THEN 0
    ELSE `availableQuantity` - `requiredQuantity`
  END,
  `updatedAt` = CURRENT_TIMESTAMP(3)
WHERE `usedQuantity` IS NULL OR `usedQuantity` > LEAST(`availableQuantity`, `requiredQuantity`);

-- Update item status based on remainingQuantity calculation
-- Items with remainingQuantity = 0 should be marked as completed (we have enough)
UPDATE `procurement_items`
SET 
  `status` = CASE 
    WHEN `availableQuantity` >= `requiredQuantity` THEN 'completed'
    ELSE 'pending'
  END,
  `updatedAt` = CURRENT_TIMESTAMP(3);

