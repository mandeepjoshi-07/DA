-- Make scheduledDate nullable in maintenance_records table
-- This allows maintenance records to be created without a scheduled date (pending status)

ALTER TABLE `maintenance_records` 
  MODIFY COLUMN `scheduledDate` DATETIME(3) NULL;

