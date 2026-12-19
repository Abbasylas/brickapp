-- CreateTable
CREATE TABLE `stores` (
    `id` CHAR(36) NOT NULL,
    `slug` VARCHAR(40) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `timezone` VARCHAR(40) NOT NULL DEFAULT 'Asia/Beirut',
    `reservationsEnabled` BOOLEAN NOT NULL DEFAULT false,
    `huntEnabled` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `stores_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `themes` (
    `id` CHAR(36) NOT NULL,
    `slug` VARCHAR(40) NOT NULL,
    `name` VARCHAR(60) NOT NULL,

    UNIQUE INDEX `themes_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sets` (
    `id` CHAR(36) NOT NULL,
    `setNumber` VARCHAR(12) NOT NULL,
    `themeId` CHAR(36) NOT NULL,
    `pieces` INTEGER NULL,
    `minAge` INTEGER NULL,
    `releasedAt` DATE NULL,
    `imageKey` VARCHAR(80) NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `sets_setNumber_key`(`setNumber`),
    INDEX `sets_themeId_idx`(`themeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `set_text` (
    `setId` CHAR(36) NOT NULL,
    `locale` VARCHAR(5) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `description` TEXT NULL,
    `highlightValue` VARCHAR(40) NULL,
    `highlightLabel` VARCHAR(40) NULL,

    FULLTEXT INDEX `set_text_name_idx`(`name`),
    PRIMARY KEY (`setId`, `locale`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `barcodes` (
    `gtin14` CHAR(14) NOT NULL,
    `setId` CHAR(36) NOT NULL,
    `source` VARCHAR(20) NOT NULL DEFAULT 'import',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `barcodes_setId_idx`(`setId`),
    PRIMARY KEY (`gtin14`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `branch_offers` (
    `storeId` CHAR(36) NOT NULL,
    `setId` CHAR(36) NOT NULL,
    `priceMinor` BIGINT UNSIGNED NOT NULL,
    `currency` CHAR(3) NOT NULL,
    `promoPriceMinor` BIGINT UNSIGNED NULL,
    `promoFrom` DATETIME(3) NULL,
    `promoTo` DATETIME(3) NULL,
    `observedAt` DATETIME(3) NOT NULL,
    `sourceVersion` INTEGER NOT NULL DEFAULT 1,

    INDEX `branch_offers_setId_idx`(`setId`),
    PRIMARY KEY (`storeId`, `setId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory` (
    `storeId` CHAR(36) NOT NULL,
    `setId` CHAR(36) NOT NULL,
    `onHand` INTEGER NOT NULL DEFAULT 0,
    `reserved` INTEGER NOT NULL DEFAULT 0,
    `observedAt` DATETIME(3) NOT NULL,
    `sourceVersion` INTEGER NOT NULL DEFAULT 1,

    INDEX `inventory_setId_idx`(`setId`),
    PRIMARY KEY (`storeId`, `setId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `members` (
    `id` CHAR(36) NOT NULL,
    `phoneLookup` CHAR(64) NOT NULL,
    `phoneEnc` VARCHAR(255) NOT NULL,
    `phoneLast2` CHAR(2) NOT NULL,
    `displayName` VARCHAR(40) NULL,
    `locale` VARCHAR(5) NOT NULL DEFAULT 'en',
    `preferredStoreId` CHAR(36) NULL,
    `verifiedAt` DATETIME(3) NOT NULL,
    `marketingConsentAt` DATETIME(3) NULL,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `members_phoneLookup_key`(`phoneLookup`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `verification_challenges` (
    `id` CHAR(36) NOT NULL,
    `phoneLookup` CHAR(64) NOT NULL,
    `phoneEnc` VARCHAR(255) NOT NULL,
    `purpose` VARCHAR(20) NOT NULL,
    `deviceId` VARCHAR(64) NOT NULL,
    `providerRef` VARCHAR(80) NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(12) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NOT NULL,
    `consumedAt` DATETIME(3) NULL,

    INDEX `verification_challenges_phoneLookup_createdAt_idx`(`phoneLookup`, `createdAt`),
    INDEX `verification_challenges_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sessions` (
    `id` CHAR(36) NOT NULL,
    `memberId` CHAR(36) NOT NULL,
    `familyId` CHAR(36) NOT NULL,
    `refreshDigest` CHAR(64) NOT NULL,
    `deviceId` VARCHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `revokedAt` DATETIME(3) NULL,
    `replacedBy` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `sessions_refreshDigest_key`(`refreshDigest`),
    INDEX `sessions_memberId_idx`(`memberId`),
    INDEX `sessions_familyId_idx`(`familyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rate_limit_counters` (
    `bucketKey` VARCHAR(120) NOT NULL,
    `windowStart` DATETIME(0) NOT NULL,
    `count` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`bucketKey`, `windowStart`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `otp_spend_daily` (
    `day` DATE NOT NULL,
    `sends` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`day`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wishes` (
    `memberId` CHAR(36) NOT NULL,
    `setId` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `wishes_setId_idx`(`setId`),
    PRIMARY KEY (`memberId`, `setId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `alerts` (
    `id` CHAR(36) NOT NULL,
    `memberId` CHAR(36) NOT NULL,
    `storeId` CHAR(36) NOT NULL,
    `setId` CHAR(36) NOT NULL,
    `armed` BOOLEAN NOT NULL DEFAULT true,
    `lastNotifiedAt` DATETIME(3) NULL,
    `unsubscribedAt` DATETIME(3) NULL,

    INDEX `alerts_storeId_setId_armed_idx`(`storeId`, `setId`, `armed`),
    UNIQUE INDEX `alerts_memberId_storeId_setId_key`(`memberId`, `storeId`, `setId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `builds` (
    `id` CHAR(36) NOT NULL,
    `memberId` CHAR(36) NOT NULL,
    `setId` CHAR(36) NOT NULL,
    `status` VARCHAR(12) NOT NULL DEFAULT 'building',
    `currentBag` INTEGER NOT NULL DEFAULT 0,
    `totalBags` INTEGER NOT NULL DEFAULT 1,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `builds_memberId_status_idx`(`memberId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reservations` (
    `id` CHAR(36) NOT NULL,
    `publicRef` VARCHAR(12) NOT NULL,
    `memberId` CHAR(36) NOT NULL,
    `storeId` CHAR(36) NOT NULL,
    `status` VARCHAR(12) NOT NULL,
    `requestKey` VARCHAR(64) NOT NULL,
    `requestHash` CHAR(64) NOT NULL,
    `subtotalMinor` BIGINT UNSIGNED NOT NULL,
    `currency` CHAR(3) NOT NULL,
    `pickupCodeDigest` CHAR(64) NULL,
    `pickupCodeEnc` VARCHAR(255) NULL,
    `pendingExpiresAt` DATETIME(3) NULL,
    `readyAt` DATETIME(3) NULL,
    `expiresAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `reservations_publicRef_key`(`publicRef`),
    INDEX `reservations_status_expiresAt_idx`(`status`, `expiresAt`),
    INDEX `reservations_status_pendingExpiresAt_idx`(`status`, `pendingExpiresAt`),
    INDEX `reservations_storeId_status_createdAt_idx`(`storeId`, `status`, `createdAt`),
    INDEX `reservations_memberId_createdAt_idx`(`memberId`, `createdAt`),
    UNIQUE INDEX `reservations_memberId_requestKey_key`(`memberId`, `requestKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reservation_lines` (
    `reservationId` CHAR(36) NOT NULL,
    `setId` CHAR(36) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `unitPriceMinor` BIGINT UNSIGNED NOT NULL,
    `currency` CHAR(3) NOT NULL,
    `offerVersion` INTEGER NOT NULL,

    PRIMARY KEY (`reservationId`, `setId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reservation_events` (
    `id` CHAR(36) NOT NULL,
    `reservationId` CHAR(36) NOT NULL,
    `fromStatus` VARCHAR(12) NULL,
    `toStatus` VARCHAR(12) NOT NULL,
    `actorType` VARCHAR(10) NOT NULL,
    `actorId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `reservation_events_reservationId_toStatus_key`(`reservationId`, `toStatus`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `campaigns` (
    `id` CHAR(36) NOT NULL,
    `storeId` CHAR(36) NOT NULL,
    `startsOn` DATE NOT NULL,
    `endsOn` DATE NOT NULL,
    `status` VARCHAR(10) NOT NULL DEFAULT 'active',

    INDEX `campaigns_storeId_startsOn_endsOn_idx`(`storeId`, `startsOn`, `endsOn`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `clues` (
    `id` CHAR(36) NOT NULL,
    `campaignId` CHAR(36) NOT NULL,
    `sequence` INTEGER NOT NULL,
    `targetSetId` CHAR(36) NOT NULL,
    `text` VARCHAR(300) NOT NULL,
    `hint` VARCHAR(200) NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `clues_campaignId_sequence_key`(`campaignId`, `sequence`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `game_sessions` (
    `id` CHAR(36) NOT NULL,
    `memberId` CHAR(36) NOT NULL,
    `game` VARCHAR(10) NOT NULL,
    `dayKey` DATE NOT NULL,
    `campaignId` CHAR(36) NULL,
    `storeId` CHAR(36) NULL,
    `layoutJson` JSON NOT NULL,
    `stateJson` JSON NOT NULL,
    `lastSeq` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(10) NOT NULL DEFAULT 'active',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `game_sessions_memberId_game_dayKey_idx`(`memberId`, `game`, `dayKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `game_events` (
    `sessionId` CHAR(36) NOT NULL,
    `seq` INTEGER NOT NULL,
    `payloadJson` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`sessionId`, `seq`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `xp_ledger` (
    `id` CHAR(36) NOT NULL,
    `memberId` CHAR(36) NOT NULL,
    `awardKey` VARCHAR(80) NOT NULL,
    `amount` INTEGER NOT NULL,
    `sessionId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `xp_ledger_memberId_awardKey_key`(`memberId`, `awardKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `member_badges` (
    `memberId` CHAR(36) NOT NULL,
    `badgeKey` VARCHAR(40) NOT NULL,
    `awardedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`memberId`, `badgeKey`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_users` (
    `id` CHAR(36) NOT NULL,
    `email` VARCHAR(160) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `totpSecretEnc` VARCHAR(255) NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `staff_users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_branch_roles` (
    `staffId` CHAR(36) NOT NULL,
    `storeId` CHAR(36) NOT NULL,
    `role` VARCHAR(12) NOT NULL,

    PRIMARY KEY (`staffId`, `storeId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `restock_events` (
    `id` CHAR(36) NOT NULL,
    `storeId` CHAR(36) NOT NULL,
    `setId` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `restock_events_storeId_setId_idx`(`storeId`, `setId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` CHAR(36) NOT NULL,
    `alertId` CHAR(36) NOT NULL,
    `restockEventId` CHAR(36) NOT NULL,
    `sentAt` DATETIME(3) NULL,

    UNIQUE INDEX `notifications_alertId_restockEventId_key`(`alertId`, `restockEventId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `push_tokens` (
    `token` VARCHAR(200) NOT NULL,
    `memberId` CHAR(36) NOT NULL,
    `platform` VARCHAR(8) NOT NULL,

    INDEX `push_tokens_memberId_idx`(`memberId`),
    PRIMARY KEY (`token`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_imports` (
    `fileDigest` CHAR(64) NOT NULL,
    `rows` INTEGER NOT NULL,
    `importedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`fileDigest`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `jobs` (
    `id` CHAR(36) NOT NULL,
    `kind` VARCHAR(30) NOT NULL,
    `payload` JSON NULL,
    `runAt` DATETIME(3) NOT NULL,
    `lockedAt` DATETIME(3) NULL,
    `doneAt` DATETIME(3) NULL,

    INDEX `jobs_runAt_lockedAt_idx`(`runAt`, `lockedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sets` ADD CONSTRAINT `sets_themeId_fkey` FOREIGN KEY (`themeId`) REFERENCES `themes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `set_text` ADD CONSTRAINT `set_text_setId_fkey` FOREIGN KEY (`setId`) REFERENCES `sets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `barcodes` ADD CONSTRAINT `barcodes_setId_fkey` FOREIGN KEY (`setId`) REFERENCES `sets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `branch_offers` ADD CONSTRAINT `branch_offers_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `stores`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `branch_offers` ADD CONSTRAINT `branch_offers_setId_fkey` FOREIGN KEY (`setId`) REFERENCES `sets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory` ADD CONSTRAINT `inventory_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `stores`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory` ADD CONSTRAINT `inventory_setId_fkey` FOREIGN KEY (`setId`) REFERENCES `sets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wishes` ADD CONSTRAINT `wishes_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wishes` ADD CONSTRAINT `wishes_setId_fkey` FOREIGN KEY (`setId`) REFERENCES `sets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `alerts` ADD CONSTRAINT `alerts_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `alerts` ADD CONSTRAINT `alerts_setId_fkey` FOREIGN KEY (`setId`) REFERENCES `sets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `builds` ADD CONSTRAINT `builds_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `builds` ADD CONSTRAINT `builds_setId_fkey` FOREIGN KEY (`setId`) REFERENCES `sets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservations` ADD CONSTRAINT `reservations_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservations` ADD CONSTRAINT `reservations_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `stores`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_lines` ADD CONSTRAINT `reservation_lines_reservationId_fkey` FOREIGN KEY (`reservationId`) REFERENCES `reservations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_lines` ADD CONSTRAINT `reservation_lines_setId_fkey` FOREIGN KEY (`setId`) REFERENCES `sets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reservation_events` ADD CONSTRAINT `reservation_events_reservationId_fkey` FOREIGN KEY (`reservationId`) REFERENCES `reservations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `campaigns` ADD CONSTRAINT `campaigns_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `stores`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `clues` ADD CONSTRAINT `clues_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `campaigns`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `clues` ADD CONSTRAINT `clues_targetSetId_fkey` FOREIGN KEY (`targetSetId`) REFERENCES `sets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `game_sessions` ADD CONSTRAINT `game_sessions_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `game_events` ADD CONSTRAINT `game_events_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `game_sessions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `xp_ledger` ADD CONSTRAINT `xp_ledger_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `member_badges` ADD CONSTRAINT `member_badges_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_branch_roles` ADD CONSTRAINT `staff_branch_roles_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `staff_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_branch_roles` ADD CONSTRAINT `staff_branch_roles_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `stores`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_alertId_fkey` FOREIGN KEY (`alertId`) REFERENCES `alerts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_restockEventId_fkey` FOREIGN KEY (`restockEventId`) REFERENCES `restock_events`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `push_tokens` ADD CONSTRAINT `push_tokens_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- ---- Hand-added integrity constraints (Prisma cannot express CHECKs) ----
ALTER TABLE `inventory` ADD CONSTRAINT `chk_inventory_nonneg` CHECK (`onHand` >= 0 AND `reserved` >= 0 AND `reserved` <= `onHand`);
ALTER TABLE `builds` ADD CONSTRAINT `chk_builds_progress` CHECK (`currentBag` >= 0 AND `currentBag` <= `totalBags`);
ALTER TABLE `reservation_lines` ADD CONSTRAINT `chk_line_qty` CHECK (`quantity` BETWEEN 1 AND 3);
ALTER TABLE `reservations` ADD CONSTRAINT `chk_res_status` CHECK (`status` IN ('pending','ready','declined','cancelled','collected','expired'));
ALTER TABLE `xp_ledger` ADD CONSTRAINT `chk_xp_positive` CHECK (`amount` > 0);
