-- CreateTable: Add blogs table for blog management

CREATE TABLE IF NOT EXISTS `blogs` (
  `id` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `content` LONGTEXT NOT NULL,
  `excerpt` TEXT NULL,
  `featuredImageUrl` VARCHAR(191) NULL,
  `contentImages` JSON NULL,
  `contentVideos` JSON NULL,
  `author` VARCHAR(191) NOT NULL,
  `authorId` VARCHAR(191) NOT NULL,
  `categories` JSON NULL,
  `tags` JSON NULL,
  `metaTitle` VARCHAR(191) NULL,
  `metaDescription` TEXT NULL,
  `metaKeywords` TEXT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'draft',
  `publishedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `blogs_slug_key` (`slug`),
  INDEX `blogs_slug_idx` (`slug`),
  INDEX `blogs_status_idx` (`status`),
  INDEX `blogs_authorId_idx` (`authorId`),
  INDEX `blogs_publishedAt_idx` (`publishedAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

