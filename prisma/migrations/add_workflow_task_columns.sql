-- Migration: Add notes and workCompleted columns to WorkflowTask model
-- Date: 2024-12-26
-- Description: Adds notes and workCompleted fields to workflow_tasks table

-- Add notes column to workflow_tasks table
ALTER TABLE workflow_tasks 
ADD COLUMN notes TEXT NULL COMMENT 'Task notes and additional information';

-- Add workCompleted column to workflow_tasks table  
ALTER TABLE workflow_tasks 
ADD COLUMN workCompleted TEXT NULL COMMENT 'Description of work completed on this task';

-- Add indexes for better performance on the new columns
CREATE INDEX idx_workflow_tasks_notes ON workflow_tasks (notes(255));
CREATE INDEX idx_workflow_tasks_work_completed ON workflow_tasks (workCompleted(255));

-- Verify the changes
DESCRIBE workflow_tasks;
