-- Add structuredData column to blogs table for JSON-LD SEO structured data
-- Run this SQL query to add the structuredData field to your blogs table

ALTER TABLE `blogs` 
ADD COLUMN `structuredData` JSON NULL COMMENT 'JSON-LD structured data for SEO' 
AFTER `metaKeywords`;

-- Verify the column was added
-- SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE 
-- FROM INFORMATION_SCHEMA.COLUMNS 
-- WHERE TABLE_NAME = 'blogs' AND COLUMN_NAME = 'structuredData';

