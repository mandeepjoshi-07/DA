-- Migration: Add before/after service image fields to maintenance_records
-- Run this manually on the database, then run: npm run db:generate

ALTER TABLE `maintenance_records`
  ADD COLUMN `beforeServiceImages` JSON NULL AFTER `tasks`,
  ADD COLUMN `afterServiceImages`  JSON NULL AFTER `beforeServiceImages`;
