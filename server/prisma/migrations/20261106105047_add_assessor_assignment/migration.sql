-- AlterTable
ALTER TABLE `publication` ADD COLUMN `assignedAssessorId` INTEGER NULL,
    ADD COLUMN `assignedAt` DATETIME(3) NULL;

-- AddForeignKey
ALTER TABLE `Publication` ADD CONSTRAINT `Publication_assignedAssessorId_fkey` FOREIGN KEY (`assignedAssessorId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
