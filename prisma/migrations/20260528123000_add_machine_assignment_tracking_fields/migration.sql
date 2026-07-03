ALTER TABLE `machine_assignments`
  ADD COLUMN `actualDuration` INTEGER NULL,
  ADD COLUMN `checkInTime` DATETIME(3) NULL,
  ADD COLUMN `checkInLocation` JSON NULL,
  ADD COLUMN `breakMinutes` INTEGER NULL DEFAULT 0,
  ADD COLUMN `breakStartedAt` DATETIME(3) NULL;
