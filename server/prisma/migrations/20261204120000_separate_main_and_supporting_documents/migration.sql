ALTER TABLE `Attachment`
  ADD COLUMN `title` VARCHAR(191) NULL,
  ADD COLUMN `isMainPaper` BOOLEAN NOT NULL DEFAULT false;

-- Keep the first current paper as the main document; preserve all other uploads as supporting files.
UPDATE `Attachment` AS attachment
JOIN (
  SELECT `publicationId`, MIN(`id`) AS `mainId`
  FROM `Attachment`
  WHERE `isSuperseded` = false
    AND `mimeType` IN ('application/pdf', 'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  GROUP BY `publicationId`
) AS papers ON attachment.`id` = papers.`mainId`
SET attachment.`isMainPaper` = true;
