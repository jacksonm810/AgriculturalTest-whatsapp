-- CreateTable
CREATE TABLE `profiles` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `nome` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `avatar_url` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `profiles_user_id_key`(`user_id`),
    UNIQUE INDEX `profiles_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_roles` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `role` ENUM('admin', 'parceiro', 'tecnico', 'produtor') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `user_roles_user_id_role_key`(`user_id`, `role`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fazendas` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `nome` VARCHAR(191) NOT NULL,
    `logo_url` VARCHAR(191) NULL,
    `endereco` VARCHAR(191) NULL,
    `cidade` VARCHAR(191) NULL,
    `estado` VARCHAR(191) NULL,
    `telefone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `configuracoes_relatorio` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `fazenda_id` VARCHAR(191) NULL,
    `incluir_logo` BOOLEAN NOT NULL DEFAULT true,
    `incluir_rodape_customizado` BOOLEAN NOT NULL DEFAULT false,
    `texto_rodape` VARCHAR(191) NULL,
    `campos_adicionais` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ensaios` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `fazenda_id` VARCHAR(191) NULL,
    `nome` VARCHAR(191) NOT NULL,
    `cultura` VARCHAR(191) NOT NULL,
    `safra` VARCHAR(191) NOT NULL,
    `responsavel` VARCHAR(191) NULL,
    `status` ENUM('EM_ANDAMENTO', 'CONCLUIDO', 'CANCELADO', 'RASCUNHO') NOT NULL DEFAULT 'EM_ANDAMENTO',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `ensaios_user_id_idx`(`user_id`),
    INDEX `ensaios_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tratamentos` (
    `id` VARCHAR(191) NOT NULL,
    `ensaio_id` VARCHAR(191) NOT NULL,
    `produto` VARCHAR(191) NOT NULL,
    `lote` VARCHAR(191) NULL,
    `dose` DOUBLE NOT NULL,
    `unidade` VARCHAR(191) NOT NULL DEFAULT 'L/ha',
    `metodo` VARCHAR(191) NULL,
    `equipamento` VARCHAR(191) NULL,
    `data_aplicacao` DATETIME(3) NOT NULL,
    `observacoes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `tratamentos_ensaio_id_key`(`ensaio_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `produtividade` (
    `id` VARCHAR(191) NOT NULL,
    `ensaio_id` VARCHAR(191) NOT NULL,
    `tratamento_media` DOUBLE NOT NULL,
    `controle_media` DOUBLE NOT NULL,
    `unidade` VARCHAR(191) NOT NULL DEFAULT 'kg/ha',
    `delta` DOUBLE NOT NULL,
    `delta_pct` DOUBLE NOT NULL,
    `ic95_low` DOUBLE NULL,
    `ic95_high` DOUBLE NULL,
    `fonte` VARCHAR(191) NULL,
    `data_coleta` DATETIME(3) NOT NULL,
    `observacoes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `produtividade_ensaio_id_key`(`ensaio_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `analise_solo` (
    `id` VARCHAR(191) NOT NULL,
    `ensaio_id` VARCHAR(191) NOT NULL,
    `ph_baseline` DOUBLE NULL,
    `ph_pos` DOUBLE NULL,
    `mo_baseline` DOUBLE NULL,
    `mo_pos` DOUBLE NULL,
    `p_baseline` DOUBLE NULL,
    `p_pos` DOUBLE NULL,
    `k_baseline` DOUBLE NULL,
    `k_pos` DOUBLE NULL,
    `ca_baseline` DOUBLE NULL,
    `ca_pos` DOUBLE NULL,
    `mg_baseline` DOUBLE NULL,
    `mg_pos` DOUBLE NULL,
    `data_analise` DATETIME(3) NOT NULL,
    `laboratorio` VARCHAR(191) NULL,
    `observacoes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `analise_solo_ensaio_id_key`(`ensaio_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `localizacoes` (
    `id` VARCHAR(191) NOT NULL,
    `ensaio_id` VARCHAR(191) NOT NULL,
    `latitude` DOUBLE NOT NULL,
    `longitude` DOUBLE NOT NULL,
    `area_hectares` DOUBLE NOT NULL,
    `altitude` DOUBLE NULL,
    `tipo_solo` VARCHAR(191) NULL,
    `coordenadas` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `localizacoes_ensaio_id_key`(`ensaio_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `parcelas` (
    `id` VARCHAR(191) NOT NULL,
    `ensaio_id` VARCHAR(191) NOT NULL,
    `tipo` ENUM('TRATAMENTO', 'CONTROLE') NOT NULL,
    `area_hectares` DOUBLE NOT NULL,
    `coordenadas` JSON NULL,
    `observacoes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ensaio_eventos` (
    `id` VARCHAR(191) NOT NULL,
    `ensaio_id` VARCHAR(191) NOT NULL,
    `tipo` ENUM('CRIADO', 'ATUALIZADO', 'TRATAMENTO_ADICIONADO', 'PRODUTIVIDADE_REGISTRADA', 'SOLO_ANALISADO', 'STATUS_ALTERADO', 'OBSERVACAO', 'MIDIA_ADICIONADA') NOT NULL,
    `titulo` VARCHAR(191) NOT NULL,
    `descricao` TEXT NULL,
    `dados` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ensaio_eventos_ensaio_id_idx`(`ensaio_id`),
    INDEX `ensaio_eventos_tipo_idx`(`tipo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `whatsapp_messages` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NULL,
    `ensaio_id` VARCHAR(191) NULL,
    `from_number` VARCHAR(191) NOT NULL,
    `to_number` VARCHAR(191) NOT NULL,
    `message_id` VARCHAR(191) NOT NULL,
    `message_type` ENUM('TEXT', 'IMAGE', 'DOCUMENT', 'VIDEO', 'AUDIO', 'LOCATION', 'CONTACT', 'STICKER') NOT NULL,
    `text` TEXT NULL,
    `media_url` VARCHAR(191) NULL,
    `media_type` VARCHAR(191) NULL,
    `location_lat` DOUBLE NULL,
    `location_lng` DOUBLE NULL,
    `location_name` VARCHAR(191) NULL,
    `command` VARCHAR(191) NULL,
    `command_data` JSON NULL,
    `processed` BOOLEAN NOT NULL DEFAULT false,
    `processed_at` DATETIME(3) NULL,
    `error` TEXT NULL,
    `raw_data` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `whatsapp_messages_message_id_key`(`message_id`),
    INDEX `whatsapp_messages_from_number_idx`(`from_number`),
    INDEX `whatsapp_messages_ensaio_id_idx`(`ensaio_id`),
    INDEX `whatsapp_messages_processed_idx`(`processed`),
    INDEX `whatsapp_messages_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roi_calculos` (
    `id` VARCHAR(191) NOT NULL,
    `ensaio_id` VARCHAR(191) NOT NULL,
    `preco_saca` DOUBLE NOT NULL,
    `custo_tratamento` DOUBLE NOT NULL,
    `retorno_bruto` DOUBLE NOT NULL,
    `lucro_liquido` DOUBLE NOT NULL,
    `roi_percentual` DOUBLE NOT NULL,
    `calculado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `roi_calculos_ensaio_id_key`(`ensaio_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fazendas` ADD CONSTRAINT `fazendas_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `configuracoes_relatorio` ADD CONSTRAINT `configuracoes_relatorio_fazenda_id_fkey` FOREIGN KEY (`fazenda_id`) REFERENCES `fazendas`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ensaios` ADD CONSTRAINT `ensaios_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ensaios` ADD CONSTRAINT `ensaios_fazenda_id_fkey` FOREIGN KEY (`fazenda_id`) REFERENCES `fazendas`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tratamentos` ADD CONSTRAINT `tratamentos_ensaio_id_fkey` FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `produtividade` ADD CONSTRAINT `produtividade_ensaio_id_fkey` FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `analise_solo` ADD CONSTRAINT `analise_solo_ensaio_id_fkey` FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `localizacoes` ADD CONSTRAINT `localizacoes_ensaio_id_fkey` FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `parcelas` ADD CONSTRAINT `parcelas_ensaio_id_fkey` FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ensaio_eventos` ADD CONSTRAINT `ensaio_eventos_ensaio_id_fkey` FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `whatsapp_messages` ADD CONSTRAINT `whatsapp_messages_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `whatsapp_messages` ADD CONSTRAINT `whatsapp_messages_ensaio_id_fkey` FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
