-- Migration: Add tasks JSON field to maintenance_records table
-- This field stores maintenance tasks with worker assignments

ALTER TABLE `maintenance_records` 
ADD COLUMN `tasks` JSON NULL 
AFTER `cost`;

-- Add comment to document the field
ALTER TABLE `maintenance_records` 
MODIFY COLUMN `tasks` JSON NULL 
COMMENT 'JSON array of maintenance tasks with worker assignments. Each task has: name, assignedTo (worker ID), startDate, endDate, noEndDate (boolean). If noEndDate is true, endDate defaults to 5 years from startDate.';

