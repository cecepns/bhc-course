-- Migration 007: Master Data Kategori Program & Kelas Dinamis

CREATE TABLE IF NOT EXISTS `kategori_program` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `kode` VARCHAR(50) NOT NULL UNIQUE,
  `nama` VARCHAR(80) NOT NULL,
  `kapasitas_default` INT NOT NULL DEFAULT 5,
  `deskripsi` VARCHAR(255) NULL,
  `urutan` INT NOT NULL DEFAULT 1,
  `status` ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `program` MODIFY COLUMN `kategori` VARCHAR(50) NOT NULL DEFAULT 'baca';
ALTER TABLE `kelas` MODIFY COLUMN `kategori` VARCHAR(50) NOT NULL DEFAULT 'baca';

INSERT IGNORE INTO `kategori_program` (`kode`, `nama`, `kapasitas_default`, `deskripsi`, `urutan`, `status`) VALUES
('baca', 'Kelas Baca', 5, 'Kelas membaca / calistung (kapasitas default 5 siswa)', 1, 'aktif'),
('bimbel', 'Kelas Bimbel', 8, 'Kelas bimbingan belajar reguler (kapasitas default 8 siswa)', 2, 'aktif');
