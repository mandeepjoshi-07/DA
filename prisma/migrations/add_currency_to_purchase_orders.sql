-- Add currency column to purchase_orders table
ALTER TABLE `purchase_orders`
ADD COLUMN `currency` VARCHAR(10) NULL DEFAULT 'INR';
