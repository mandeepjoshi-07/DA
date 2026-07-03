-- Add separate address fields to companies table
-- Run this manually if you are not using `prisma migrate`

ALTER TABLE `companies`
  ADD COLUMN `city` VARCHAR(191) NULL,
  ADD COLUMN `state` VARCHAR(191) NULL,
  ADD COLUMN `zipCode` VARCHAR(191) NULL;


