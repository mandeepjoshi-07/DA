-- Create user_work_sessions table
-- This table stores clock in/out times for workers, separate from project-based work sessions
CREATE TABLE IF NOT EXISTS `user_work_sessions` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `clockInTime` DATETIME(3) NOT NULL,
    `clockOutTime` DATETIME(3) NULL,
    `duration` INT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'active',
    `notes` TEXT NULL,
    `location` LONGTEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `user_work_sessions_userId_idx`(`userId`),
    INDEX `user_work_sessions_companyId_idx`(`companyId`),
    INDEX `user_work_sessions_status_idx`(`status`),
    INDEX `user_work_sessions_clockInTime_idx`(`clockInTime`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Add foreign key constraints
ALTER TABLE `user_work_sessions` ADD CONSTRAINT `user_work_sessions_userId_fkey` 
    FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `user_work_sessions` ADD CONSTRAINT `user_work_sessions_companyId_fkey` 
    FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

