-- Migration: Add selectedProducts JSON field to workflow_tasks table
-- Date: 2025-11-06
-- Description: Adds selectedProducts field to store selected AC systems/products separately from description field

-- Add selectedProducts column to workflow_tasks table
ALTER TABLE `workflow_tasks` 
ADD COLUMN `selectedProducts` JSON NULL COMMENT 'Stores selected AC systems/products for System Type Recommendation tasks';

-- Note: Data migration will be handled separately to move existing [SELECTED_PRODUCTS] from description field

