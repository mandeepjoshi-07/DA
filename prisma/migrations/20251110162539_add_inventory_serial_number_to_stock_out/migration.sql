-- AlterTable
ALTER TABLE `stock_out_items` ADD COLUMN `inventorySerialNumberId` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `stock_out_items_inventorySerialNumberId_idx` ON `stock_out_items`(`inventorySerialNumberId`);

-- AddForeignKey
ALTER TABLE `stock_out_items` ADD CONSTRAINT `stock_out_items_inventorySerialNumberId_fkey` FOREIGN KEY (`inventorySerialNumberId`) REFERENCES `inventory_serial_numbers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

