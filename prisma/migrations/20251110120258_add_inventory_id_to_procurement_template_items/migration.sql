-- AlterTable
ALTER TABLE `procurement_template_items` ADD COLUMN `inventoryId` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `procurement_template_items_inventoryId_idx` ON `procurement_template_items`(`inventoryId`);

-- AddForeignKey
ALTER TABLE `procurement_template_items` ADD CONSTRAINT `procurement_template_items_inventoryId_fkey` FOREIGN KEY (`inventoryId`) REFERENCES `inventory_items`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE `procurement_template_items` ADD COLUMN `inventoryId` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `procurement_template_items_inventoryId_idx` ON `procurement_template_items`(`inventoryId`);

-- AddForeignKey
ALTER TABLE `procurement_template_items` ADD CONSTRAINT `procurement_template_items_inventoryId_fkey` FOREIGN KEY (`inventoryId`) REFERENCES `inventory_items`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

