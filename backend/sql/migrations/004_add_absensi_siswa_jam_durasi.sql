-- Migration: 004_add_absensi_siswa_jam_durasi.sql
-- Tujuan: Menambahkan jam datang, jam pulang, target durasi, durasi aktual,
--         dan keterangan durasi (ontime / kekurangan / kelebihan) pada absensi_siswa.

USE `bimbel_anak_hebat`;

DELIMITER $$

DROP PROCEDURE IF EXISTS `sp_migrate_absensi_siswa_jam`$$
CREATE PROCEDURE `sp_migrate_absensi_siswa_jam`()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'absensi_siswa' AND COLUMN_NAME = 'jam_datang'
  ) THEN
    ALTER TABLE `absensi_siswa`
      ADD COLUMN `jam_datang` TIME NULL AFTER `status`,
      ADD COLUMN `jam_pulang` TIME NULL AFTER `jam_datang`,
      ADD COLUMN `durasi_target_menit` SMALLINT NOT NULL DEFAULT 60 AFTER `jam_pulang`,
      ADD COLUMN `durasi_aktual_menit` SMALLINT NULL AFTER `durasi_target_menit`,
      ADD COLUMN `status_durasi` ENUM('ontime', 'kekurangan', 'kelebihan') NULL AFTER `durasi_aktual_menit`,
      ADD COLUMN `selisih_menit` SMALLINT NULL AFTER `status_durasi`;
  END IF;
END$$

DELIMITER ;

CALL `sp_migrate_absensi_siswa_jam`();
DROP PROCEDURE IF EXISTS `sp_migrate_absensi_siswa_jam`;

-- Lengkapi data sample absensi_siswa eksisting agar langsung menampilkan jam datang, pulang, dan status durasi
UPDATE `absensi_siswa`
SET `jam_datang` = '09:00:00', `jam_pulang` = '10:00:00', `durasi_target_menit` = 60, `durasi_aktual_menit` = 60, `status_durasi` = 'ontime', `selisih_menit` = 0
WHERE `monitor_id` = 1 AND `siswa_id` = 1 AND `jam_datang` IS NULL;

UPDATE `absensi_siswa`
SET `jam_datang` = '09:05:00', `jam_pulang` = '10:00:00', `durasi_target_menit` = 60, `durasi_aktual_menit` = 55, `status_durasi` = 'kekurangan', `selisih_menit` = -5
WHERE `monitor_id` = 1 AND `siswa_id` = 3 AND `jam_datang` IS NULL;

UPDATE `absensi_siswa`
SET `jam_datang` = '15:00:00', `jam_pulang` = '16:30:00', `durasi_target_menit` = 90, `durasi_aktual_menit` = 90, `status_durasi` = 'ontime', `selisih_menit` = 0
WHERE `monitor_id` = 2 AND `siswa_id` = 2 AND `jam_datang` IS NULL;

UPDATE `absensi_siswa`
SET `jam_datang` = '15:00:00', `jam_pulang` = '16:40:00', `durasi_target_menit` = 90, `durasi_aktual_menit` = 100, `status_durasi` = 'kelebihan', `selisih_menit` = 10
WHERE `monitor_id` = 2 AND `siswa_id` = 5 AND `jam_datang` IS NULL;

UPDATE `absensi_siswa`
SET `jam_datang` = '15:30:00', `jam_pulang` = '16:30:00', `durasi_target_menit` = 60, `durasi_aktual_menit` = 60, `status_durasi` = 'ontime', `selisih_menit` = 0
WHERE `monitor_id` = 3 AND `siswa_id` = 4 AND `jam_datang` IS NULL;
