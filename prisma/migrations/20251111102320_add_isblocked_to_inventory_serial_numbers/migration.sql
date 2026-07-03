-- AlterTable: Add isBlocked column to inventory_serial_numbers
ALTER TABLE `inventory_serial_numbers` ADD COLUMN `isBlocked` BOOLEAN NOT NULL DEFAULT false;

