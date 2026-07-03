-- HVAC Factor Columns Migration
-- Run this manually on MySQL database: new_admin_ductmaster
-- These columns store company-level default HVAC factors for the calculator

ALTER TABLE `companies`
  ADD COLUMN IF NOT EXISTS `hvacGlassFactor`           DECIMAL(5, 2) NULL,
  ADD COLUMN IF NOT EXISTS `hvacWallFactor`            DECIMAL(5, 2) NULL,
  ADD COLUMN IF NOT EXISTS `hvacRoofFactor`            DECIMAL(5, 2) NULL,
  ADD COLUMN IF NOT EXISTS `hvacPartitionFactor`       DECIMAL(5, 2) NULL,
  ADD COLUMN IF NOT EXISTS `hvacGlassPartitionFactor`  DECIMAL(5, 2) NULL,
  ADD COLUMN IF NOT EXISTS `hvacAdpSelected`           DECIMAL(5, 2) NULL,
  ADD COLUMN IF NOT EXISTS `hvacAdpIndicated`          DECIMAL(5, 2) NULL;

-- NOTE: IF NOT EXISTS requires MySQL 8.0+
-- If on MySQL 5.x, run each line separately only if the column doesn't already exist:
-- ALTER TABLE `companies` ADD COLUMN `hvacGlassFactor`          DECIMAL(5, 2) NULL;
-- ALTER TABLE `companies` ADD COLUMN `hvacWallFactor`           DECIMAL(5, 2) NULL;
-- ALTER TABLE `companies` ADD COLUMN `hvacRoofFactor`           DECIMAL(5, 2) NULL;
-- ALTER TABLE `companies` ADD COLUMN `hvacPartitionFactor`      DECIMAL(5, 2) NULL;
-- ALTER TABLE `companies` ADD COLUMN `hvacGlassPartitionFactor` DECIMAL(5, 2) NULL;
-- ALTER TABLE `companies` ADD COLUMN `hvacAdpSelected`          DECIMAL(5, 2) NULL;
-- ALTER TABLE `companies` ADD COLUMN `hvacAdpIndicated`         DECIMAL(5, 2) NULL;

-- No changes needed on hvac_calculations table.
-- Per-row factor values are stored inside the spaceInput JSON (LongText) column.
