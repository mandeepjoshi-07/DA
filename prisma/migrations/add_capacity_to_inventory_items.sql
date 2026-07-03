-- Add capacity column to inventory_items table
-- Capacity is stored in TR (Tons of Refrigeration) as a float/decimal value
-- This field is optional and only relevant for AC Systems and Equipment categories

ALTER TABLE `inventory_items`
ADD COLUMN `capacity` DOUBLE NULL;

