-- AlterTable
ALTER TABLE `profiles` ADD COLUMN `telefone` VARCHAR(191) NULL,
    ADD COLUMN `telefone_verificado` BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX `profiles_telefone_idx` ON `profiles`(`telefone`);
