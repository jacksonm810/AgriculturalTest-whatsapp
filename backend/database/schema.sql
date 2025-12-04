-- Enum-like columns will use MySQL ENUMs inline.

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
CREATE TABLE `profiles` (
  `id`           CHAR(36)     NOT NULL DEFAULT (UUID()),
  `user_id`      VARCHAR(191) NOT NULL,
  `nome`         VARCHAR(191) NOT NULL,
  `email`        VARCHAR(191) NOT NULL,
  `avatar_url`   VARCHAR(191) NULL,
  `created_at`   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  UNIQUE KEY `profiles_user_id_key` (`user_id`),
  UNIQUE KEY `profiles_email_key` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- user_roles
-- ---------------------------------------------------------------------------
CREATE TABLE `user_roles` (
  `id`         CHAR(36)     NOT NULL DEFAULT (UUID()),
  `user_id`    VARCHAR(191) NOT NULL,
  `role`       ENUM('admin','parceiro','tecnico','produtor') NOT NULL,
  `created_at` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  UNIQUE KEY `user_roles_user_id_role_key` (`user_id`, `role`),
  CONSTRAINT `user_roles_profile_user_id_fkey`
    FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- fazendas
-- ---------------------------------------------------------------------------
CREATE TABLE `fazendas` (
  `id`          CHAR(36)     NOT NULL DEFAULT (UUID()),
  `user_id`     VARCHAR(191) NOT NULL,
  `nome`        VARCHAR(191) NOT NULL,
  `logo_url`    VARCHAR(191) NULL,
  `endereco`    VARCHAR(191) NULL,
  `cidade`      VARCHAR(191) NULL,
  `estado`      VARCHAR(191) NULL,
  `telefone`    VARCHAR(191) NULL,
  `email`       VARCHAR(191) NULL,
  `created_at`  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  CONSTRAINT `fazendas_profile_user_id_fkey`
    FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- configuracoes_relatorio
-- ---------------------------------------------------------------------------
CREATE TABLE `configuracoes_relatorio` (
  `id`                         CHAR(36)     NOT NULL DEFAULT (UUID()),
  `user_id`                    VARCHAR(191) NOT NULL,
  `fazenda_id`                 CHAR(36)     NULL,
  `incluir_logo`               TINYINT(1)   NOT NULL DEFAULT 1,
  `incluir_rodape_customizado` TINYINT(1)   NOT NULL DEFAULT 0,
  `texto_rodape`               TEXT         NULL,
  `campos_adicionais`          JSON         NOT NULL DEFAULT JSON_ARRAY(),
  `created_at`                 DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`                 DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  CONSTRAINT `config_relatorio_fazenda_id_fkey`
    FOREIGN KEY (`fazenda_id`) REFERENCES `fazendas`(`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- ensaios
-- ---------------------------------------------------------------------------
CREATE TABLE `ensaios` (
  `id`          CHAR(36)     NOT NULL DEFAULT (UUID()),
  `user_id`     VARCHAR(191) NOT NULL,
  `fazenda_id`  CHAR(36)     NULL,
  `nome`        VARCHAR(191) NOT NULL,
  `cultura`     VARCHAR(191) NOT NULL,
  `safra`       VARCHAR(191) NOT NULL,
  `responsavel` VARCHAR(191) NULL,
  `status`      ENUM('EM_ANDAMENTO','CONCLUIDO','CANCELADO','RASCUNHO') NOT NULL DEFAULT 'EM_ANDAMENTO',
  `created_at`  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  KEY `ensaios_user_id_idx` (`user_id`),
  KEY `ensaios_status_idx` (`status`),

  CONSTRAINT `ensaios_profile_user_id_fkey`
    FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`)
    ON DELETE CASCADE,
  CONSTRAINT `ensaios_fazenda_id_fkey`
    FOREIGN KEY (`fazenda_id`) REFERENCES `fazendas`(`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- tratamentos
-- ---------------------------------------------------------------------------
CREATE TABLE `tratamentos` (
  `id`             CHAR(36)     NOT NULL DEFAULT (UUID()),
  `ensaio_id`      CHAR(36)     NOT NULL,
  `produto`        VARCHAR(191) NOT NULL,
  `lote`           VARCHAR(191) NULL,
  `dose`           DOUBLE       NOT NULL,
  `unidade`        VARCHAR(191) NOT NULL DEFAULT 'L/ha',
  `metodo`         VARCHAR(191) NULL,
  `equipamento`    VARCHAR(191) NULL,
  `data_aplicacao` DATETIME(3)  NOT NULL,
  `observacoes`    TEXT         NULL,
  `created_at`     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  UNIQUE KEY `tratamentos_ensaio_id_key` (`ensaio_id`),
  CONSTRAINT `tratamentos_ensaio_id_fkey`
    FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- produtividade
-- ---------------------------------------------------------------------------
CREATE TABLE `produtividade` (
  `id`               CHAR(36)     NOT NULL DEFAULT (UUID()),
  `ensaio_id`        CHAR(36)     NOT NULL,
  `tratamento_media` DOUBLE       NOT NULL,
  `controle_media`   DOUBLE       NOT NULL,
  `unidade`          VARCHAR(191) NOT NULL DEFAULT 'kg/ha',
  `delta`            DOUBLE       NOT NULL,
  `delta_pct`        DOUBLE       NOT NULL,
  `ic95_low`         DOUBLE       NULL,
  `ic95_high`        DOUBLE       NULL,
  `fonte`           VARCHAR(191) NULL,
  `data_coleta`      DATETIME(3)  NOT NULL,
  `observacoes`      TEXT         NULL,
  `created_at`       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  UNIQUE KEY `produtividade_ensaio_id_key` (`ensaio_id`),
  CONSTRAINT `produtividade_ensaio_id_fkey`
    FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- analise_solo
-- ---------------------------------------------------------------------------
CREATE TABLE `analise_solo` (
  `id`           CHAR(36)    NOT NULL DEFAULT (UUID()),
  `ensaio_id`    CHAR(36)    NOT NULL,
  `ph_baseline`  DOUBLE      NULL,
  `ph_pos`       DOUBLE      NULL,
  `mo_baseline`  DOUBLE      NULL,
  `mo_pos`       DOUBLE      NULL,
  `p_baseline`   DOUBLE      NULL,
  `p_pos`        DOUBLE      NULL,
  `k_baseline`   DOUBLE      NULL,
  `k_pos`        DOUBLE      NULL,
  `ca_baseline`  DOUBLE      NULL,
  `ca_pos`       DOUBLE      NULL,
  `mg_baseline`  DOUBLE      NULL,
  `mg_pos`       DOUBLE      NULL,
  `data_analise` DATETIME(3) NOT NULL,
  `laboratorio`  VARCHAR(191) NULL,
  `observacoes`  TEXT        NULL,
  `created_at`   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  UNIQUE KEY `analise_solo_ensaio_id_key` (`ensaio_id`),
  CONSTRAINT `analise_solo_ensaio_id_fkey`
    FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- localizacoes
-- ---------------------------------------------------------------------------
CREATE TABLE `localizacoes` (
  `id`             CHAR(36)    NOT NULL DEFAULT (UUID()),
  `ensaio_id`      CHAR(36)    NOT NULL,
  `latitude`       DOUBLE      NOT NULL,
  `longitude`      DOUBLE      NOT NULL,
  `area_hectares`  DOUBLE      NOT NULL,
  `altitude`       DOUBLE      NULL,
  `tipo_solo`      VARCHAR(191) NULL,
  `coordenadas`    JSON        NULL,
  `created_at`     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  UNIQUE KEY `localizacoes_ensaio_id_key` (`ensaio_id`),
  CONSTRAINT `localizacoes_ensaio_id_fkey`
    FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- parcelas
-- ---------------------------------------------------------------------------
CREATE TABLE `parcelas` (
  `id`            CHAR(36)    NOT NULL DEFAULT (UUID()),
  `ensaio_id`     CHAR(36)    NOT NULL,
  `tipo`          ENUM('TRATAMENTO','CONTROLE') NOT NULL,
  `area_hectares` DOUBLE      NOT NULL,
  `coordenadas`   JSON        NULL,
  `observacoes`   TEXT        NULL,
  `created_at`    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  CONSTRAINT `parcelas_ensaio_id_fkey`
    FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- ensaio_eventos
-- ---------------------------------------------------------------------------
CREATE TABLE `ensaio_eventos` (
  `id`        CHAR(36)    NOT NULL DEFAULT (UUID()),
  `ensaio_id` CHAR(36)    NOT NULL,
  `tipo`      ENUM(
                 'CRIADO',
                 'ATUALIZADO',
                 'TRATAMENTO_ADICIONADO',
                 'PRODUTIVIDADE_REGISTRADA',
                 'SOLO_ANALISADO',
                 'STATUS_ALTERADO',
                 'OBSERVACAO',
                 'MIDIA_ADICIONADA'
               ) NOT NULL,
  `titulo`    VARCHAR(191) NOT NULL,
  `descricao` TEXT         NULL,
  `dados`     JSON         NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  KEY `ensaio_eventos_ensaio_id_idx` (`ensaio_id`),
  KEY `ensaio_eventos_tipo_idx` (`tipo`),
  CONSTRAINT `ensaio_eventos_ensaio_id_fkey`
    FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- whatsapp_messages
-- ---------------------------------------------------------------------------
CREATE TABLE `whatsapp_messages` (
  `id`             CHAR(36)    NOT NULL DEFAULT (UUID()),
  `user_id`        VARCHAR(191) NULL,
  `ensaio_id`      CHAR(36)     NULL,
  `from_number`    VARCHAR(191) NOT NULL,
  `to_number`      VARCHAR(191) NOT NULL,
  `message_id`     VARCHAR(191) NOT NULL,
  `message_type`   ENUM('TEXT','IMAGE','DOCUMENT','VIDEO','AUDIO','LOCATION','CONTACT','STICKER') NOT NULL,
  `text`           TEXT         NULL,
  `media_url`      VARCHAR(191) NULL,
  `media_type`     VARCHAR(191) NULL,
  `location_lat`   DOUBLE       NULL,
  `location_lng`   DOUBLE       NULL,
  `location_name`  VARCHAR(191) NULL,
  `command`        VARCHAR(191) NULL,
  `command_data`   JSON         NULL,
  `processed`      TINYINT(1)   NOT NULL DEFAULT 0,
  `processed_at`   DATETIME(3)  NULL,
  `error`          TEXT         NULL,
  `raw_data`       JSON         NOT NULL,
  `created_at`     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  UNIQUE KEY `whatsapp_messages_message_id_key` (`message_id`),
  KEY `whatsapp_messages_from_number_idx` (`from_number`),
  KEY `whatsapp_messages_ensaio_id_idx` (`ensaio_id`),
  KEY `whatsapp_messages_processed_idx` (`processed`),
  KEY `whatsapp_messages_created_at_idx` (`created_at`),

  CONSTRAINT `whatsapp_messages_profile_user_id_fkey`
    FOREIGN KEY (`user_id`) REFERENCES `profiles`(`user_id`)
    ON DELETE SET NULL,
  CONSTRAINT `whatsapp_messages_ensaio_id_fkey`
    FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- roi_calculos
-- ---------------------------------------------------------------------------
CREATE TABLE `roi_calculos` (
  `id`              CHAR(36)    NOT NULL DEFAULT (UUID()),
  `ensaio_id`       CHAR(36)    NOT NULL,
  `preco_saca`      DOUBLE      NOT NULL,
  `custo_tratamento` DOUBLE     NOT NULL,
  `retorno_bruto`   DOUBLE      NOT NULL,
  `lucro_liquido`   DOUBLE      NOT NULL,
  `roi_percentual`  DOUBLE      NOT NULL,
  `calculado_em`    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `created_at`      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  UNIQUE KEY `roi_calculos_ensaio_id_key` (`ensaio_id`),
  CONSTRAINT `roi_calculos_ensaio_id_fkey`
    FOREIGN KEY (`ensaio_id`) REFERENCES `ensaios`(`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;