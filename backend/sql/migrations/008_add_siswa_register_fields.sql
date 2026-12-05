-- Migration 008: Dukungan Akun Siswa & Pendaftaran Multi-Mapel di Register

ALTER TABLE `users`
  MODIFY COLUMN `role` ENUM('owner', 'admin', 'guru', 'ortu', 'siswa') NOT NULL DEFAULT 'ortu';

ALTER TABLE `siswa`
  ADD COLUMN IF NOT EXISTS `siswa_user_id` INT NULL AFTER `ortu_user_id`,
  ADD COLUMN IF NOT EXISTS `jenjang_kelas` VARCHAR(50) NULL AFTER `siswa_user_id`,
  ADD COLUMN IF NOT EXISTS `program_pilihan_json` TEXT NULL AFTER `jenjang_kelas`,
  ADD COLUMN IF NOT EXISTS `catatan_pendaftaran` TEXT NULL AFTER `program_pilihan_json`;
