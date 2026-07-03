-- SQL for fixing Tenant Deletion (Foreign Key Cascade Updates)
-- These commands update the database to allow automatic deletion of dependent records when a Company/Tenant is deleted.

-- 1. Fix Receiving (Reported Error)
ALTER TABLE `receivings` DROP FOREIGN KEY `receivings_purchaseOrderId_fkey`;
ALTER TABLE `receivings` ADD CONSTRAINT `receivings_purchaseOrderId_fkey` 
    FOREIGN KEY (`purchaseOrderId`) REFERENCES `purchase_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 2. Fix Receiving Items
ALTER TABLE `receiving_items` DROP FOREIGN KEY `receiving_items_inventoryItemId_fkey`;
ALTER TABLE `receiving_items` ADD CONSTRAINT `receiving_items_inventoryItemId_fkey` 
    FOREIGN KEY (`inventoryItemId`) REFERENCES `inventory_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `receiving_items` DROP FOREIGN KEY `receiving_items_receivingId_fkey`;
ALTER TABLE `receiving_items` ADD CONSTRAINT `receiving_items_receivingId_fkey` 
    FOREIGN KEY (`receivingId`) REFERENCES `receivings`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 3. Fix Inventory
ALTER TABLE `inventory` DROP FOREIGN KEY `inventory_supplierId_fkey`;
ALTER TABLE `inventory` ADD CONSTRAINT `inventory_supplierId_fkey` 
    FOREIGN KEY (`supplierId`) REFERENCES `suppliers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `inventory` DROP FOREIGN KEY `inventory_inventoryItemId_fkey`;
ALTER TABLE `inventory` ADD CONSTRAINT `inventory_inventoryItemId_fkey` 
    FOREIGN KEY (`inventoryItemId`) REFERENCES `inventory_items`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `inventory` DROP FOREIGN KEY `inventory_poId_fkey`;
ALTER TABLE `inventory` ADD CONSTRAINT `inventory_poId_fkey` 
    FOREIGN KEY (`poId`) REFERENCES `purchase_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 4. Fix Enquiries
ALTER TABLE `enquiries` DROP FOREIGN KEY `enquiries_convertedToProjectId_fkey`;
ALTER TABLE `enquiries` ADD CONSTRAINT `enquiries_convertedToProjectId_fkey` 
    FOREIGN KEY (`convertedToProjectId`) REFERENCES `projects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- 5. Fix Invoices
ALTER TABLE `invoices` DROP FOREIGN KEY `invoices_projectId_fkey`;
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_projectId_fkey` 
    FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 6. Fix HVAC Calculations
ALTER TABLE `hvac_calculations` DROP FOREIGN KEY `hvac_calculations_ductProjectId_fkey`;
ALTER TABLE `hvac_calculations` ADD CONSTRAINT `hvac_calculations_ductProjectId_fkey` 
    FOREIGN KEY (`ductProjectId`) REFERENCES `duct_projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `hvac_calculations` DROP FOREIGN KEY `hvac_calculations_projectId_fkey`;
ALTER TABLE `hvac_calculations` ADD CONSTRAINT `hvac_calculations_projectId_fkey` 
    FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `hvac_calculations` DROP FOREIGN KEY `hvac_calculations_stageId_fkey`;
ALTER TABLE `hvac_calculations` ADD CONSTRAINT `hvac_calculations_stageId_fkey` 
    FOREIGN KEY (`stageId`) REFERENCES `workflow_stages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 7. Fix Duct Projects
ALTER TABLE `duct_projects` DROP FOREIGN KEY `duct_projects_companyId_fkey`;
ALTER TABLE `duct_projects` ADD CONSTRAINT `duct_projects_companyId_fkey` 
    FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `duct_projects` DROP FOREIGN KEY `duct_projects_projectId_fkey`;
ALTER TABLE `duct_projects` ADD CONSTRAINT `duct_projects_projectId_fkey` 
    FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 8. Fix Duct Calculations
