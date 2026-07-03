-- Migration: Add profilePicture field to User table
-- Description: Adds a profilePicture field to store profile picture URLs

-- Add profilePicture column to users table
ALTER TABLE `users` ADD COLUMN `profilePicture` VARCHAR(500) NULL COMMENT 'Profile picture URL';

-- Add index for better query performance (optional)
CREATE INDEX `idx_users_profile_picture` ON `users` (`profilePicture`);

-- Update existing users to have NULL profilePicture (optional)
-- UPDATE `users` SET `profilePicture` = NULL WHERE `profilePicture` IS NULL;
