-- Migration 010: Asal Sekolah, No WA Siswa, Skema Bayar Siswa (Bulanan vs Per Pertemuan)

ALTER TABLE `siswa`
  ADD COLUMN IF NOT EXISTS `asal_sekolah` VARCHAR(120) NULL AFTER `nama_ortu`,
  ADD COLUMN IF NOT EXISTS `no_hp_siswa` VARCHAR(25) NULL AFTER `no_hp_ortu`,
  ADD COLUMN IF NOT EXISTS `skema_bayar` ENUM('bulanan', 'per_pertemuan') NOT NULL DEFAULT 'bulanan' AFTER `spp_nominal`;

ALTER TABLE `pembayaran`
  MODIFY COLUMN `jenis_pembayaran` ENUM('spp', 'paket_spp', 'per_pertemuan', 'pendaftaran', 'modul', 'lainnya') NOT NULL DEFAULT 'spp';
