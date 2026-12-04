-- Migration: 003_add_sop_prestasi_testimoni_rapat_materi_trial_jenjang.sql
-- Tujuan: Menambahkan jenjang TK-SMA/Inggris/Matematika pada program & paket_spp,
--         serta tabel sop_dokumen, prestasi_siswa, testimoni_ortu, catatan_rapat, materi_bank_soal, dan trial_class.

USE `bimbel_anak_hebat`;

-- 1. Tambah kolom jenjang pada program & paket_spp secara kondisional
DELIMITER $$

DROP PROCEDURE IF EXISTS `sp_migrate_jenjang_program_paket`$$
CREATE PROCEDURE `sp_migrate_jenjang_program_paket`()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'program' AND COLUMN_NAME = 'jenjang'
  ) THEN
    ALTER TABLE `program`
      ADD COLUMN `jenjang` VARCHAR(50) NOT NULL DEFAULT 'TK-SD' AFTER `kategori`;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'paket_spp' AND COLUMN_NAME = 'jenjang'
  ) THEN
    ALTER TABLE `paket_spp`
      ADD COLUMN `jenjang` VARCHAR(50) NOT NULL DEFAULT 'TK-SD' AFTER `badge`;
  END IF;
END$$

DELIMITER ;

CALL `sp_migrate_jenjang_program_paket`();
DROP PROCEDURE IF EXISTS `sp_migrate_jenjang_program_paket`;

-- Update jenjang program eksisting
UPDATE `program` SET `jenjang` = 'TK-SD' WHERE `kode` IN ('AHE-BT3', 'AHE-BT2');
UPDATE `program` SET `jenjang` = 'SD' WHERE `kode` = 'BIM-SD';
UPDATE `program` SET `jenjang` = 'TK' WHERE `kode` = 'BIM-CAL';

-- Seed program tambahan TK - SMA, Bahasa Inggris, Matematika
INSERT IGNORE INTO `program` (`kode`, `nama_program`, `kategori`, `jenjang`, `kapasitas_default`, `biaya_daftar`, `biaya_spp`, `deskripsi`, `status`) VALUES
('BIM-SMP', 'Bimbel SMP (Reguler Semua Mapel)', 'bimbel', 'SMP', 8, 175000.00, 325000.00, 'Pendampingan belajar siswa SMP kelas 7-9 (maks 8 siswa/kelas)', 'aktif'),
('BIM-SMA', 'Bimbel SMA (Matematika, IPA/IPS & UTBK)', 'bimbel', 'SMA', 8, 200000.00, 400000.00, 'Pendampingan belajar siswa SMA kelas 10-12 & persiapan SNBT', 'aktif'),
('BIM-ENG', 'English Kids & Teens (Bahasa Inggris)', 'bimbel', 'Bahasa Inggris', 8, 150000.00, 275000.00, 'Speaking, Grammar, dan Vocabulary praktis TK-SMA', 'aktif'),
('BIM-MTK', 'Matematika Intensif (TK - SMA)', 'bimbel', 'Matematika', 8, 150000.00, 275000.00, 'Pendalaman logika berhitung, aljabar, dan soal cerita', 'aktif');

