-- Migration 011: Multi-jadwal kelas (7 slot), biaya_les di kelas, admin_level (admin_1/admin_2), keterangan bonus/potongan

CREATE TABLE IF NOT EXISTS `kelas_jadwal` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `kelas_id` INT NOT NULL,
  `hari` VARCHAR(30) NOT NULL,
  `jam_mulai` TIME NOT NULL,
  `jam_selesai` TIME NOT NULL,
  `mapel` VARCHAR(80) NULL,
  `keterangan` VARCHAR(120) NULL,
  `ruangan` VARCHAR(50) NULL DEFAULT 'Ruang 1',
  `guru_id` INT NULL,
  `honor_khusus` DECIMAL(12,2) NULL,
  `biaya_les` DECIMAL(12,2) NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`kelas_id`) REFERENCES `kelas`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`guru_id`) REFERENCES `karyawan_guru`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `kelas`
  ADD COLUMN IF NOT EXISTS `biaya_les` DECIMAL(12,2) NULL DEFAULT 0 AFTER `tarif_honor_batal`;

ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `admin_level` ENUM('admin_1', 'admin_2') NOT NULL DEFAULT 'admin_1' AFTER `role`;

ALTER TABLE `absensi_guru`
  MODIFY COLUMN `guru_id` INT NULL,
  ADD COLUMN IF NOT EXISTS `user_id` INT NULL AFTER `guru_id`;

ALTER TABLE `kelas_jadwal`
  ADD COLUMN IF NOT EXISTS `keterangan` VARCHAR(120) NULL AFTER `mapel`,
  ADD COLUMN IF NOT EXISTS `biaya_les` DECIMAL(12,2) NULL DEFAULT 0 AFTER `honor_khusus`;

ALTER TABLE `siswa`
  ADD COLUMN IF NOT EXISTS `mapel_pilihan_json` TEXT NULL AFTER `program_pilihan_json`;
