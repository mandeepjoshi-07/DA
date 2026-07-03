-- Add permissions field to users table
ALTER TABLE `users`
ADD COLUMN `permissions` JSON NULL COMMENT 'Array of FeatureModule enum values for user permissions'
AFTER `role`;