-- Seed paket SPP tambahan untuk SMP, SMA, Bahasa Inggris, Matematika
INSERT IGNORE INTO `paket_spp` (`id`, `nama_paket`, `badge`, `jenjang`, `durasi_bulan`, `spp_normal_per_bulan`, `diskon_spp_persen`, `harga_spp_paket`, `biaya_pendaftaran_default`, `total_paket_baru`, `maks_cicilan`, `rencana_cicilan_default`, `keterangan`, `status`) VALUES
(5, 'Paket SMP 3 Bulan', 'Hemat 5% SPP', 'SMP', 3, 325000.00, 5.00, 926250.00, 175000.00, 1101250.00, 2, '[601250,500000]', 'Paket Bimbel SMP 3 bulan (diskon 5% SPP) • Bisa dicicil 2x', 'aktif'),
(6, 'Paket SMA 3 Bulan', 'Hemat 5% SPP', 'SMA', 3, 400000.00, 5.00, 1140000.00, 200000.00, 1340000.00, 2, '[740000,600000]', 'Paket Bimbel SMA 3 bulan (diskon 5% SPP) • Bisa dicicil 2x', 'aktif'),
(7, 'Paket Bahasa Inggris 6 Bulan', 'Hemat 10% SPP', 'Bahasa Inggris', 6, 275000.00, 10.00, 1485000.00, 150000.00, 1635000.00, 2, '[835000,800000]', 'Paket Kursus Bahasa Inggris 6 bulan (diskon 10% SPP) • Bisa dicicil 2x', 'aktif'),
(8, 'Paket Matematika 6 Bulan', 'Hemat 10% SPP', 'Matematika', 6, 275000.00, 10.00, 1485000.00, 150000.00, 1635000.00, 2, '[835000,800000]', 'Paket Matematika Intensif 6 bulan (diskon 10% SPP) • Bisa dicicil 2x', 'aktif');

-- 2. Tabel SOP Dokumen (Guru, Orang Tua, Umum/Admin)
CREATE TABLE IF NOT EXISTS `sop_dokumen` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `judul` VARCHAR(160) NOT NULL,
  `kategori` ENUM('guru', 'ortu', 'umum') NOT NULL DEFAULT 'guru',
  `ringkasan` VARCHAR(300) NULL,
  `isi_sop` LONGTEXT NOT NULL,
  `lampiran` VARCHAR(255) NULL,
  `urutan` INT NOT NULL DEFAULT 1,
  `status` ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif',
  `created_by` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabel Prestasi Siswa
CREATE TABLE IF NOT EXISTS `prestasi_siswa` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `siswa_id` INT NULL,
  `nama_siswa` VARCHAR(120) NOT NULL,
  `program_jenjang` VARCHAR(80) NOT NULL,
  `judul_prestasi` VARCHAR(200) NOT NULL,
  `tingkat` VARCHAR(80) NOT NULL DEFAULT 'Sekolah',
  `tanggal` DATE NOT NULL,
  `keterangan` TEXT NULL,
  `foto` VARCHAR(255) NULL,
  `created_by` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`siswa_id`) REFERENCES `siswa`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tabel Testimoni Orang Tua
