-- Migration 009: Multi-Tarif Honor Tentor per Jenjang/Kelas & Rincian Sesi Mengajar

CREATE TABLE IF NOT EXISTS `tarif_honor_tentor` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `guru_id` INT NOT NULL,
  `jenjang` VARCHAR(80) NOT NULL,
  `tarif` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `tarif_tidak_hadir` DECIMAL(12,2) NULL DEFAULT 10000,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uniq_guru_jenjang` (`guru_id`, `jenjang`),
  FOREIGN KEY (`guru_id`) REFERENCES `karyawan_guru`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `kelas`
  ADD COLUMN IF NOT EXISTS `tarif_honor` DECIMAL(12,2) NULL AFTER `ruangan`,
  ADD COLUMN IF NOT EXISTS `tarif_honor_batal` DECIMAL(12,2) NULL AFTER `tarif_honor`;

ALTER TABLE `monitor_harian`
  ADD COLUMN IF NOT EXISTS `status_sesi` ENUM('terlaksana', 'siswa_tidak_hadir') NOT NULL DEFAULT 'terlaksana' AFTER `catatan_kelas`,
  ADD COLUMN IF NOT EXISTS `honor_nominal` DECIMAL(12,2) NULL AFTER `status_sesi`;
