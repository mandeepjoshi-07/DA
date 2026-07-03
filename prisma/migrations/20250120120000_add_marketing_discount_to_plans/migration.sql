-- Migration: Add Marketing Discount Fields to Plans Table
-- This migration adds fields to support marketing discount display functionality

-- Add marketing discount columns to plans table
ALTER TABLE `plans` 
  ADD COLUMN `marketingDiscountPercent` INT NULL COMMENT 'Discount percentage to display (e.g., 30 for 30% OFF)',
  ADD COLUMN `showMarketingDiscount` BOOLEAN NOT NULL DEFAULT false COMMENT 'Toggle to enable/disable marketing discount display',
  ADD COLUMN `marketingOriginalPriceMultiplier` DECIMAL(5,4) NULL COMMENT 'Multiplier to calculate original price for display';

-- Add indexes for better query performance
CREATE INDEX `idx_plans_show_marketing_discount` ON `plans` (`showMarketingDiscount`);
CREATE INDEX `idx_plans_marketing_discount_percent` ON `plans` (`marketingDiscountPercent`);