CREATE TABLE IF NOT EXISTS `testimoni_ortu` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nama_ortu` VARCHAR(120) NOT NULL,
  `nama_siswa` VARCHAR(120) NOT NULL,
  `program_jenjang` VARCHAR(80) NULL,
  `sumber` ENUM('Reguler', 'Trial Class') NOT NULL DEFAULT 'Reguler',
  `rating` TINYINT NOT NULL DEFAULT 5,
  `isi_testimoni` TEXT NOT NULL,
  `tanggal` DATE NOT NULL,
  `status_tampil` ENUM('aktif', 'arsip') NOT NULL DEFAULT 'aktif',
  `created_by` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Tabel Catatan Rapat Bulanan (Awal Bulan)
CREATE TABLE IF NOT EXISTS `catatan_rapat` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `judul_rapat` VARCHAR(160) NOT NULL,
  `tanggal_rapat` DATE NOT NULL,
  `bulan` TINYINT NOT NULL,
  `tahun` SMALLINT NOT NULL,
  `pimpinan_rapat` VARCHAR(120) NOT NULL,
  `peserta` TEXT NULL,
  `agenda` TEXT NOT NULL,
  `hasil_keputusan` LONGTEXT NOT NULL,
  `tindak_lanjut` TEXT NULL,
  `status` ENUM('draft', 'final') NOT NULL DEFAULT 'final',
  `created_by` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Tabel Materi Ajar & Bank Soal (Guru Buat -> Admin/Owner Review)
CREATE TABLE IF NOT EXISTS `materi_bank_soal` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `judul` VARCHAR(160) NOT NULL,
  `jenis` ENUM('Materi Ajar', 'Bank Soal', 'Modul Latihan') NOT NULL DEFAULT 'Materi Ajar',
  `jenjang` VARCHAR(50) NOT NULL DEFAULT 'SD',
  `mata_pelajaran` VARCHAR(100) NOT NULL,
  `tingkat_kesulitan` ENUM('Dasar', 'Menengah', 'Lanjut') NOT NULL DEFAULT 'Dasar',
  `deskripsi` TEXT NULL,
  `konten_ringkas` LONGTEXT NULL,
  `file_url` VARCHAR(255) NULL,
  `guru_id` INT NULL,
  `pembuat_nama` VARCHAR(120) NOT NULL,
  `status_review` ENUM('menunggu_review', 'disetujui', 'revisi') NOT NULL DEFAULT 'menunggu_review',
  `catatan_admin` TEXT NULL,
  `direview_oleh` VARCHAR(120) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Tabel Program Trial Class (Semester 1 & 2 saat Libur Sekolah)
CREATE TABLE IF NOT EXISTS `trial_class` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nama_siswa` VARCHAR(120) NOT NULL,
  `kelas_saat_ini` VARCHAR(50) NOT NULL,
  `sekolah` VARCHAR(120) NOT NULL,
  `nama_ortu` VARCHAR(120) NULL,
  `no_hp_ortu` VARCHAR(25) NOT NULL,
  `program_minat` VARCHAR(100) NOT NULL DEFAULT 'Baca Tulis AHE',
  `semester` TINYINT NOT NULL DEFAULT 1,
  `tahun` SMALLINT NOT NULL,
  `tanggal_pelaksanaan` DATE NOT NULL,
  `jam_pelaksanaan` VARCHAR(50) NOT NULL DEFAULT '09:00 - 10:30',
  `status_kehadiran` ENUM('terdaftar', 'hadir', 'tidak_hadir', 'lanjut_daftar') NOT NULL DEFAULT 'terdaftar',
  `catatan_testimoni_ortu` TEXT NULL,
  `rating_ortu` TINYINT NULL,
  `created_by` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed Sample Data
INSERT IGNORE INTO `sop_dokumen` (`id`, `judul`, `kategori`, `ringkasan`, `isi_sop`, `urutan`, `status`) VALUES
(1, 'SOP Kedisiplinan & Absensi GPS Guru', 'guru', 'Aturan jam datang, absensi radius GPS, dan seragam mengajar.', '1. Guru wajib hadir minimal 10 menit sebelum sesi kelas dimulai.\n2. Lakukan check-in dan check-out melalui menu Absensi GPS di dalam radius bimbel.\n3. Apabila berhalangan hadir, wajib mengajukan izin H-1 melalui menu Pengajuan Izin.\n4. Mengisi Monitor Harian & materi belajar siswa segera setelah sesi selesai.', 1, 'aktif'),
(2, 'SOP Penilaian & Pembuatan Monthly Report', 'guru', 'Panduan pengisian rapor perkembangan bulanan siswa setiap akhir bulan.', '1. Guru mengisi rapor bulanan maksimal tanggal 28 setiap bulan.\n2. Gunakan kriteria sesuai jenjang dan program anak.\n3. Berikan catatan apresiatif dan saran latihan singkat untuk orang tua di rumah.', 2, 'aktif'),
(3, 'SOP Pembayaran SPP, Paket & Izin Ketidakhadiran Siswa', 'ortu', 'Informasi jadwal SPP, paket cicilan, dan konfirmasi izin anak.', '1. Pembayaran SPP dilakukan sesuai tanggal jatuh tempo masing-masing siswa.\n2. Orang tua dapat memilih pembayaran bulanan atau Paket 3/6/12 Bulan dengan skema cicilan.\n3. Jika Ananda berhalangan hadir, mohon informasikan ke admin minimal 2 jam sebelum kelas dimulai.', 1, 'aktif'),
(4, 'SOP Penjemputan & Tata Tertib Belajar Anak', 'ortu', 'Ketertiban mengantar, menjemput, dan membawa perlengkapan belajar.', '1. Mohon mengantar siswa 5-10 menit sebelum jadwal kelas.\n2. Siswa membawa modul belajar dan alat tulis pribadi.\n3. Penjemputan dilakukan tepat waktu sesuai jadwal berakhirnya sesi.', 2, 'aktif'),
(5, 'SOP Penerimaan Siswa Baru & Trial Class Libur Semester', 'umum', 'Alur pendaftaran siswa baru, pengecekan slot kelas kosong (Baca maks 5, Bimbel maks 8), dan Trial Class.', '1. Cek ketersediaan kursi kosong di menu Jadwal & Kelas Kosong.\n2. Catat peserta Trial Class libur semester 1 & 2 dan kirim jadwal via WhatsApp.\n3. Follow up testimoni orang tua setelah sesi Trial Class berakhir.', 1, 'aktif');