ALTER TABLE `duct_calculations` DROP FOREIGN KEY `duct_calculations_stageId_fkey`;
ALTER TABLE `duct_calculations` ADD CONSTRAINT `duct_calculations_stageId_fkey` 
    FOREIGN KEY (`stageId`) REFERENCES `workflow_stages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 9. Fix Project Inventory Items
ALTER TABLE `project_inventory_items` DROP FOREIGN KEY `project_inventory_items_inventoryItemId_fkey`;
ALTER TABLE `project_inventory_items` ADD CONSTRAINT `project_inventory_items_inventoryItemId_fkey` 
    FOREIGN KEY (`inventoryItemId`) REFERENCES `inventory_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `project_inventory_items` DROP FOREIGN KEY `project_inventory_items_stageId_fkey`;
ALTER TABLE `project_inventory_items` ADD CONSTRAINT `project_inventory_items_stageId_fkey` 
    FOREIGN KEY (`stageId`) REFERENCES `workflow_stages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 10. Fix Coupon Usages
ALTER TABLE `coupon_usages` DROP FOREIGN KEY `coupon_usages_companyId_fkey`;
ALTER TABLE `coupon_usages` ADD CONSTRAINT `coupon_usages_companyId_fkey` 
    FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 11. Fix Feedback
ALTER TABLE `feedback` DROP FOREIGN KEY `feedback_companyId_fkey`;
ALTER TABLE `feedback` ADD CONSTRAINT `feedback_companyId_fkey` 
    FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 12. Fix WorkLogs
ALTER TABLE `work_logs` DROP FOREIGN KEY `work_logs_projectId_fkey`;
ALTER TABLE `work_logs` ADD CONSTRAINT `work_logs_projectId_fkey` 
    FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `work_logs` DROP FOREIGN KEY `work_logs_taskId_fkey`;
ALTER TABLE `work_logs` ADD CONSTRAINT `work_logs_taskId_fkey` 
    FOREIGN KEY (`taskId`) REFERENCES `tasks`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `work_logs` DROP FOREIGN KEY `work_logs_userId_fkey`;
ALTER TABLE `work_logs` ADD CONSTRAINT `work_logs_userId_fkey` 
    FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 13. Fix Bank Transactions
ALTER TABLE `bank_transactions` DROP FOREIGN KEY `bank_transactions_voucherId_fkey`;
ALTER TABLE `bank_transactions` ADD CONSTRAINT `bank_transactions_voucherId_fkey` 
    FOREIGN KEY (`voucherId`) REFERENCES `vouchers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- 14. Fix Stock Out Items (Reported Error: inventoryId)
ALTER TABLE `stock_out_items` DROP FOREIGN KEY `stock_out_items_inventoryId_fkey`;
ALTER TABLE `stock_out_items` ADD CONSTRAINT `stock_out_items_inventoryId_fkey` 
    FOREIGN KEY (`inventoryId`) REFERENCES `inventory`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 15. Fix Account Heads (Reported Error: accountGroupId)
ALTER TABLE `account_heads` DROP FOREIGN KEY `account_heads_accountGroupId_fkey`;
ALTER TABLE `account_heads` ADD CONSTRAINT `account_heads_accountGroupId_fkey` 
    FOREIGN KEY (`accountGroupId`) REFERENCES `account_groups`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 16. Fix Bank Accounts
ALTER TABLE `bank_accounts` DROP FOREIGN KEY `bank_accounts_accountHeadId_fkey`;
ALTER TABLE `bank_accounts` ADD CONSTRAINT `bank_accounts_accountHeadId_fkey` 
    FOREIGN KEY (`accountHeadId`) REFERENCES `account_heads`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 17. Fix Voucher Entries
ALTER TABLE `voucher_entries` DROP FOREIGN KEY `voucher_entries_accountHeadId_fkey`;
ALTER TABLE `voucher_entries` ADD CONSTRAINT `voucher_entries_accountHeadId_fkey` 
    FOREIGN KEY (`accountHeadId`) REFERENCES `account_heads`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 18. Fix Account Group Self-Relation (parentId)
ALTER TABLE `account_groups` DROP FOREIGN KEY `account_groups_parentId_fkey`;
ALTER TABLE `account_groups` ADD CONSTRAINT `account_groups_parentId_fkey` 
    FOREIGN KEY (`parentId`) REFERENCES `account_groups`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
