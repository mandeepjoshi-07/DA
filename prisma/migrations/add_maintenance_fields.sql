-- Migration: Add stockOutItemId and notificationSentAt to maintenance_records
-- Run this SQL directly against your MySQL database

ALTER TABLE `maintenance_records`
  ADD COLUMN `stockOutItemId` VARCHAR(191) NULL AFTER `maintenanceTemplateId`,
  ADD COLUMN `notificationSentAt` DATETIME(3) NULL AFTER `stockOutItemId`;

ALTER TABLE `maintenance_records`
  ADD INDEX `maintenance_records_stockOutItemId_idx` (`stockOutItemId`),
  ADD INDEX `maintenance_records_notificationSentAt_idx` (`notificationSentAt`);
