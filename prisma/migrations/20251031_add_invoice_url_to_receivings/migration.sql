-- Add invoiceUrl column to receivings table
ALTER TABLE `receivings`
ADD COLUMN `invoiceUrl` VARCHAR(2048) NULL;


