-- Migration: Add user settings columns to UserSecuritySettings table
-- Description: Adds darkMode, pushNotifications, and locationServices columns

-- Add new columns to user_security_settings table
ALTER TABLE `user_security_settings` 
ADD COLUMN `darkMode` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Dark mode preference',
ADD COLUMN `pushNotifications` BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'Push notifications preference',
ADD COLUMN `locationServices` BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'Location services preference';

-- Update existing records to have default values (optional, since we set defaults)
-- UPDATE `user_security_settings` 
-- SET `darkMode` = FALSE, `pushNotifications` = TRUE, `locationServices` = TRUE 
-- WHERE `darkMode` IS NULL OR `pushNotifications` IS NULL OR `locationServices` IS NULL;
