-- Migration: 005_add_jadwal_pengganti.sql
-- Tujuan: Menambahkan tabel jadwal_pengganti agar guru dapat menentukan jadwal pengganti
--         saat siswa berhalangan hadir, beserta status kehadiran (terjadwal/hadir/tidak_hadir/batal) untuk ortu.

USE `bimbel_anak_hebat`;

CREATE TABLE IF NOT EXISTS `jadwal_pengganti` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `siswa_id` INT NOT NULL,
  `kelas_id` INT NULL,
  `guru_id` INT NULL,
  `tanggal_asal` DATE NOT NULL,
  `hari_asal` VARCHAR(30) NULL,
  `alasan_tidak_masuk` VARCHAR(255) NULL,
  `tanggal_pengganti` DATE NOT NULL,
  `hari_pengganti` VARCHAR(30) NULL,
  `jam_mulai` TIME NOT NULL,
  `jam_selesai` TIME NOT NULL,
  `ruangan` VARCHAR(50) NULL,
  `status_kehadiran` ENUM('terjadwal', 'hadir', 'tidak_hadir', 'batal') NOT NULL DEFAULT 'terjadwal',
  `catatan` TEXT NULL,
  `created_by` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`siswa_id`) REFERENCES `siswa`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`kelas_id`) REFERENCES `kelas`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`guru_id`) REFERENCES `karyawan_guru`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `jadwal_pengganti`
  (`id`, `siswa_id`, `kelas_id`, `guru_id`, `tanggal_asal`, `hari_asal`, `alasan_tidak_masuk`, `tanggal_pengganti`, `hari_pengganti`, `jam_mulai`, `jam_selesai`, `ruangan`, `status_kehadiran`, `catatan`)
VALUES
  (1, 1, 1, 1, '2026-12-01', 'Selasa', 'Sakit demam ringan (izin orang tua)', '2026-12-05', 'Sabtu', '10:30:00', '11:30:00', 'Ruang Ceria 1', 'hadir', 'Alhamdulillah Alif hadir mengganti sesi Selasa dengan materi suku kata tertutup.'),
  (2, 2, 3, 2, '2026-12-03', 'Kamis', 'Acara keluarga di luar kota', '2026-12-06', 'Minggu', '09:30:00', '11:00:00', 'Ruang Pintar', 'terjadwal', 'Jadwal pengganti persiapan ulangan Matematika.');
