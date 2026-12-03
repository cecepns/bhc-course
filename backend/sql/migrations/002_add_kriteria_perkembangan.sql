-- Migration: 002_add_kriteria_perkembangan.sql
-- Tujuan: Menambahkan tabel master kriteria_perkembangan per program dan kolom detail_nilai (JSON) pada laporan_perkembangan
-- Aman dijalankan pada database yang sudah berisi data.

USE `bimbel_anak_hebat`;

-- 1. Buat tabel kriteria_perkembangan per program
CREATE TABLE IF NOT EXISTS `kriteria_perkembangan` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `program_id` INT NOT NULL,
  `nama_kriteria` VARCHAR(120) NOT NULL,
  `urutan` INT NOT NULL DEFAULT 1,
  `status` ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`program_id`) REFERENCES `program`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tambah kolom detail_nilai pada laporan_perkembangan secara kondisional
DELIMITER $$

DROP PROCEDURE IF EXISTS `sp_migrate_kriteria_perkembangan`$$
CREATE PROCEDURE `sp_migrate_kriteria_perkembangan`()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'laporan_perkembangan' AND COLUMN_NAME = 'detail_nilai'
  ) THEN
    ALTER TABLE `laporan_perkembangan`
      ADD COLUMN `detail_nilai` LONGTEXT NULL AFTER `nilai_sikap`;
  END IF;
END$$

DELIMITER ;

CALL `sp_migrate_kriteria_perkembangan`();
DROP PROCEDURE IF EXISTS `sp_migrate_kriteria_perkembangan`;

-- 3. Seed kriteria default per program jika program masih belum punya kriteria
INSERT INTO `kriteria_perkembangan` (`program_id`, `nama_kriteria`, `urutan`, `status`)
SELECT p.id, k.nama_kriteria, k.urutan, 'aktif'
FROM `program` p
JOIN (
  SELECT 'baca' AS kat, 'Pengenalan Huruf & Suku Kata' AS nama_kriteria, 1 AS urutan
  UNION ALL SELECT 'baca', 'Kelancaran Membaca Tanpa Mengeja', 2
  UNION ALL SELECT 'baca', 'Kerapian Menulis & Menyalin', 3
  UNION ALL SELECT 'baca', 'Konsentrasi Belajar', 4
  UNION ALL SELECT 'baca', 'Sikap & Keberanian', 5
  UNION ALL SELECT 'bimbel', 'Pemahaman Konsep Materi', 1
  UNION ALL SELECT 'bimbel', 'Ketelitian Hitung & Soal Cerita', 2
  UNION ALL SELECT 'bimbel', 'Penyelesaian Tugas Mandiri', 3
  UNION ALL SELECT 'bimbel', 'Konsentrasi Belajar', 4
  UNION ALL SELECT 'bimbel', 'Keaktifan di Kelas', 5
) k ON k.kat = p.kategori
WHERE NOT EXISTS (
  SELECT 1 FROM `kriteria_perkembangan` kp WHERE kp.program_id = p.id
);
