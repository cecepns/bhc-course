-- Migration: 001_add_paket_spp_cicilan.sql
-- Tujuan: Menambahkan tabel paket_spp, langganan_paket_siswa, serta kolom cicilan pada tabel pembayaran
-- Aman dijalankan pada database yang sudah memiliki data tanpa menghapus data lama.

USE `bimbel_anak_hebat`;

-- 1. Buat tabel Master Paket SPP
CREATE TABLE IF NOT EXISTS `paket_spp` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nama_paket` VARCHAR(100) NOT NULL,
  `badge` VARCHAR(60) NULL,
  `durasi_bulan` INT NOT NULL DEFAULT 1,
  `spp_normal_per_bulan` DECIMAL(12,2) NOT NULL DEFAULT 150000.00,
  `diskon_spp_persen` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `harga_spp_paket` DECIMAL(12,2) NOT NULL DEFAULT 150000.00,
  `biaya_pendaftaran_default` DECIMAL(12,2) NOT NULL DEFAULT 150000.00,
  `total_paket_baru` DECIMAL(12,2) NOT NULL DEFAULT 300000.00,
  `maks_cicilan` INT NOT NULL DEFAULT 1,
  `rencana_cicilan_default` VARCHAR(255) NULL,
  `keterangan` TEXT NULL,
  `status` ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Buat tabel Langganan Paket & Cicilan Siswa
CREATE TABLE IF NOT EXISTS `langganan_paket_siswa` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `siswa_id` INT NOT NULL,
  `paket_id` INT NOT NULL,
  `nama_paket` VARCHAR(100) NOT NULL,
  `durasi_bulan` INT NOT NULL DEFAULT 1,
  `tanggal_mulai` DATE NOT NULL,
  `tanggal_selesai` DATE NOT NULL,
  `termasuk_pendaftaran` TINYINT(1) NOT NULL DEFAULT 1,
  `biaya_pendaftaran` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `harga_spp_paket` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_tagihan` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_terbayar` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `sisa_tagihan` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `maks_cicilan` INT NOT NULL DEFAULT 1,
  `cicilan_ke_terakhir` INT NOT NULL DEFAULT 0,
  `rencana_cicilan` VARCHAR(255) NULL,
  `status` ENUM('aktif_cicilan', 'lunas', 'dibatalkan') NOT NULL DEFAULT 'aktif_cicilan',
  `catatan` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`siswa_id`) REFERENCES `siswa`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`paket_id`) REFERENCES `paket_spp`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Update tabel pembayaran (tambah langganan_paket_id, cicilan_ke, dan enum 'paket_spp')
DELIMITER $$

DROP PROCEDURE IF EXISTS `sp_migrate_pembayaran_paket_spp`$$
CREATE PROCEDURE `sp_migrate_pembayaran_paket_spp`()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pembayaran' AND COLUMN_NAME = 'langganan_paket_id'
  ) THEN
    ALTER TABLE `pembayaran`
      ADD COLUMN `langganan_paket_id` INT NULL AFTER `siswa_id`,
      ADD CONSTRAINT `fk_pembayaran_langganan_paket`
        FOREIGN KEY (`langganan_paket_id`) REFERENCES `langganan_paket_siswa`(`id`) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pembayaran' AND COLUMN_NAME = 'cicilan_ke'
  ) THEN
    ALTER TABLE `pembayaran`
      ADD COLUMN `cicilan_ke` INT NULL AFTER `langganan_paket_id`;
  END IF;

  ALTER TABLE `pembayaran`
    MODIFY COLUMN `jenis_pembayaran` ENUM('spp', 'paket_spp', 'pendaftaran', 'modul', 'lainnya') NOT NULL DEFAULT 'spp';
END$$

DELIMITER ;

CALL `sp_migrate_pembayaran_paket_spp`();
DROP PROCEDURE IF EXISTS `sp_migrate_pembayaran_paket_spp`;

-- 4. Seed 4 Paket SPP sesuai brosur (aman jika dijalankan ulang)
INSERT IGNORE INTO `paket_spp` (`id`, `nama_paket`, `badge`, `durasi_bulan`, `spp_normal_per_bulan`, `diskon_spp_persen`, `harga_spp_paket`, `biaya_pendaftaran_default`, `total_paket_baru`, `maks_cicilan`, `rencana_cicilan_default`, `keterangan`, `status`) VALUES
(1, 'Paket 1 Bulan', 'Reguler', 1, 150000.00, 0.00, 150000.00, 150000.00, 300000.00, 1, '[300000]', 'Pembayaran 1 kali • Termasuk modul belajar & worksheet harian', 'aktif'),
(2, 'Paket 3 Bulan', 'Hemat 5% SPP', 3, 150000.00, 5.00, 427500.00, 150000.00, 577500.00, 2, '[377500,200000]', 'Bisa dicicil 2x (lunas dalam 1 bulan) • Diskon 5% komponen SPP', 'aktif'),
(3, 'Paket 6 Bulan', 'Paling Favorit • Hemat 10%', 6, 150000.00, 10.00, 810000.00, 150000.00, 960000.00, 2, '[500000,460000]', 'Bisa dicicil 2 bulan (Rp 500.000 + Rp 460.000) • Diskon 10% komponen SPP', 'aktif'),
(4, 'Paket 12 Bulan', 'Paling Hemat • Hemat 17%', 12, 150000.00, 17.00, 1500000.00, 150000.00, 1650000.00, 3, '[900000,500000,250000]', 'Bisa dicicil 3 bulan (Rp 900.000 + Rp 500.000 + Rp 250.000) • Diskon 17% komponen SPP', 'aktif');