INSERT IGNORE INTO `prestasi_siswa` (`id`, `siswa_id`, `nama_siswa`, `program_jenjang`, `judul_prestasi`, `tingkat`, `tanggal`, `keterangan`) VALUES
(1, 1, 'Alif Pratama Putra', 'Baca Tulis AHE (TK-SD)', 'Juara 1 Lomba Membaca Lancar Tanpa Mengeja', 'Internal Bimbel', '2026-11-18', 'Lulus Level 2 lebih cepat dengan kelancaran sangat baik.'),
(2, 2, 'Naira Azzahra', 'Bimbel SD (Matematika & IPA)', 'Peringkat 1 Olimpiade Matematika Sekolah', 'Sekolah', '2026-10-24', 'Meraih nilai tertinggi pada seleksi KSN tingkat sekolah dasar.');

INSERT IGNORE INTO `testimoni_ortu` (`id`, `nama_ortu`, `nama_siswa`, `program_jenjang`, `sumber`, `rating`, `isi_testimoni`, `tanggal`, `status_tampil`) VALUES
(1, 'Bunda Rina Susanti', 'Alif Pratama Putra', 'Baca Tulis AHE', 'Reguler', 5, 'Alhamdulillah Alif sekarang jauh lebih percaya diri membaca buku cerita sendiri tanpa mengeja. Guru-gurunya sangat sabar dan komunikatif.', '2026-11-28', 'aktif'),
(2, 'Ayah Hendra Wijaya', 'Naira Azzahra', 'Bimbel SD', 'Reguler', 5, 'Suka sekali dengan laporan harian dan monthly report-nya. Orang tua jadi selalu tahu materi apa yang dipelajari anak hari itu.', '2026-11-29', 'aktif'),
(3, 'Ibu Maya Sari', 'Keyla Putri', 'Matematika & Bahasa Inggris', 'Trial Class', 5, 'Setelah ikut Trial Class liburan semester, Keyla langsung cocok dengan metode belajarnya yang fun dan langsung minta daftar paket 6 bulan.', '2026-07-10', 'aktif');

INSERT IGNORE INTO `catatan_rapat` (`id`, `judul_rapat`, `tanggal_rapat`, `bulan`, `tahun`, `pimpinan_rapat`, `peserta`, `agenda`, `hasil_keputusan`, `tindak_lanjut`, `status`) VALUES
(1, 'Rapat Evaluasi Awal Bulan Desember 2026', '2026-12-01', 12, 2026, 'Irma Indriani (Owner)', 'Admin Ayu, Kak Sinta, Kak Bagas, Kak Nadya', '1. Evaluasi kedisiplinan & perkembangan siswa November\n2. Persiapan Trial Class Libur Semester 1\n3. Penambahan program SMP-SMA & Paket SPP', '1. Seluruh guru konsisten mengisi Monitor Harian dan Monthly Report tepat waktu.\n2. Membuka pendaftaran Trial Class Libur Semester 1 mulai pertengahan Desember.\n3. Mengaktifkan sistem Paket SPP & Cicilan untuk semua jenjang TK-SMA.', 'Admin menyebarkan flyer Paket SPP & info Trial Class ke wali murid via WhatsApp.', 'final');

