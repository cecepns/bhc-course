-- Migration 006: Master Data Jenjang & Mata Pelajaran Dinamis

CREATE TABLE IF NOT EXISTS `jenjang_mapel` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nama` VARCHAR(80) NOT NULL UNIQUE,
  `tipe` ENUM('jenjang', 'mapel') NOT NULL DEFAULT 'jenjang',
  `deskripsi` VARCHAR(255) NULL,
  `urutan` INT NOT NULL DEFAULT 1,
  `status` ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `jenjang_mapel` (`nama`, `tipe`, `deskripsi`, `urutan`, `status`) VALUES
('TK', 'jenjang', 'Pendidikan Anak Usia Dini / Taman Kanak-Kanak', 1, 'aktif'),
('TK-SD', 'jenjang', 'Program gabungan TK hingga Sekolah Dasar', 2, 'aktif'),
('SD', 'jenjang', 'Sekolah Dasar (Kelas 1 - 6)', 3, 'aktif'),
('SMP', 'jenjang', 'Sekolah Menengah Pertama (Kelas 7 - 9)', 4, 'aktif'),
('SMA', 'jenjang', 'Sekolah Menengah Atas (Kelas 10 - 12)', 5, 'aktif'),
('TK-SMA', 'jenjang', 'Semua Jenjang (TK - SMA)', 6, 'aktif'),
('Bahasa Inggris', 'mapel', 'Kursus Bahasa Inggris (Speaking, Grammar, Vocabulary)', 7, 'aktif'),
('Matematika', 'mapel', 'Kursus Matematika & Berhitung', 8, 'aktif'),
('Baca Tulis', 'mapel', 'Membaca, Menulis & Calistung Dasar', 9, 'aktif');
