-- Migration: Add category field to maintenance_templates table
-- This migration adds a nullable category column to maintenance_templates for filtering templates by inventory item category

-- Add the new 'category' column as nullable
ALTER TABLE `maintenance_templates` 
ADD COLUMN `category` VARCHAR(191) NULL;

-- Add an index to the new 'category' column for performance
CREATE INDEX `maintenance_templates_category_idx` ON `maintenance_templates`(`category`);

