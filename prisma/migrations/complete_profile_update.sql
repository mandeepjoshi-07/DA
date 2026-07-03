-- Migration: Complete Profile Update
-- Description: Adds profilePicture field to users table and user settings columns to user_security_settings table

-- 1. Add profilePicture column to users table
ALTER TABLE `users` ADD COLUMN `profilePicture` VARCHAR(500) NULL COMMENT 'Profile picture URL';

-- 2. Add user settings columns to user_security_settings table
ALTER TABLE `user_security_settings` 
ADD COLUMN `darkMode` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Dark mode preference',
ADD COLUMN `pushNotifications` BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'Push notifications preference',
ADD COLUMN `locationServices` BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'Location services preference';

-- 3. Add index for better query performance (optional)
CREATE INDEX `idx_users_profile_picture` ON `users` (`profilePicture`);

-- 4. Update existing user_security_settings records to have default values
UPDATE `user_security_settings` 
SET `darkMode` = FALSE, `pushNotifications` = TRUE, `locationServices` = TRUE 
WHERE `darkMode` IS NULL OR `pushNotifications` IS NULL OR `locationServices` IS NULL;
