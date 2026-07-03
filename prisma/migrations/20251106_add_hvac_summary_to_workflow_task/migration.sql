-- Migration: Add hvacSummary JSON field to workflow_tasks table
-- Date: 2025-11-06
-- Description: Adds hvacSummary field to store HVAC calculation summary separately from description field

-- Add hvacSummary column to workflow_tasks table
ALTER TABLE `workflow_tasks` 
ADD COLUMN `hvacSummary` JSON NULL COMMENT 'Stores HVAC calculation summary for Heat Load Calculation tasks';

-- Note: Data migration will be handled separately to move existing [HVAC_SUMMARY] from description field

