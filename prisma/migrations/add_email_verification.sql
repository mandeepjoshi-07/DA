-- Migration: Add Email Verification Functionality
-- Date: 2025-01-27
-- Description: Adds email verification fields to users table and creates email_verification_tokens table

-- Add email verification fields to users table
ALTER TABLE `users` 
ADD COLUMN `emailVerified` BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN `emailVerifiedAt` DATETIME(3) NULL;

-- Create email_verification_tokens table
CREATE TABLE `email_verification_tokens` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `token` VARCHAR(191) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `used` BOOLEAN NOT NULL DEFAULT FALSE,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `email_verification_tokens_token_key` (`token`),
  INDEX `email_verification_tokens_email_idx` (`email`),
  INDEX `email_verification_tokens_token_idx` (`token`),
  INDEX `email_verification_tokens_expiresAt_idx` (`expiresAt`),
  INDEX `email_verification_tokens_userId_idx` (`userId`),
  CONSTRAINT `email_verification_tokens_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Add index for emailVerified field for better query performance
CREATE INDEX `users_emailVerified_idx` ON `users` (`emailVerified`);

-- Add index for emailVerifiedAt field for better query performance
CREATE INDEX `users_emailVerifiedAt_idx` ON `users` (`emailVerifiedAt`);

-- Optional: Update existing users to have emailVerified = true (if you want to verify existing users)
-- Uncomment the following line if you want to mark all existing users as verified
 UPDATE `users` SET `emailVerified` = TRUE, `emailVerifiedAt` = `createdAt` WHERE `emailVerified` = FALSE;
