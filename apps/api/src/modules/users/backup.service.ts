import { BACKUP_FORMAT_VERSION, backupFileName, todayIn } from "@money-manager/shared";
import type { Clock } from "../../clock.js";
import type { MongoClient } from "../../db/client.js";
import { withTransaction } from "../../db/transaction.js";
import { NotFoundError } from "../../errors.js";
import type { BackupRepository } from "./backup.repository.js";

export type BackupService = ReturnType<typeof createBackupService>;

export type BackupServiceDeps = {
  backupRepository: BackupRepository;
  mongoClient: MongoClient;
  clock: Clock;
};

/** The file before the export schema checks it on the way out (DESIGN 6.6), and its name. */
export type BackupDownload = { file: Record<string, unknown>; fileName: string };

/** The backup download (FR-10.3, FR-10.4, DESIGN 6.6). */
export function createBackupService({ backupRepository, mongoClient, clock }: BackupServiceDeps) {
  return {
    /**
     * Everything the user has, read in one transaction so the file is a single moment's copy,
     * and records the download as `lastBackupAt` (FR-10.5). The file is named by the user's own
     * date, from their timezone.
     */
    async exportBackup(userId: string): Promise<BackupDownload> {
      const now = clock.now();
      return withTransaction(mongoClient, async (session) => {
        const profile = await backupRepository.readProfile(userId, session);
        if (profile === null) throw new NotFoundError();
        const data = await backupRepository.readData(userId, session);
        await backupRepository.setLastBackupAt(userId, now, session);
        const exportedAt = now.toISOString();
        return {
          file: {
            formatVersion: BACKUP_FORMAT_VERSION,
            exportedAt,
            profile: { ...profile, lastBackupAt: exportedAt },
            ...data,
          },
          fileName: backupFileName(todayIn(profile.timezone, now)),
        };
      });
    },
  };
}
