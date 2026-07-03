-- Remove unique constraint on email + companyId for clients table
-- This allows email reuse after soft deletion

ALTER TABLE `clients` DROP INDEX `clients_email_companyId_unique`;

-- Add regular index for email lookups (non-unique)
ALTER TABLE `clients` ADD INDEX `clients_companyId_email_idx` (`companyId`, `email`);

