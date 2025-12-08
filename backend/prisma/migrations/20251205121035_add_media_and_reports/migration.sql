-- CreateTable
CREATE TABLE `media` (
    `id` VARCHAR(191) NOT NULL,
    `ensaio_id` VARCHAR(191) NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `tipo` ENUM('IMAGEM', 'DOCUMENTO', 'VIDEO', 'AUDIO') NOT NULL,
    `nome` VARCHAR(191) NOT NULL,
    `s3_key` VARCHAR(191) NOT NULL,
    `s3_url` VARCHAR(191) NOT NULL,
    `content_type` VARCHAR(191) NOT NULL,
    `tamanho` INTEGER NOT NULL,
    `descricao` TEXT NULL,
    `whatsapp_msg_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `media_ensaio_id_idx`(`ensaio_id`),
    INDEX `media_user_id_idx`(`user_id`),
    INDEX `media_tipo_idx`(`tipo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `relatorios` (
    `id` VARCHAR(191) NOT NULL,
    `ensaio_id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `nome` VARCHAR(191) NOT NULL,
    `s3_key` VARCHAR(191) NOT NULL,
    `s3_url` VARCHAR(191) NOT NULL,
    `tamanho` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `relatorios_ensaio_id_idx`(`ensaio_id`),
    INDEX `relatorios_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `media` ADD CONSTRAINT `media_ensaio_id_fkey` FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media` ADD CONSTRAINT `media_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `relatorios` ADD CONSTRAINT `relatorios_ensaio_id_fkey` FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