INSERT IGNORE INTO `materi_bank_soal` (`id`, `judul`, `jenis`, `jenjang`, `mata_pelajaran`, `tingkat_kesulitan`, `deskripsi`, `konten_ringkas`, `guru_id`, `pembuat_nama`, `status_review`, `catatan_admin`, `direview_oleh`) VALUES
(1, 'Bank Soal Pecahan & Soal Cerita Kelas 4-5 SD', 'Bank Soal', 'SD', 'Matematika', 'Menengah', 'Kumpulan 25 soal latihan operasi pecahan campuran dan soal cerita sehari-hari.', 'Bagian A: Penjumlahan & Pengurangan Pecahan (10 soal)\nBagian B: Perkalian & Pembagian Pecahan (8 soal)\nBagian C: Soal Cerita Aplikasi (7 soal)', 2, 'Kak Bagas Pratama', 'disetujui', 'Materi lengkap dan sesuai kurikulum SD, siap digunakan di kelas.', 'Ayu Desma Nawangsari'),
(2, 'Kartu Suku Kata Tertutup (ng, ny, kh)', 'Materi Ajar', 'TK-SD', 'Baca Tulis AHE', 'Dasar', 'Panduan media kartu kata untuk siswa Level 2.', 'Latihan pelafalan dan penggabungan suku kata tertutup dengan permainan tebak kartu.', 1, 'Kak Sinta Permata', 'menunggu_review', NULL, NULL);

INSERT IGNORE INTO `trial_class` (`id`, `nama_siswa`, `kelas_saat_ini`, `sekolah`, `nama_ortu`, `no_hp_ortu`, `program_minat`, `semester`, `tahun`, `tanggal_pelaksanaan`, `jam_pelaksanaan`, `status_kehadiran`, `catatan_testimoni_ortu`, `rating_ortu`) VALUES
(1, 'Arka Pratama', 'TK B', 'TK Pertiwi', 'Ibu Lina', '628123450011', 'Baca Tulis AHE', 1, 2024, '2024-06-20', '09:00 - 10:30', 'lanjut_daftar', 'Anak senang dan betah di kelas.', 5),
(2, 'Dinda Kirana', '4 SD', 'SDN 1 Magetan', 'Ibu Santi', '628123450012', 'Matematika', 2, 2024, '2024-12-22', '10:00 - 11:30', 'lanjut_daftar', 'Penjelasan guru mudah dipahami anak.', 5),
(3, 'Farel Alvino', '7 SMP', 'SMPN 2 Magetan', 'Bapak Budi', '628123450013', 'Bahasa Inggris', 1, 2025, '2025-06-24', '14:00 - 15:30', 'hadir', 'Suasana kelas kondusif karena jumlah siswa dibatasi.', 5),
(4, 'Keyla Putri', '5 SD', 'SD Muhammadiyah', 'Ibu Maya Sari', '628123450014', 'Matematika & Bahasa Inggris', 2, 2025, '2025-12-23', '09:00 - 10:30', 'lanjut_daftar', 'Langsung cocok dan daftar paket 6 bulan.', 5),
(5, 'Gibran Mahendra', '10 SMA', 'SMAN 1 Magetan', 'Ibu Ratna', '628123450015', 'Bimbel SMA', 1, 2026, '2026-06-22', '15:00 - 16:30', 'lanjut_daftar', 'Materi persiapan ulangan sangat terstruktur.', 5),
(6, 'Kiana Azzahra', 'TK A', 'TK Aisyiyah', 'Bunda Tari', '628123450016', 'Baca Tulis AHE', 2, 2026, '2026-12-21', '09:00 - 10:30', 'terdaftar', NULL, NULL);
