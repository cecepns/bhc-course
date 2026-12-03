require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'ahe_bimbel_secret_key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const UPLOAD_DIR = path.join(__dirname, process.env.UPLOAD_DIR || 'uploads-bimbel-ahe');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// =====================================================================
// MIDDLEWARE & DATABASE POOL
// =====================================================================
app.use(
  cors({
    origin: process.env.CORS_ORIGIN && process.env.CORS_ORIGIN !== '*' ? process.env.CORS_ORIGIN.split(',') : '*',
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use((req, _res, next) => {
  if (req.url.startsWith('/bimbel-ahe/api/')) {
    req.url = req.url.replace('/bimbel-ahe', '');
  } else if (req.url.startsWith('/bimbel-ahe/uploads/')) {
    req.url = req.url.replace('/bimbel-ahe', '');
  } else if (req.url.startsWith('/bimbel-ahe/')) {
    req.url = req.url.replace('/bimbel-ahe', '/api');
  } else if (!req.url.startsWith('/api/') && !req.url.startsWith('/uploads/')) {
    req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
  }
  next();
});
app.use('/uploads', express.static(UPLOAD_DIR));

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'bimbel_anak_hebat',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
});

// =====================================================================
// UPLOAD CONFIGURATION (MULTER)
// =====================================================================
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(new Error('Format file harus JPG, PNG, WEBP, atau PDF'));
    }
    cb(null, true);
  },
});

// =====================================================================
// HELPERS
// =====================================================================
function sanitizeStr(val, maxLen = 500) {
  if (val === undefined || val === null) return '';
  return String(val).trim().slice(0, maxLen);
}

function parsePagination(query, allowedSort = ['id'], defaultSort = 'id') {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const rawLimit = parseInt(query.limit, 10) || 10;
  const limit = Math.min(100, Math.max(1, rawLimit));
  const offset = (page - 1) * limit;
  const search = sanitizeStr(query.search || '', 120);
  const sortBy = allowedSort.includes(query.sortBy) ? query.sortBy : defaultSort;
  const sortOrder = String(query.sortOrder || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  return { page, limit, offset, search, sortBy, sortOrder };
}

function sendPaginated(res, data, total, page, limit, extra = {}) {
  return res.json({
    success: true,
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    ...extra,
  });
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

async function getSettingsMap() {
  const [rows] = await pool.query('SELECT kunci, nilai FROM pengaturan_sistem');
  const map = {};
  for (const row of rows) {
    map[row.kunci] = row.nilai;
  }
  return map;
}

async function writeLog(user, aksi, detail) {
  try {
    await pool.query(
      'INSERT INTO log_aktivitas (user_id, nama_user, role, aksi, detail) VALUES (?, ?, ?, ?, ?)',
      [user?.id || null, user?.nama || 'System', user?.role || 'system', aksi, detail]
    );
  } catch (err) {
    console.error('Log error:', err.message);
  }
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ success: false, message: 'Sesi tidak valid, silakan login kembali' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Token kedaluwarsa atau tidak valid' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak: Anda tidak memiliki izin untuk fitur ini',
      });
    }
    next();
  };
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// =====================================================================
// HEALTH CHECK
// =====================================================================
app.get(
  '/api/health',
  asyncHandler(async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ success: true, message: 'Server & Database terhubung', timestamp: new Date().toISOString() });
  })
);

// =====================================================================
// AUTH ROUTES
// =====================================================================
app.post(
  '/api/auth/login',
  asyncHandler(async (req, res) => {
    const username = sanitizeStr(req.body.username, 60);
    const password = String(req.body.password || '');

    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username dan password wajib diisi' });
    }

    const [users] = await pool.query('SELECT * FROM users WHERE username = ? LIMIT 1', [username]);
    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Username atau password salah' });
    }

    const user = users[0];
    if (user.status !== 'aktif') {
      return res.status(403).json({ success: false, message: 'Akun Anda sedang dinonaktifkan' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Username atau password salah' });
    }

    let guruId = null;
    if (user.role === 'guru') {
      const [gRows] = await pool.query('SELECT id FROM karyawan_guru WHERE user_id = ? LIMIT 1', [user.id]);
      guruId = gRows[0]?.id || null;
    }

    const payload = {
      id: user.id,
      nama: user.nama,
      username: user.username,
      role: user.role,
      guru_id: guruId,
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    await writeLog(payload, 'LOGIN', `${user.nama} (${user.role}) berhasil login`);

    res.json({
      success: true,
      message: 'Login berhasil',
      data: {
        token,
        user: {
          id: user.id,
          nama: user.nama,
          username: user.username,
          email: user.email,
          role: user.role,
          no_hp: user.no_hp,
          foto: user.foto,
          guru_id: guruId,
        },
      },
    });
  })
);

app.post(
  '/api/auth/register',
  asyncHandler(async (req, res) => {
    const nama = sanitizeStr(req.body.nama, 120);
    const username = sanitizeStr(req.body.username, 60);
    const email = sanitizeStr(req.body.email, 120);
    const no_hp = sanitizeStr(req.body.no_hp, 25);
    const password = String(req.body.password || '');

    if (!nama || !username || password.length < 4) {
      return res.status(400).json({ success: false, message: 'Nama, username, dan password (min 4 karakter) wajib diisi' });
    }

    const [exists] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
    if (exists.length > 0) {
      return res.status(409).json({ success: false, message: 'Username sudah digunakan' });
    }

    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (nama, username, email, password_hash, role, no_hp, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [nama, username, email || null, hash, 'ortu', no_hp || null, 'aktif']
    );

    res.status(201).json({
      success: true,
      message: 'Registrasi akun orang tua berhasil',
      data: { id: result.insertId, nama, username, role: 'ortu' },
    });
  })
);

app.get(
  '/api/auth/profile',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      'SELECT id, nama, username, email, role, no_hp, foto, status, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User tidak ditemukan' });
    }
    const settings = await getSettingsMap();
    res.json({
      success: true,
      data: {
        ...rows[0],
        guru_id: req.user.guru_id,
        menu_sidebar_guru: settings.menu_sidebar_guru ? JSON.parse(settings.menu_sidebar_guru) : {},
      },
    });
  })
);

app.put(
  '/api/auth/profile',
  authMiddleware,
  upload.single('foto'),
  asyncHandler(async (req, res) => {
    const nama = sanitizeStr(req.body.nama, 120);
    const email = sanitizeStr(req.body.email, 120);
    const no_hp = sanitizeStr(req.body.no_hp, 25);
    const password = String(req.body.password || '');

    if (!nama) {
      return res.status(400).json({ success: false, message: 'Nama wajib diisi' });
    }

    const updates = ['nama = ?', 'email = ?', 'no_hp = ?'];
    const params = [nama, email || null, no_hp || null];

    if (req.file) {
      updates.push('foto = ?');
      params.push(`/uploads/${req.file.filename}`);
    }
    if (password.length >= 4) {
      const hash = await bcrypt.hash(password, 10);
      updates.push('password_hash = ?');
      params.push(hash);
    }

    params.push(req.user.id);
    await pool.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);

    const [rows] = await pool.query(
      'SELECT id, nama, username, email, role, no_hp, foto, status FROM users WHERE id = ?',
      [req.user.id]
    );
    res.json({ success: true, message: 'Profil berhasil diperbarui', data: rows[0] });
  })
);

// =====================================================================
// DASHBOARD (ADMIN & OWNER)
// =====================================================================
app.get(
  '/api/dashboard',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const bulan = parseInt(req.query.bulan, 10) || now.getMonth() + 1;
    const tahun = parseInt(req.query.tahun, 10) || now.getFullYear();
    const today = now.toISOString().slice(0, 10);

    const [[siswaStats]] = await pool.query(
      `SELECT 
        COUNT(*) AS total_siswa,
        SUM(CASE WHEN status = 'aktif' THEN 1 ELSE 0 END) AS siswa_aktif
       FROM siswa`
    );

    const [[kelasStats]] = await pool.query(
      "SELECT COUNT(*) AS total_kelas FROM kelas WHERE status = 'aktif'"
    );

    const [[guruStats]] = await pool.query(
      "SELECT COUNT(*) AS total_guru FROM karyawan_guru WHERE status = 'aktif'"
    );

    const [[hadirToday]] = await pool.query(
      "SELECT COUNT(*) AS guru_hadir FROM absensi_guru WHERE tanggal = ? AND status_kehadiran = 'hadir'",
      [today]
    );

    const [[pendapatanRow]] = await pool.query(
      `SELECT COALESCE(SUM(nominal), 0) AS total_pendapatan
       FROM pembayaran
       WHERE status = 'lunas' AND MONTH(tanggal_bayar) = ? AND YEAR(tanggal_bayar) = ?`,
      [bulan, tahun]
    );

    const [[modulJualRow]] = await pool.query(
      `SELECT COALESCE(SUM(total_harga), 0) AS total_modul
       FROM transaksi_modul
       WHERE jenis = 'keluar' AND status_bayar = 'lunas' AND MONTH(tanggal) = ? AND YEAR(tanggal) = ?`,
      [bulan, tahun]
    );

    const [programStats] = await pool.query(
      `SELECT p.id, p.nama_program, p.kategori,
        COUNT(s.id) AS total_anak,
        SUM(CASE WHEN EXISTS (
          SELECT 1 FROM pembayaran pb
          WHERE pb.siswa_id = s.id AND pb.jenis_pembayaran = 'spp'
          AND pb.bulan = ? AND pb.tahun = ? AND pb.status = 'lunas'
        ) THEN 1 ELSE 0 END) AS lunas
       FROM program p
       LEFT JOIN siswa s ON s.program_id = p.id AND s.status = 'aktif'
       WHERE p.status = 'aktif'
       GROUP BY p.id
       ORDER BY total_anak DESC`,
      [bulan, tahun]
    );

    const [targetRows] = await pool.query(
      'SELECT * FROM target_bulanan WHERE bulan = ? AND tahun = ? LIMIT 1',
      [bulan, tahun]
    );

    const [stokMenipis] = await pool.query(
      'SELECT id, kode_modul, nama_modul, stok, stok_minimum FROM modul WHERE stok <= stok_minimum ORDER BY stok ASC LIMIT 5'
    );

    const totalPendapatan = Number(pendapatanRow.total_pendapatan) + Number(modulJualRow.total_modul);

    let ownerFinancial = null;
    if (req.user.role === 'owner') {
      const [[pengeluaranRow]] = await pool.query(
        'SELECT COALESCE(SUM(nominal), 0) AS total_pengeluaran FROM pengeluaran_unit WHERE MONTH(tanggal) = ? AND YEAR(tanggal) = ?',
        [bulan, tahun]
      );
      const [[gajiRow]] = await pool.query(
        "SELECT COALESCE(SUM(gaji_bersih), 0) AS total_gaji FROM register_gaji WHERE status = 'dibayar' AND bulan = ? AND tahun = ?",
        [bulan, tahun]
      );
      const totalPengeluaran = Number(pengeluaranRow.total_pengeluaran);
      const totalGaji = Number(gajiRow.total_gaji);
      const labaBersih = totalPendapatan - totalPengeluaran - totalGaji;
      ownerFinancial = {
        pendapatan_spp_daftar: Number(pendapatanRow.total_pendapatan),
        pendapatan_modul: Number(modulJualRow.total_modul),
        total_pendapatan: totalPendapatan,
        pengeluaran_unit: totalPengeluaran,
        gaji_guru: totalGaji,
        laba_bersih: labaBersih,
      };
    }

    res.json({
      success: true,
      data: {
        periode: { bulan, tahun },
        kpi: {
          siswa_aktif: Number(siswaStats.siswa_aktif || 0),
          total_siswa: Number(siswaStats.total_siswa || 0),
          total_kelas: Number(kelasStats.total_kelas || 0),
          guru_hadir_hari_ini: Number(hadirToday.guru_hadir || 0),
          total_guru: Number(guruStats.total_guru || 0),
          pendapatan_bulan: totalPendapatan,
          laba_bersih: ownerFinancial ? ownerFinancial.laba_bersih : null,
        },
        program_stats: programStats.map((r) => ({
          ...r,
          total_anak: Number(r.total_anak),
          lunas: Number(r.lunas || 0),
          belum: Math.max(0, Number(r.total_anak) - Number(r.lunas || 0)),
        })),
        target: targetRows[0] || { target_pendapatan: 10000000, target_siswa_aktif: 35 },
        stok_menipis: stokMenipis,
        laba_rugi_summary: ownerFinancial,
      },
    });
  })
);

// =====================================================================
// MASTER DATA: SISWA
// =====================================================================
app.get(
  '/api/siswa',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search, sortBy, sortOrder } = parsePagination(
      req.query,
      ['id', 'nis', 'nama_siswa', 'tanggal_mulai', 'tanggal_jatuh_tempo', 'status'],
      'id'
    );
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(s.nama_siswa LIKE ? OR s.nis LIKE ? OR s.nama_ortu LIKE ? OR s.no_hp_ortu LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }
    if (req.query.status) {
      where.push('s.status = ?');
      params.push(req.query.status);
    }
    if (req.query.program_id) {
      where.push('s.program_id = ?');
      params.push(Number(req.query.program_id));
    }
    if (req.query.kelas_id) {
      where.push('s.kelas_id = ?');
      params.push(Number(req.query.kelas_id));
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM siswa s WHERE ${whereSql}`, params);

    const [rows] = await pool.query(
      `SELECT s.*, p.nama_program, p.kategori AS kategori_program, k.nama_kelas
       FROM siswa s
       LEFT JOIN program p ON p.id = s.program_id
       LEFT JOIN kelas k ON k.id = s.kelas_id
       WHERE ${whereSql}
       ORDER BY s.${sortBy} ${sortOrder}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/siswa',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const nama_siswa = sanitizeStr(req.body.nama_siswa, 120);
    const nama_panggilan = sanitizeStr(req.body.nama_panggilan, 60);
    const tanggal_lahir = req.body.tanggal_lahir || null;
    const jenis_kelamin = req.body.jenis_kelamin === 'P' ? 'P' : 'L';
    const program_id = Number(req.body.program_id);
    const kelas_id = req.body.kelas_id ? Number(req.body.kelas_id) : null;
    const ortu_user_id = req.body.ortu_user_id ? Number(req.body.ortu_user_id) : null;
    const nama_ortu = sanitizeStr(req.body.nama_ortu, 120);
    const no_hp_ortu = sanitizeStr(req.body.no_hp_ortu, 25);
    const alamat = sanitizeStr(req.body.alamat, 300);
    const tanggal_mulai = req.body.tanggal_mulai || new Date().toISOString().slice(0, 10);
    const dayFromStart = Math.min(28, Math.max(1, parseInt(tanggal_mulai.split('-')[2], 10) || 10));
    const tanggal_jatuh_tempo = Number(req.body.tanggal_jatuh_tempo) || dayFromStart;
    const status = ['aktif', 'nonaktif', 'cuti', 'lulus'].includes(req.body.status) ? req.body.status : 'aktif';

    if (!nama_siswa || !program_id || !nama_ortu || !no_hp_ortu) {
      return res.status(400).json({ success: false, message: 'Nama siswa, program, nama ortu, dan No HP wajib diisi' });
    }

    const [progRows] = await pool.query('SELECT biaya_spp FROM program WHERE id = ?', [program_id]);
    if (progRows.length === 0) {
      return res.status(400).json({ success: false, message: 'Program tidak ditemukan' });
    }
    const spp_nominal = Number(req.body.spp_nominal) || Number(progRows[0].biaya_spp);

    let kelasInfo = null;
    if (kelas_id) {
      const [[kRow]] = await pool.query(
        `SELECT k.*, COUNT(js.id) AS terisi
         FROM kelas k
         LEFT JOIN jadwal_siswa js ON js.kelas_id = k.id AND js.status = 'aktif'
         WHERE k.id = ?
         GROUP BY k.id`,
        [kelas_id]
      );
      if (!kRow) {
        return res.status(400).json({ success: false, message: 'Kelas tidak ditemukan' });
      }
      if (Number(kRow.terisi) >= Number(kRow.kapasitas_maksimal)) {
        return res.status(400).json({
          success: false,
          message: `Kelas ${kRow.nama_kelas} sudah penuh (${kRow.terisi}/${kRow.kapasitas_maksimal} siswa)`,
        });
      }
      kelasInfo = kRow;
    }

    const [[seq]] = await pool.query('SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM siswa');
    const nis = sanitizeStr(req.body.nis, 40) || `AHE-${new Date().getFullYear()}-${String(seq.nextId).padStart(3, '0')}`;

    const [result] = await pool.query(
      `INSERT INTO siswa
       (nis, nama_siswa, nama_panggilan, tanggal_lahir, jenis_kelamin, program_id, kelas_id, ortu_user_id, nama_ortu, no_hp_ortu, alamat, tanggal_mulai, tanggal_jatuh_tempo, spp_nominal, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nis,
        nama_siswa,
        nama_panggilan || null,
        tanggal_lahir,
        jenis_kelamin,
        program_id,
        kelas_id,
        ortu_user_id,
        nama_ortu,
        no_hp_ortu,
        alamat || null,
        tanggal_mulai,
        tanggal_jatuh_tempo,
        spp_nominal,
        status,
      ]
    );

    if (kelasInfo) {
      await pool.query(
        'INSERT IGNORE INTO jadwal_siswa (siswa_id, kelas_id, hari, jam_mulai, jam_selesai, status) VALUES (?, ?, ?, ?, ?, ?)',
        [result.insertId, kelasInfo.id, kelasInfo.hari, kelasInfo.jam_mulai, kelasInfo.jam_selesai, 'aktif']
      );
    }

    await writeLog(req.user, 'TAMBAH_SISWA', `Menambahkan siswa ${nama_siswa} (${nis})`);
    res.status(201).json({ success: true, message: 'Data siswa berhasil ditambahkan', data: { id: result.insertId, nis } });
  })
);

app.put(
  '/api/siswa/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [existing] = await pool.query('SELECT * FROM siswa WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan' });
    }

    const nama_siswa = sanitizeStr(req.body.nama_siswa, 120);
    const nama_panggilan = sanitizeStr(req.body.nama_panggilan, 60);
    const tanggal_lahir = req.body.tanggal_lahir || null;
    const jenis_kelamin = req.body.jenis_kelamin === 'P' ? 'P' : 'L';
    const program_id = Number(req.body.program_id) || existing[0].program_id;
    const kelas_id = req.body.kelas_id ? Number(req.body.kelas_id) : null;
    const ortu_user_id = req.body.ortu_user_id ? Number(req.body.ortu_user_id) : null;
    const nama_ortu = sanitizeStr(req.body.nama_ortu, 120);
    const no_hp_ortu = sanitizeStr(req.body.no_hp_ortu, 25);
    const alamat = sanitizeStr(req.body.alamat, 300);
    const tanggal_mulai = req.body.tanggal_mulai || existing[0].tanggal_mulai;
    const tanggal_jatuh_tempo = Number(req.body.tanggal_jatuh_tempo) || existing[0].tanggal_jatuh_tempo;
    const spp_nominal = Number(req.body.spp_nominal) || Number(existing[0].spp_nominal);
    const status = ['aktif', 'nonaktif', 'cuti', 'lulus'].includes(req.body.status) ? req.body.status : existing[0].status;

    if (!nama_siswa || !nama_ortu || !no_hp_ortu) {
      return res.status(400).json({ success: false, message: 'Nama siswa, nama ortu, dan No HP wajib diisi' });
    }

    if (kelas_id && kelas_id !== existing[0].kelas_id) {
      const [[kRow]] = await pool.query(
        `SELECT k.*, COUNT(js.id) AS terisi
         FROM kelas k
         LEFT JOIN jadwal_siswa js ON js.kelas_id = k.id AND js.status = 'aktif'
         WHERE k.id = ?
         GROUP BY k.id`,
        [kelas_id]
      );
      if (kRow && Number(kRow.terisi) >= Number(kRow.kapasitas_maksimal)) {
        return res.status(400).json({
          success: false,
          message: `Kelas ${kRow.nama_kelas} sudah penuh (${kRow.terisi}/${kRow.kapasitas_maksimal})`,
        });
      }
    }

    await pool.query(
      `UPDATE siswa SET
        nama_siswa = ?, nama_panggilan = ?, tanggal_lahir = ?, jenis_kelamin = ?,
        program_id = ?, kelas_id = ?, ortu_user_id = ?, nama_ortu = ?, no_hp_ortu = ?,
        alamat = ?, tanggal_mulai = ?, tanggal_jatuh_tempo = ?, spp_nominal = ?, status = ?
       WHERE id = ?`,
      [
        nama_siswa,
        nama_panggilan || null,
        tanggal_lahir,
        jenis_kelamin,
        program_id,
        kelas_id,
        ortu_user_id,
        nama_ortu,
        no_hp_ortu,
        alamat || null,
        tanggal_mulai,
        tanggal_jatuh_tempo,
        spp_nominal,
        status,
        id,
      ]
    );

    if (kelas_id && kelas_id !== existing[0].kelas_id) {
      const [kRows] = await pool.query('SELECT * FROM kelas WHERE id = ?', [kelas_id]);
      if (kRows[0]) {
        await pool.query("UPDATE jadwal_siswa SET status = 'nonaktif' WHERE siswa_id = ?", [id]);
        await pool.query(
          `INSERT INTO jadwal_siswa (siswa_id, kelas_id, hari, jam_mulai, jam_selesai, status)
           VALUES (?, ?, ?, ?, ?, 'aktif')
           ON DUPLICATE KEY UPDATE status = 'aktif', hari = VALUES(hari), jam_mulai = VALUES(jam_mulai), jam_selesai = VALUES(jam_selesai)`,
          [id, kelas_id, kRows[0].hari, kRows[0].jam_mulai, kRows[0].jam_selesai]
        );
      }
    }

    res.json({ success: true, message: 'Data siswa berhasil diperbarui' });
  })
);

app.delete(
  '/api/siswa/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    await pool.query('DELETE FROM siswa WHERE id = ?', [id]);
    res.json({ success: true, message: 'Data siswa berhasil dihapus' });
  })
);

// =====================================================================
// MASTER DATA: KARYAWAN / GURU
// =====================================================================
app.get(
  '/api/guru',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search, sortBy, sortOrder } = parsePagination(
      req.query,
      ['id', 'nip', 'nama', 'skema_gaji', 'tarif_gaji', 'status'],
      'id'
    );
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(g.nama LIKE ? OR g.nip LIKE ? OR g.jabatan LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (req.query.skema_gaji) {
      where.push('g.skema_gaji = ?');
      params.push(req.query.skema_gaji);
    }
    if (req.query.status) {
      where.push('g.status = ?');
      params.push(req.query.status);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM karyawan_guru g WHERE ${whereSql}`, params);

    const [rows] = await pool.query(
      `SELECT g.*, u.username
       FROM karyawan_guru g
       LEFT JOIN users u ON u.id = g.user_id
       WHERE ${whereSql}
       ORDER BY g.${sortBy} ${sortOrder}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/guru',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const nama = sanitizeStr(req.body.nama, 120);
    const jabatan = sanitizeStr(req.body.jabatan, 80) || 'Guru Pengajar';
    const no_hp = sanitizeStr(req.body.no_hp, 25);
    const alamat = sanitizeStr(req.body.alamat, 300);
    const skema_gaji = req.body.skema_gaji === 'harian' ? 'harian' : 'per_pertemuan';
    const tarif_gaji = Number(req.body.tarif_gaji) || 0;
    const tanggal_gabung = req.body.tanggal_gabung || new Date().toISOString().slice(0, 10);
    const status = req.body.status === 'nonaktif' ? 'nonaktif' : 'aktif';
    const username = sanitizeStr(req.body.username, 60);
    const password = String(req.body.password || 'guru123');

    if (!nama || tarif_gaji <= 0) {
      return res.status(400).json({ success: false, message: 'Nama guru dan tarif gaji wajib diisi' });
    }

    let userId = req.body.user_id ? Number(req.body.user_id) : null;
    if (!userId && username) {
      const [uExists] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
      if (uExists.length > 0) {
        return res.status(409).json({ success: false, message: 'Username akun guru sudah digunakan' });
      }
      const hash = await bcrypt.hash(password, 10);
      const [uRes] = await pool.query(
        'INSERT INTO users (nama, username, password_hash, role, no_hp, status) VALUES (?, ?, ?, ?, ?, ?)',
        [nama, username, hash, 'guru', no_hp || null, status]
      );
      userId = uRes.insertId;
    }

    const [[seq]] = await pool.query('SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM karyawan_guru');
    const nip = sanitizeStr(req.body.nip, 40) || `GRU-${String(seq.nextId).padStart(3, '0')}`;

    const [result] = await pool.query(
      `INSERT INTO karyawan_guru (user_id, nip, nama, jabatan, no_hp, alamat, skema_gaji, tarif_gaji, tanggal_gabung, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, nip, nama, jabatan, no_hp || null, alamat || null, skema_gaji, tarif_gaji, tanggal_gabung, status]
    );

    res.status(201).json({ success: true, message: 'Data guru berhasil ditambahkan', data: { id: result.insertId, nip } });
  })
);

app.put(
  '/api/guru/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const nama = sanitizeStr(req.body.nama, 120);
    const jabatan = sanitizeStr(req.body.jabatan, 80);
    const no_hp = sanitizeStr(req.body.no_hp, 25);
    const alamat = sanitizeStr(req.body.alamat, 300);
    const skema_gaji = req.body.skema_gaji === 'harian' ? 'harian' : 'per_pertemuan';
    const tarif_gaji = Number(req.body.tarif_gaji) || 0;
    const tanggal_gabung = req.body.tanggal_gabung || null;
    const status = req.body.status === 'nonaktif' ? 'nonaktif' : 'aktif';

    if (!nama || tarif_gaji <= 0) {
      return res.status(400).json({ success: false, message: 'Nama dan tarif gaji wajib diisi' });
    }

    await pool.query(
      `UPDATE karyawan_guru SET nama = ?, jabatan = ?, no_hp = ?, alamat = ?, skema_gaji = ?, tarif_gaji = ?, tanggal_gabung = ?, status = ?
       WHERE id = ?`,
      [nama, jabatan, no_hp || null, alamat || null, skema_gaji, tarif_gaji, tanggal_gabung, status, id]
    );

    res.json({ success: true, message: 'Data guru berhasil diperbarui' });
  })
);

app.delete(
  '/api/guru/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM karyawan_guru WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Data guru berhasil dihapus' });
  })
);

// =====================================================================
// MASTER DATA: PROGRAM / MATA PELAJARAN & BIAYA
// =====================================================================
app.get(
  '/api/program',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search, sortBy, sortOrder } = parsePagination(
      req.query,
      ['id', 'kode', 'nama_program', 'kategori', 'biaya_spp'],
      'id'
    );
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(nama_program LIKE ? OR kode LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (req.query.kategori) {
      where.push('kategori = ?');
      params.push(req.query.kategori);
    }
    if (req.query.status) {
      where.push('status = ?');
      params.push(req.query.status);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM program WHERE ${whereSql}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM program WHERE ${whereSql} ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/program',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const kode = sanitizeStr(req.body.kode, 30).toUpperCase();
    const nama_program = sanitizeStr(req.body.nama_program, 120);
    const kategori = req.body.kategori === 'bimbel' ? 'bimbel' : 'baca';
    const kapasitas_default = Number(req.body.kapasitas_default) || (kategori === 'baca' ? 5 : 8);
    const biaya_daftar = Number(req.body.biaya_daftar) || 0;
    const biaya_spp = Number(req.body.biaya_spp) || 0;
    const deskripsi = sanitizeStr(req.body.deskripsi, 300);

    if (!kode || !nama_program) {
      return res.status(400).json({ success: false, message: 'Kode dan nama program wajib diisi' });
    }

    const [result] = await pool.query(
      `INSERT INTO program (kode, nama_program, kategori, kapasitas_default, biaya_daftar, biaya_spp, deskripsi, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'aktif')`,
      [kode, nama_program, kategori, kapasitas_default, biaya_daftar, biaya_spp, deskripsi || null]
    );
    res.status(201).json({ success: true, message: 'Program berhasil ditambahkan', data: { id: result.insertId } });
  })
);

app.put(
  '/api/program/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const kode = sanitizeStr(req.body.kode, 30).toUpperCase();
    const nama_program = sanitizeStr(req.body.nama_program, 120);
    const kategori = req.body.kategori === 'bimbel' ? 'bimbel' : 'baca';
    const kapasitas_default = Number(req.body.kapasitas_default) || (kategori === 'baca' ? 5 : 8);
    const biaya_daftar = Number(req.body.biaya_daftar) || 0;
    const biaya_spp = Number(req.body.biaya_spp) || 0;
    const deskripsi = sanitizeStr(req.body.deskripsi, 300);
    const status = req.body.status === 'nonaktif' ? 'nonaktif' : 'aktif';

    await pool.query(
      `UPDATE program SET kode = ?, nama_program = ?, kategori = ?, kapasitas_default = ?, biaya_daftar = ?, biaya_spp = ?, deskripsi = ?, status = ?
       WHERE id = ?`,
      [kode, nama_program, kategori, kapasitas_default, biaya_daftar, biaya_spp, deskripsi || null, status, id]
    );
    res.json({ success: true, message: 'Program berhasil diperbarui' });
  })
);

app.delete(
  '/api/program/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM program WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Program berhasil dihapus' });
  })
);

// =====================================================================
// KELAS & JADWAL SISWA (KAPASITAS: BACA MAX 5, BIMBEL MAX 8)
// =====================================================================
app.get(
  '/api/kelas',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search, sortBy, sortOrder } = parsePagination(
      req.query,
      ['id', 'nama_kelas', 'kategori', 'kapasitas_maksimal'],
      'id'
    );
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(k.nama_kelas LIKE ? OR k.hari LIKE ? OR g.nama LIKE ? OR p.nama_program LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }
    if (req.query.kategori) {
      where.push('k.kategori = ?');
      params.push(req.query.kategori);
    }
    if (req.query.guru_id) {
      where.push('k.guru_id = ?');
      params.push(Number(req.query.guru_id));
    }
    if (req.query.status) {
      where.push('k.status = ?');
      params.push(req.query.status);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM kelas k
       LEFT JOIN karyawan_guru g ON g.id = k.guru_id
       LEFT JOIN program p ON p.id = k.program_id
       WHERE ${whereSql}`,
      params
    );

    const havingClause = req.query.tersedia_saja === 'true' ? 'HAVING terisi < k.kapasitas_maksimal' : '';

    const [rows] = await pool.query(
      `SELECT k.*, p.nama_program, g.nama AS nama_guru,
        COUNT(js.id) AS terisi,
        GREATEST(0, k.kapasitas_maksimal - COUNT(js.id)) AS sisa_kursi
       FROM kelas k
       LEFT JOIN program p ON p.id = k.program_id
       LEFT JOIN karyawan_guru g ON g.id = k.guru_id
       LEFT JOIN jadwal_siswa js ON js.kelas_id = k.id AND js.status = 'aktif'
       WHERE ${whereSql}
       GROUP BY k.id
       ${havingClause}
       ORDER BY k.${sortBy} ${sortOrder}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/kelas',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const nama_kelas = sanitizeStr(req.body.nama_kelas, 100);
    const program_id = Number(req.body.program_id);
    const guru_id = req.body.guru_id ? Number(req.body.guru_id) : null;
    const kategori = req.body.kategori === 'bimbel' ? 'bimbel' : 'baca';
    const kapasitas_maksimal = Number(req.body.kapasitas_maksimal) || (kategori === 'baca' ? 5 : 8);
    const hari = sanitizeStr(req.body.hari, 80);
    const jam_mulai = req.body.jam_mulai;
    const jam_selesai = req.body.jam_selesai;
    const ruangan = sanitizeStr(req.body.ruangan, 50) || 'Ruang A';

    if (!nama_kelas || !program_id || !hari || !jam_mulai || !jam_selesai) {
      return res.status(400).json({ success: false, message: 'Nama kelas, program, hari, dan jam wajib diisi' });
    }

    const [result] = await pool.query(
      `INSERT INTO kelas (nama_kelas, program_id, guru_id, kategori, kapasitas_maksimal, hari, jam_mulai, jam_selesai, ruangan, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'aktif')`,
      [nama_kelas, program_id, guru_id, kategori, kapasitas_maksimal, hari, jam_mulai, jam_selesai, ruangan]
    );
    res.status(201).json({ success: true, message: 'Kelas berhasil ditambahkan', data: { id: result.insertId } });
  })
);

app.put(
  '/api/kelas/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const nama_kelas = sanitizeStr(req.body.nama_kelas, 100);
    const program_id = Number(req.body.program_id);
    const guru_id = req.body.guru_id ? Number(req.body.guru_id) : null;
    const kategori = req.body.kategori === 'bimbel' ? 'bimbel' : 'baca';
    const kapasitas_maksimal = Number(req.body.kapasitas_maksimal) || (kategori === 'baca' ? 5 : 8);
    const hari = sanitizeStr(req.body.hari, 80);
    const jam_mulai = req.body.jam_mulai;
    const jam_selesai = req.body.jam_selesai;
    const ruangan = sanitizeStr(req.body.ruangan, 50) || 'Ruang A';
    const status = req.body.status === 'nonaktif' ? 'nonaktif' : 'aktif';

    await pool.query(
      `UPDATE kelas SET nama_kelas = ?, program_id = ?, guru_id = ?, kategori = ?, kapasitas_maksimal = ?, hari = ?, jam_mulai = ?, jam_selesai = ?, ruangan = ?, status = ?
       WHERE id = ?`,
      [nama_kelas, program_id, guru_id, kategori, kapasitas_maksimal, hari, jam_mulai, jam_selesai, ruangan, status, id]
    );
    res.json({ success: true, message: 'Data kelas berhasil diperbarui' });
  })
);

app.delete(
  '/api/kelas/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM kelas WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Kelas berhasil dihapus' });
  })
);

app.get(
  '/api/jadwal',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search, sortBy, sortOrder } = parsePagination(
      req.query,
      ['id', 'hari', 'jam_mulai'],
      'id'
    );
    const where = ["js.status = 'aktif'"];
    const params = [];

    if (search) {
      where.push('(s.nama_siswa LIKE ? OR k.nama_kelas LIKE ? OR js.hari LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (req.query.kelas_id) {
      where.push('js.kelas_id = ?');
      params.push(Number(req.query.kelas_id));
    }
    if (req.query.kategori) {
      where.push('k.kategori = ?');
      params.push(req.query.kategori);
    }
    if (req.query.hari) {
      where.push('js.hari LIKE ?');
      params.push(`%${req.query.hari}%`);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM jadwal_siswa js
       JOIN siswa s ON s.id = js.siswa_id
       JOIN kelas k ON k.id = js.kelas_id
       WHERE ${whereSql}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT js.*, s.nis, s.nama_siswa, s.nama_panggilan, k.nama_kelas, k.kategori, k.kapasitas_maksimal, k.ruangan, g.nama AS nama_guru
       FROM jadwal_siswa js
       JOIN siswa s ON s.id = js.siswa_id
       JOIN kelas k ON k.id = js.kelas_id
       LEFT JOIN karyawan_guru g ON g.id = k.guru_id
       WHERE ${whereSql}
       ORDER BY js.${sortBy} ${sortOrder}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/jadwal',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const siswa_id = Number(req.body.siswa_id);
    const kelas_id = Number(req.body.kelas_id);

    if (!siswa_id || !kelas_id) {
      return res.status(400).json({ success: false, message: 'Siswa dan kelas wajib dipilih' });
    }

    const [[kRow]] = await pool.query(
      `SELECT k.*, COUNT(js.id) AS terisi
       FROM kelas k
       LEFT JOIN jadwal_siswa js ON js.kelas_id = k.id AND js.status = 'aktif'
       WHERE k.id = ?
       GROUP BY k.id`,
      [kelas_id]
    );
    if (!kRow) {
      return res.status(404).json({ success: false, message: 'Kelas tidak ditemukan' });
    }
    if (Number(kRow.terisi) >= Number(kRow.kapasitas_maksimal)) {
      return res.status(400).json({
        success: false,
        message: `Kelas ${kRow.nama_kelas} penuh (${kRow.terisi}/${kRow.kapasitas_maksimal} kursi). Pilih kelas yang masih memiliki slot kosong.`,
      });
    }

    await pool.query(
      `INSERT INTO jadwal_siswa (siswa_id, kelas_id, hari, jam_mulai, jam_selesai, status)
       VALUES (?, ?, ?, ?, ?, 'aktif')
       ON DUPLICATE KEY UPDATE status = 'aktif', hari = VALUES(hari), jam_mulai = VALUES(jam_mulai), jam_selesai = VALUES(jam_selesai)`,
      [siswa_id, kelas_id, kRow.hari, kRow.jam_mulai, kRow.jam_selesai]
    );
    await pool.query('UPDATE siswa SET kelas_id = ? WHERE id = ?', [kelas_id, siswa_id]);

    res.status(201).json({ success: true, message: 'Siswa berhasil ditempatkan ke jadwal kelas' });
  })
);

app.delete(
  '/api/jadwal/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM jadwal_siswa WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Jadwal siswa berhasil dihapus' });
  })
);

// =====================================================================
// ABSENSI & KEDISIPLINAN GURU (GPS RADIUS REAL-TIME)
// =====================================================================
app.get(
  '/api/absensi-guru',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search, sortBy, sortOrder } = parsePagination(
      req.query,
      ['id', 'tanggal', 'jam_datang', 'status_kedisiplinan'],
      'tanggal'
    );
    const where = ['1=1'];
    const params = [];

    if (req.user.role === 'guru' && req.user.guru_id) {
      where.push('a.guru_id = ?');
      params.push(req.user.guru_id);
    } else if (req.query.guru_id) {
      where.push('a.guru_id = ?');
      params.push(Number(req.query.guru_id));
    }

    if (search) {
      where.push('(g.nama LIKE ? OR g.nip LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (req.query.tanggal) {
      where.push('a.tanggal = ?');
      params.push(req.query.tanggal);
    }
    if (req.query.bulan && req.query.tahun) {
      where.push('MONTH(a.tanggal) = ? AND YEAR(a.tanggal) = ?');
      params.push(Number(req.query.bulan), Number(req.query.tahun));
    }
    if (req.query.status_kedisiplinan) {
      where.push('a.status_kedisiplinan = ?');
      params.push(req.query.status_kedisiplinan);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM absensi_guru a JOIN karyawan_guru g ON g.id = a.guru_id WHERE ${whereSql}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT a.*, g.nama AS nama_guru, g.nip, g.jabatan
       FROM absensi_guru a
       JOIN karyawan_guru g ON g.id = a.guru_id
       WHERE ${whereSql}
       ORDER BY a.${sortBy} ${sortOrder}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.get(
  '/api/absensi-guru/hari-ini',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const guruId = req.user.guru_id || Number(req.query.guru_id);
    const today = new Date().toISOString().slice(0, 10);
    const settings = await getSettingsMap();

    let record = null;
    if (guruId) {
      const [rows] = await pool.query('SELECT * FROM absensi_guru WHERE guru_id = ? AND tanggal = ? LIMIT 1', [
        guruId,
        today,
      ]);
      record = rows[0] || null;
    }

    res.json({
      success: true,
      data: {
        tanggal: today,
        absensi: record,
        config: {
          lokasi_lat: Number(settings.lokasi_lat || -7.651234),
          lokasi_lng: Number(settings.lokasi_lng || 111.331234),
          radius_meter: Number(settings.radius_meter || 150),
          jam_masuk_baku: settings.jam_masuk_baku || '08:00',
          jam_pulang_baku: settings.jam_pulang_baku || '16:00',
          toleransi_terlambat_menit: Number(settings.toleransi_terlambat_menit || 10),
        },
      },
    });
  })
);

app.post(
  '/api/absensi-guru/check-in',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const guruId = req.user.guru_id || Number(req.body.guru_id);
    const lat = Number(req.body.latitude);
    const lng = Number(req.body.longitude);

    if (!guruId) {
      return res.status(400).json({ success: false, message: 'Akun guru tidak terhubung dengan data guru' });
    }
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ success: false, message: 'Koordinat GPS wajib aktif untuk absensi' });
    }

    const settings = await getSettingsMap();
    const targetLat = Number(settings.lokasi_lat || -7.651234);
    const targetLng = Number(settings.lokasi_lng || 111.331234);
    const maxRadius = Number(settings.radius_meter || 150);
    const jarak = haversineMeters(lat, lng, targetLat, targetLng);

    if (jarak > maxRadius) {
      return res.status(400).json({
        success: false,
        message: `Anda berada di luar radius absensi (${jarak} m dari lokasi, maksimal ${maxRadius} m)`,
      });
    }

    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const [existing] = await pool.query('SELECT id FROM absensi_guru WHERE guru_id = ? AND tanggal = ?', [
      guruId,
      today,
    ]);
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'Anda sudah melakukan absensi datang hari ini' });
    }

    const [jamStr, menitStr] = (settings.jam_masuk_baku || '08:00').split(':');
    const toleransi = Number(settings.toleransi_terlambat_menit || 10);
    const batasMs = new Date(now);
    batasMs.setHours(Number(jamStr), Number(menitStr) + toleransi, 0, 0);

    let menitTerlambat = 0;
    let statusKedisiplinan = 'tepat_waktu';
    if (now > batasMs) {
      menitTerlambat = Math.ceil((now - batasMs) / 60000);
      statusKedisiplinan = 'terlambat';
    }

    const jamDatangSql = now.toISOString().slice(0, 19).replace('T', ' ');
    await pool.query(
      `INSERT INTO absensi_guru (guru_id, tanggal, jam_datang, lat_datang, lng_datang, jarak_datang_meter, status_kehadiran, status_kedisiplinan, menit_terlambat, catatan)
       VALUES (?, ?, ?, ?, ?, ?, 'hadir', ?, ?, ?)`,
      [guruId, today, jamDatangSql, lat, lng, jarak, statusKedisiplinan, menitTerlambat, sanitizeStr(req.body.catatan, 200)]
    );

    res.status(201).json({
      success: true,
      message: `Absen datang berhasil (${jarak}m • ${statusKedisiplinan === 'tepat_waktu' ? 'Tepat Waktu' : `Terlambat ${menitTerlambat} menit`})`,
    });
  })
);

app.post(
  '/api/absensi-guru/check-out',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const guruId = req.user.guru_id || Number(req.body.guru_id);
    const lat = Number(req.body.latitude);
    const lng = Number(req.body.longitude);

    if (!guruId || Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ success: false, message: 'Data guru dan koordinat GPS wajib valid' });
    }

    const settings = await getSettingsMap();
    const targetLat = Number(settings.lokasi_lat || -7.651234);
    const targetLng = Number(settings.lokasi_lng || 111.331234);
    const maxRadius = Number(settings.radius_meter || 150);
    const jarak = haversineMeters(lat, lng, targetLat, targetLng);

    if (jarak > maxRadius) {
      return res.status(400).json({
        success: false,
        message: `Anda berada di luar radius absensi (${jarak} m dari lokasi, maksimal ${maxRadius} m)`,
      });
    }

    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const [rows] = await pool.query('SELECT * FROM absensi_guru WHERE guru_id = ? AND tanggal = ?', [guruId, today]);
    if (rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Anda belum melakukan absensi datang hari ini' });
    }
    if (rows[0].jam_pulang) {
      return res.status(400).json({ success: false, message: 'Anda sudah melakukan absensi pulang hari ini' });
    }

    const jamPulangSql = now.toISOString().slice(0, 19).replace('T', ' ');
    await pool.query(
      'UPDATE absensi_guru SET jam_pulang = ?, lat_pulang = ?, lng_pulang = ?, jarak_pulang_meter = ? WHERE id = ?',
      [jamPulangSql, lat, lng, jarak, rows[0].id]
    );

    res.json({ success: true, message: `Absen pulang berhasil dicatat (${jarak}m dari lokasi)` });
  })
);

app.get(
  '/api/absensi-guru/leaderboard',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const bulan = parseInt(req.query.bulan, 10) || now.getMonth() + 1;
    const tahun = parseInt(req.query.tahun, 10) || now.getFullYear();

    const [rows] = await pool.query(
      `SELECT g.id, g.nip, g.nama, g.jabatan,
        COUNT(DISTINCT a.id) AS total_hadir,
        SUM(CASE WHEN a.status_kedisiplinan = 'tepat_waktu' THEN 1 ELSE 0 END) AS tepat_waktu,
        SUM(CASE WHEN a.status_kedisiplinan = 'terlambat' THEN 1 ELSE 0 END) AS terlambat,
        COALESCE(SUM(a.menit_terlambat), 0) AS total_menit_terlambat,
        (SELECT COUNT(*) FROM monitor_harian m WHERE m.guru_id = g.id AND MONTH(m.tanggal) = ? AND YEAR(m.tanggal) = ?) AS total_sesi_mengajar
       FROM karyawan_guru g
       LEFT JOIN absensi_guru a ON a.guru_id = g.id AND MONTH(a.tanggal) = ? AND YEAR(a.tanggal) = ? AND a.status_kehadiran = 'hadir'
       WHERE g.status = 'aktif'
       GROUP BY g.id
       ORDER BY tepat_waktu DESC, total_sesi_mengajar DESC, total_menit_terlambat ASC`,
      [bulan, tahun, bulan, tahun]
    );

    res.json({ success: true, data: rows });
  })
);

// =====================================================================
// PENGAJUAN IZIN GURU & HARI LIBUR
// =====================================================================
app.get(
  '/api/izin',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tanggal_mulai', 'status'], 'id');
    const where = ['1=1'];
    const params = [];

    if (req.user.role === 'guru' && req.user.guru_id) {
      where.push('i.guru_id = ?');
      params.push(req.user.guru_id);
    }
    if (search) {
      where.push('(g.nama LIKE ? OR i.alasan LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (req.query.status) {
      where.push('i.status = ?');
      params.push(req.query.status);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM pengajuan_izin i JOIN karyawan_guru g ON g.id = i.guru_id WHERE ${whereSql}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT i.*, g.nama AS nama_guru, g.nip
       FROM pengajuan_izin i
       JOIN karyawan_guru g ON g.id = i.guru_id
       WHERE ${whereSql}
       ORDER BY i.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/izin',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const guru_id = req.user.role === 'guru' ? req.user.guru_id : Number(req.body.guru_id);
    const tanggal_mulai = req.body.tanggal_mulai;
    const tanggal_selesai = req.body.tanggal_selesai || tanggal_mulai;
    const jenis = ['izin', 'sakit', 'cuti'].includes(req.body.jenis) ? req.body.jenis : 'izin';
    const alasan = sanitizeStr(req.body.alasan, 400);

    if (!guru_id || !tanggal_mulai || !alasan) {
      return res.status(400).json({ success: false, message: 'Guru, tanggal, dan alasan wajib diisi' });
    }

    const [result] = await pool.query(
      'INSERT INTO pengajuan_izin (guru_id, tanggal_mulai, tanggal_selesai, jenis, alasan, status) VALUES (?, ?, ?, ?, ?, ?)',
      [guru_id, tanggal_mulai, tanggal_selesai, jenis, alasan, 'pending']
    );
    res.status(201).json({ success: true, message: 'Pengajuan izin berhasil dikirim', data: { id: result.insertId } });
  })
);

app.put(
  '/api/izin/:id/status',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const status = req.body.status === 'disetujui' ? 'disetujui' : 'ditolak';
    await pool.query('UPDATE pengajuan_izin SET status = ?, disetujui_oleh = ? WHERE id = ?', [
      status,
      req.user.id,
      Number(req.params.id),
    ]);
    res.json({ success: true, message: `Pengajuan izin ${status}` });
  })
);

app.get(
  '/api/hari-libur',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tanggal'], 'tanggal');
    const where = ['1=1'];
    const params = [];
    if (search) {
      where.push('keterangan LIKE ?');
      params.push(`%${search}%`);
    }
    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM hari_libur WHERE ${whereSql}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM hari_libur WHERE ${whereSql} ORDER BY tanggal DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/hari-libur',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const tanggal = req.body.tanggal;
    const keterangan = sanitizeStr(req.body.keterangan, 200);
    if (!tanggal || !keterangan) {
      return res.status(400).json({ success: false, message: 'Tanggal dan keterangan wajib diisi' });
    }
    await pool.query('INSERT INTO hari_libur (tanggal, keterangan) VALUES (?, ?)', [tanggal, keterangan]);
    res.status(201).json({ success: true, message: 'Hari libur ditambahkan' });
  })
);

app.delete(
  '/api/hari-libur/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM hari_libur WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Hari libur dihapus' });
  })
);

// =====================================================================
// MONITOR HARIAN (MATERI & KEHADIRAN SISWA -> TERHUBUNG KE ORTU)
// =====================================================================
app.get(
  '/api/monitor-harian',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tanggal'], 'tanggal');
    const where = ['1=1'];
    const params = [];

    if (req.user.role === 'guru' && req.user.guru_id) {
      where.push('m.guru_id = ?');
      params.push(req.user.guru_id);
    } else if (req.query.guru_id) {
      where.push('m.guru_id = ?');
      params.push(Number(req.query.guru_id));
    }
    if (req.query.kelas_id) {
      where.push('m.kelas_id = ?');
      params.push(Number(req.query.kelas_id));
    }
    if (req.query.tanggal) {
      where.push('m.tanggal = ?');
      params.push(req.query.tanggal);
    }
    if (search) {
      where.push('(m.materi_hari_ini LIKE ? OR k.nama_kelas LIKE ? OR g.nama LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM monitor_harian m
       JOIN kelas k ON k.id = m.kelas_id
       JOIN karyawan_guru g ON g.id = m.guru_id
       WHERE ${whereSql}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT m.*, k.nama_kelas, k.kategori, g.nama AS nama_guru,
        (SELECT COUNT(*) FROM absensi_siswa a WHERE a.monitor_id = m.id AND a.status = 'hadir') AS jumlah_hadir,
        (SELECT COUNT(*) FROM absensi_siswa a WHERE a.monitor_id = m.id) AS total_dicatat
       FROM monitor_harian m
       JOIN kelas k ON k.id = m.kelas_id
       JOIN karyawan_guru g ON g.id = m.guru_id
       WHERE ${whereSql}
       ORDER BY m.tanggal DESC, m.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.get(
  '/api/monitor-harian/:id',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [sessions] = await pool.query(
      `SELECT m.*, k.nama_kelas, g.nama AS nama_guru
       FROM monitor_harian m
       JOIN kelas k ON k.id = m.kelas_id
       JOIN karyawan_guru g ON g.id = m.guru_id
       WHERE m.id = ?`,
      [id]
    );
    if (sessions.length === 0) {
      return res.status(404).json({ success: false, message: 'Sesi monitor tidak ditemukan' });
    }
    const [detail] = await pool.query(
      `SELECT a.*, s.nama_siswa, s.nis
       FROM absensi_siswa a
       JOIN siswa s ON s.id = a.siswa_id
       WHERE a.monitor_id = ?
       ORDER BY s.nama_siswa ASC`,
      [id]
    );
    res.json({ success: true, data: { ...sessions[0], siswa_list: detail } });
  })
);

app.post(
  '/api/monitor-harian',
  authMiddleware,
  requireRole('owner', 'admin', 'guru'),
  asyncHandler(async (req, res) => {
    const tanggal = req.body.tanggal || new Date().toISOString().slice(0, 10);
    const kelas_id = Number(req.body.kelas_id);
    const guru_id = req.user.role === 'guru' && req.user.guru_id ? req.user.guru_id : Number(req.body.guru_id);
    const materi_hari_ini = sanitizeStr(req.body.materi_hari_ini, 255);
    const catatan_kelas = sanitizeStr(req.body.catatan_kelas, 500);
    const siswa_absensi = Array.isArray(req.body.siswa_absensi) ? req.body.siswa_absensi : [];

    if (!kelas_id || !guru_id || !materi_hari_ini) {
      return res.status(400).json({ success: false, message: 'Kelas, guru, dan materi hari ini wajib diisi' });
    }

    const [result] = await pool.query(
      'INSERT INTO monitor_harian (tanggal, kelas_id, guru_id, materi_hari_ini, catatan_kelas) VALUES (?, ?, ?, ?, ?)',
      [tanggal, kelas_id, guru_id, materi_hari_ini, catatan_kelas || null]
    );
    const monitorId = result.insertId;

    for (const item of siswa_absensi) {
      const siswaId = Number(item.siswa_id);
      if (!siswaId) continue;
      const st = ['hadir', 'izin', 'sakit', 'alfa'].includes(item.status) ? item.status : 'hadir';
      await pool.query(
        `INSERT INTO absensi_siswa (monitor_id, siswa_id, tanggal, status, materi_individu, catatan_guru)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          monitorId,
          siswaId,
          tanggal,
          st,
          sanitizeStr(item.materi_individu, 255) || materi_hari_ini,
          sanitizeStr(item.catatan_guru, 300) || null,
        ]
      );
    }

    res.status(201).json({ success: true, message: 'Monitor harian & absensi siswa berhasil disimpan', data: { id: monitorId } });
  })
);

app.delete(
  '/api/monitor-harian/:id',
  authMiddleware,
  requireRole('owner', 'admin', 'guru'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM monitor_harian WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Sesi monitor harian dihapus' });
  })
);

// =====================================================================
// KRITERIA PERKEMBANGAN & LAPORAN PERKEMBANGAN BELAJAR SISWA
// =====================================================================
function normalizeDetailNilai(row) {
  if (row.detail_nilai) {
    try {
      const parsed = typeof row.detail_nilai === 'string' ? JSON.parse(row.detail_nilai) : row.detail_nilai;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { ...row, detail_nilai: parsed };
      }
    } catch {
      // Fallback to legacy columns below
    }
  }
  return {
    ...row,
    detail_nilai: [
      { kriteria: 'Kelancaran Membaca / Berhitung', nilai: Number(row.nilai_membaca || 4) },
      { kriteria: 'Pemahaman Materi', nilai: Number(row.nilai_pemahaman || 4) },
      { kriteria: 'Konsentrasi Belajar', nilai: Number(row.nilai_konsentrasi || 4) },
      { kriteria: 'Kemandirian', nilai: Number(row.nilai_kemandirian || 4) },
      { kriteria: 'Sikap & Antusiasme', nilai: Number(row.nilai_sikap || 5) },
    ],
  };
}

app.get(
  '/api/kriteria-perkembangan',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['urutan', 'id'], 'urutan');
    const where = ['1=1'];
    const params = [];

    if (req.query.program_id) {
      where.push('kp.program_id = ?');
      params.push(Number(req.query.program_id));
    }
    if (req.query.status) {
      where.push('kp.status = ?');
      params.push(req.query.status);
    }
    if (search) {
      where.push('(kp.nama_kriteria LIKE ? OR p.nama_program LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM kriteria_perkembangan kp JOIN program p ON p.id = kp.program_id WHERE ${whereSql}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT kp.*, p.nama_program, p.kategori
       FROM kriteria_perkembangan kp
       JOIN program p ON p.id = kp.program_id
       WHERE ${whereSql}
       ORDER BY kp.program_id ASC, kp.urutan ASC, kp.id ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/kriteria-perkembangan',
  authMiddleware,
  requireRole('owner', 'admin', 'guru'),
  asyncHandler(async (req, res) => {
    const program_id = Number(req.body.program_id);
    const nama_kriteria = sanitizeStr(req.body.nama_kriteria, 120);
    const urutan = Math.max(1, Number(req.body.urutan) || 1);

    if (!program_id || !nama_kriteria) {
      return res.status(400).json({ success: false, message: 'Program dan nama kriteria wajib diisi' });
    }

    const [result] = await pool.query(
      "INSERT INTO kriteria_perkembangan (program_id, nama_kriteria, urutan, status) VALUES (?, ?, ?, 'aktif')",
      [program_id, nama_kriteria, urutan]
    );
    res.status(201).json({ success: true, message: 'Kriteria ditambahkan', data: { id: result.insertId } });
  })
);

app.post(
  '/api/kriteria-perkembangan/batch',
  authMiddleware,
  requireRole('owner', 'admin', 'guru'),
  asyncHandler(async (req, res) => {
    const program_id = Number(req.body.program_id);
    const items = Array.isArray(req.body.items) ? req.body.items : [];

    if (!program_id) {
      return res.status(400).json({ success: false, message: 'Program wajib dipilih' });
    }

    await pool.query('DELETE FROM kriteria_perkembangan WHERE program_id = ?', [program_id]);
    let idx = 1;
    for (const item of items) {
      const nama = sanitizeStr(typeof item === 'string' ? item : item?.nama_kriteria, 120);
      if (!nama) continue;
      await pool.query(
        "INSERT INTO kriteria_perkembangan (program_id, nama_kriteria, urutan, status) VALUES (?, ?, ?, 'aktif')",
        [program_id, nama, idx]
      );
      idx += 1;
    }

    res.json({ success: true, message: 'Kriteria program berhasil diperbarui' });
  })
);

app.put(
  '/api/kriteria-perkembangan/:id',
  authMiddleware,
  requireRole('owner', 'admin', 'guru'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const nama_kriteria = sanitizeStr(req.body.nama_kriteria, 120);
    const urutan = Math.max(1, Number(req.body.urutan) || 1);
    const status = req.body.status === 'nonaktif' ? 'nonaktif' : 'aktif';
    await pool.query('UPDATE kriteria_perkembangan SET nama_kriteria = ?, urutan = ?, status = ? WHERE id = ?', [
      nama_kriteria,
      urutan,
      status,
      id,
    ]);
    res.json({ success: true, message: 'Kriteria diperbarui' });
  })
);

app.delete(
  '/api/kriteria-perkembangan/:id',
  authMiddleware,
  requireRole('owner', 'admin', 'guru'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM kriteria_perkembangan WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Kriteria dihapus' });
  })
);

app.get(
  '/api/perkembangan',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tahun', 'bulan'], 'id');
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(s.nama_siswa LIKE ? OR r.capaian_level LIKE ? OR g.nama LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (req.query.bulan) {
      where.push('r.bulan = ?');
      params.push(Number(req.query.bulan));
    }
    if (req.query.tahun) {
      where.push('r.tahun = ?');
      params.push(Number(req.query.tahun));
    }
    if (req.query.siswa_id) {
      where.push('r.siswa_id = ?');
      params.push(Number(req.query.siswa_id));
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM laporan_perkembangan r
       JOIN siswa s ON s.id = r.siswa_id
       JOIN karyawan_guru g ON g.id = r.guru_id
       WHERE ${whereSql}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT r.*, s.nis, s.nama_siswa, s.nama_panggilan, s.no_hp_ortu, s.nama_ortu, s.program_id,
        p.nama_program, k.nama_kelas, g.nama AS nama_guru,
        (SELECT COUNT(*) FROM absensi_siswa a WHERE a.siswa_id = r.siswa_id AND a.status = 'hadir' AND MONTH(a.tanggal) = r.bulan AND YEAR(a.tanggal) = r.tahun) AS hadir_bulan_ini
       FROM laporan_perkembangan r
       JOIN siswa s ON s.id = r.siswa_id
       LEFT JOIN program p ON p.id = s.program_id
       LEFT JOIN kelas k ON k.id = s.kelas_id
       JOIN karyawan_guru g ON g.id = r.guru_id
       WHERE ${whereSql}
       ORDER BY r.tahun DESC, r.bulan DESC, r.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows.map(normalizeDetailNilai), countRow.total, page, limit);
  })
);

app.post(
  '/api/perkembangan',
  authMiddleware,
  requireRole('owner', 'admin', 'guru'),
  asyncHandler(async (req, res) => {
    const siswa_id = Number(req.body.siswa_id);
    const guru_id = req.user.role === 'guru' && req.user.guru_id ? req.user.guru_id : Number(req.body.guru_id);
    const bulan = Number(req.body.bulan);
    const tahun = Number(req.body.tahun);
    const capaian_level = sanitizeStr(req.body.capaian_level, 150);
    const rawDetail = Array.isArray(req.body.detail_nilai) ? req.body.detail_nilai : [];
    const detail_nilai = rawDetail
      .map((it) => ({
        kriteria: sanitizeStr(it.kriteria, 120),
        nilai: Math.min(5, Math.max(1, Number(it.nilai) || 4)),
      }))
      .filter((it) => it.kriteria);

    const nilai_membaca = detail_nilai[0]?.nilai || Math.min(5, Math.max(1, Number(req.body.nilai_membaca) || 4));
    const nilai_pemahaman = detail_nilai[1]?.nilai || Math.min(5, Math.max(1, Number(req.body.nilai_pemahaman) || 4));
    const nilai_konsentrasi = detail_nilai[2]?.nilai || Math.min(5, Math.max(1, Number(req.body.nilai_konsentrasi) || 4));
    const nilai_kemandirian = detail_nilai[3]?.nilai || Math.min(5, Math.max(1, Number(req.body.nilai_kemandirian) || 4));
    const nilai_sikap = detail_nilai[4]?.nilai || Math.min(5, Math.max(1, Number(req.body.nilai_sikap) || 5));
    const detailJson = detail_nilai.length > 0 ? JSON.stringify(detail_nilai) : null;
    const catatan_perkembangan = sanitizeStr(req.body.catatan_perkembangan, 1000);
    const rekomendasi_ortu = sanitizeStr(req.body.rekomendasi_ortu, 500);

    if (!siswa_id || !guru_id || !bulan || !tahun || !capaian_level || !catatan_perkembangan) {
      return res.status(400).json({ success: false, message: 'Semua data laporan perkembangan wajib diisi' });
    }

    await pool.query(
      `INSERT INTO laporan_perkembangan
       (siswa_id, guru_id, bulan, tahun, capaian_level, nilai_membaca, nilai_pemahaman, nilai_konsentrasi, nilai_kemandirian, nilai_sikap, detail_nilai, catatan_perkembangan, rekomendasi_ortu)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
       guru_id = VALUES(guru_id), capaian_level = VALUES(capaian_level),
       nilai_membaca = VALUES(nilai_membaca), nilai_pemahaman = VALUES(nilai_pemahaman),
       nilai_konsentrasi = VALUES(nilai_konsentrasi), nilai_kemandirian = VALUES(nilai_kemandirian),
       nilai_sikap = VALUES(nilai_sikap), detail_nilai = VALUES(detail_nilai),
       catatan_perkembangan = VALUES(catatan_perkembangan),
       rekomendasi_ortu = VALUES(rekomendasi_ortu)`,
      [
        siswa_id,
        guru_id,
        bulan,
        tahun,
        capaian_level,
        nilai_membaca,
        nilai_pemahaman,
        nilai_konsentrasi,
        nilai_kemandirian,
        nilai_sikap,
        detailJson,
        catatan_perkembangan,
        rekomendasi_ortu || null,
      ]
    );

    res.status(201).json({ success: true, message: 'Laporan perkembangan bulanan berhasil disimpan' });
  })
);

app.delete(
  '/api/perkembangan/:id',
  authMiddleware,
  requireRole('owner', 'admin', 'guru'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM laporan_perkembangan WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Laporan perkembangan dihapus' });
  })
);

// =====================================================================
// KEUANGAN: PEMBAYARAN & KUITANSI DIGITAL + JATUH TEMPO SPP
// =====================================================================
app.get(
  '/api/pembayaran',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tanggal_bayar', 'nominal'], 'tanggal_bayar');
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(pb.no_kuitansi LIKE ? OR s.nama_siswa LIKE ? OR s.nis LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (req.query.bulan) {
      where.push('pb.bulan = ?');
      params.push(Number(req.query.bulan));
    }
    if (req.query.tahun) {
      where.push('pb.tahun = ?');
      params.push(Number(req.query.tahun));
    }
    if (req.query.jenis_pembayaran) {
      where.push('pb.jenis_pembayaran = ?');
      params.push(req.query.jenis_pembayaran);
    }
    if (req.query.metode) {
      where.push('pb.metode = ?');
      params.push(req.query.metode);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM pembayaran pb JOIN siswa s ON s.id = pb.siswa_id WHERE ${whereSql}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT pb.*, s.nis, s.nama_siswa, s.nama_panggilan, s.nama_ortu, s.no_hp_ortu, p.nama_program
       FROM pembayaran pb
       JOIN siswa s ON s.id = pb.siswa_id
       LEFT JOIN program p ON p.id = s.program_id
       WHERE ${whereSql}
       ORDER BY pb.tanggal_bayar DESC, pb.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/pembayaran',
  authMiddleware,
  requireRole('owner', 'admin'),
  upload.single('bukti_bayar'),
  asyncHandler(async (req, res) => {
    const siswa_id = Number(req.body.siswa_id);
    const jenis_pembayaran = ['spp', 'paket_spp', 'pendaftaran', 'modul', 'lainnya'].includes(req.body.jenis_pembayaran)
      ? req.body.jenis_pembayaran
      : 'spp';
    const bulan = req.body.bulan ? Number(req.body.bulan) : new Date().getMonth() + 1;
    const tahun = req.body.tahun ? Number(req.body.tahun) : new Date().getFullYear();
    const nominal = Number(req.body.nominal) || 0;
    const metode = ['tunai', 'transfer', 'qris'].includes(req.body.metode) ? req.body.metode : 'transfer';
    const tanggal_bayar = req.body.tanggal_bayar || new Date().toISOString().slice(0, 10);
    const keterangan = sanitizeStr(req.body.keterangan, 300);
    const bukti_bayar = req.file ? `/uploads/${req.file.filename}` : null;

    if (!siswa_id || nominal <= 0) {
      return res.status(400).json({ success: false, message: 'Siswa dan nominal pembayaran wajib valid' });
    }

    const [[seq]] = await pool.query('SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM pembayaran');
    const ym = `${tahun}${String(bulan).padStart(2, '0')}`;
    const no_kuitansi = `KWT-${ym}-${String(seq.nextId).padStart(4, '0')}`;

    const [result] = await pool.query(
      `INSERT INTO pembayaran
       (no_kuitansi, siswa_id, jenis_pembayaran, bulan, tahun, nominal, metode, tanggal_bayar, bukti_bayar, keterangan, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'lunas', ?)`,
      [no_kuitansi, siswa_id, jenis_pembayaran, bulan, tahun, nominal, metode, tanggal_bayar, bukti_bayar, keterangan || null, req.user.id]
    );

    await writeLog(req.user, 'PEMBAYARAN', `Mencatat pembayaran ${no_kuitansi} sebesar Rp ${nominal}`);
    res.status(201).json({
      success: true,
      message: 'Pembayaran tercatat & kuitansi digital siap dikirim',
      data: { id: result.insertId, no_kuitansi },
    });
  })
);

app.delete(
  '/api/pembayaran/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM pembayaran WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Data pembayaran dihapus' });
  })
);

app.get(
  '/api/jatuh-tempo',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const bulan = parseInt(req.query.bulan, 10) || now.getMonth() + 1;
    const tahun = parseInt(req.query.tahun, 10) || now.getFullYear();
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tanggal_jatuh_tempo', 'nama_siswa'], 'tanggal_jatuh_tempo');
    const filterStatus = req.query.status || 'belum_lunas';
    const periodeDate = `${tahun}-${String(bulan).padStart(2, '0')}-15`;

    const where = ["s.status = 'aktif'"];
    const params = [bulan, tahun, periodeDate, periodeDate];

    if (search) {
      where.push('(s.nama_siswa LIKE ? OR s.nama_ortu LIKE ? OR s.nis LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    if (filterStatus === 'belum_lunas') {
      where.push("(pb.id IS NULL AND (lp.id IS NULL OR lp.status = 'aktif_cicilan'))");
    } else if (filterStatus === 'lunas') {
      where.push("(pb.id IS NOT NULL OR lp.status = 'lunas')");
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM siswa s
       LEFT JOIN pembayaran pb ON pb.siswa_id = s.id AND pb.jenis_pembayaran = 'spp' AND pb.bulan = ? AND pb.tahun = ? AND pb.status = 'lunas'
       LEFT JOIN langganan_paket_siswa lp ON lp.siswa_id = s.id AND lp.status IN ('lunas', 'aktif_cicilan') AND ? BETWEEN DATE_FORMAT(lp.tanggal_mulai, '%Y-%m-01') AND LAST_DAY(lp.tanggal_selesai)
       WHERE ${whereSql}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT s.id, s.nis, s.nama_siswa, s.nama_panggilan, s.nama_ortu, s.no_hp_ortu,
        s.tanggal_mulai, s.tanggal_jatuh_tempo, s.spp_nominal,
        p.nama_program, k.nama_kelas,
        pb.id AS pembayaran_id, pb.no_kuitansi, pb.tanggal_bayar, pb.nominal AS nominal_terbayar,
        lp.id AS langganan_paket_id, lp.nama_paket, lp.status AS status_paket, lp.sisa_tagihan AS sisa_cicilan_paket
       FROM siswa s
       LEFT JOIN program p ON p.id = s.program_id
       LEFT JOIN kelas k ON k.id = s.kelas_id
       LEFT JOIN pembayaran pb ON pb.siswa_id = s.id AND pb.jenis_pembayaran = 'spp' AND pb.bulan = ? AND pb.tahun = ? AND pb.status = 'lunas'
       LEFT JOIN langganan_paket_siswa lp ON lp.siswa_id = s.id AND lp.status IN ('lunas', 'aktif_cicilan') AND ? BETWEEN DATE_FORMAT(lp.tanggal_mulai, '%Y-%m-01') AND LAST_DAY(lp.tanggal_selesai)
       WHERE ${whereSql}
       ORDER BY s.tanggal_jatuh_tempo ASC, s.nama_siswa ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const todayDay = now.getDate();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    const enriched = rows.map((r) => {
      const isPaid = Boolean(r.pembayaran_id) || r.status_paket === 'lunas';
      const isInstallment = !isPaid && r.status_paket === 'aktif_cicilan';
      const isOverdue =
        !isPaid &&
        (tahun < currentYear ||
          (tahun === currentYear && bulan < currentMonth) ||
          (tahun === currentYear && bulan === currentMonth && todayDay > Number(r.tanggal_jatuh_tempo)));
      return {
        ...r,
        no_kuitansi: r.no_kuitansi || (r.status_paket === 'lunas' ? `${r.nama_paket} (Lunas)` : null),
        status_spp: isPaid ? 'lunas' : isInstallment ? 'cicilan' : isOverdue ? 'terlambat' : 'belum_bayar',
      };
    });

    sendPaginated(res, enriched, countRow.total, page, limit);
  })
);

// =====================================================================
// KEUANGAN: PAKET SPP & CICILAN SISWA
// =====================================================================
app.get(
  '/api/paket-spp',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'durasi_bulan', 'total_paket_baru'], 'durasi_bulan');
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(nama_paket LIKE ? OR badge LIKE ? OR keterangan LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (req.query.status) {
      where.push('status = ?');
      params.push(req.query.status);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM paket_spp WHERE ${whereSql}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM paket_spp WHERE ${whereSql} ORDER BY durasi_bulan ASC, id ASC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/paket-spp',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const nama_paket = sanitizeStr(req.body.nama_paket, 100);
    const badge = sanitizeStr(req.body.badge, 60);
    const durasi_bulan = Math.max(1, Number(req.body.durasi_bulan) || 1);
    const spp_normal_per_bulan = Number(req.body.spp_normal_per_bulan) || 150000;
    const diskon_spp_persen = Math.max(0, Number(req.body.diskon_spp_persen) || 0);
    const harga_spp_paket = Number(req.body.harga_spp_paket) || 0;
    const biaya_pendaftaran_default = Number(req.body.biaya_pendaftaran_default) || 0;
    const total_paket_baru = Number(req.body.total_paket_baru) || harga_spp_paket + biaya_pendaftaran_default;
    const maks_cicilan = Math.max(1, Number(req.body.maks_cicilan) || 1);
    const rencana_cicilan_default = sanitizeStr(req.body.rencana_cicilan_default, 255);
    const keterangan = sanitizeStr(req.body.keterangan, 400);

    if (!nama_paket || harga_spp_paket <= 0) {
      return res.status(400).json({ success: false, message: 'Nama paket dan harga SPP paket wajib diisi' });
    }

    const [result] = await pool.query(
      `INSERT INTO paket_spp
       (nama_paket, badge, durasi_bulan, spp_normal_per_bulan, diskon_spp_persen, harga_spp_paket, biaya_pendaftaran_default, total_paket_baru, maks_cicilan, rencana_cicilan_default, keterangan, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'aktif')`,
      [
        nama_paket,
        badge || null,
        durasi_bulan,
        spp_normal_per_bulan,
        diskon_spp_persen,
        harga_spp_paket,
        biaya_pendaftaran_default,
        total_paket_baru,
        maks_cicilan,
        rencana_cicilan_default || null,
        keterangan || null,
      ]
    );
    res.status(201).json({ success: true, message: 'Paket SPP berhasil ditambahkan', data: { id: result.insertId } });
  })
);

app.put(
  '/api/paket-spp/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const nama_paket = sanitizeStr(req.body.nama_paket, 100);
    const badge = sanitizeStr(req.body.badge, 60);
    const durasi_bulan = Math.max(1, Number(req.body.durasi_bulan) || 1);
    const spp_normal_per_bulan = Number(req.body.spp_normal_per_bulan) || 150000;
    const diskon_spp_persen = Math.max(0, Number(req.body.diskon_spp_persen) || 0);
    const harga_spp_paket = Number(req.body.harga_spp_paket) || 0;
    const biaya_pendaftaran_default = Number(req.body.biaya_pendaftaran_default) || 0;
    const total_paket_baru = Number(req.body.total_paket_baru) || harga_spp_paket + biaya_pendaftaran_default;
    const maks_cicilan = Math.max(1, Number(req.body.maks_cicilan) || 1);
    const rencana_cicilan_default = sanitizeStr(req.body.rencana_cicilan_default, 255);
    const keterangan = sanitizeStr(req.body.keterangan, 400);
    const status = req.body.status === 'nonaktif' ? 'nonaktif' : 'aktif';

    await pool.query(
      `UPDATE paket_spp SET
        nama_paket = ?, badge = ?, durasi_bulan = ?, spp_normal_per_bulan = ?, diskon_spp_persen = ?,
        harga_spp_paket = ?, biaya_pendaftaran_default = ?, total_paket_baru = ?, maks_cicilan = ?,
        rencana_cicilan_default = ?, keterangan = ?, status = ?
       WHERE id = ?`,
      [
        nama_paket,
        badge || null,
        durasi_bulan,
        spp_normal_per_bulan,
        diskon_spp_persen,
        harga_spp_paket,
        biaya_pendaftaran_default,
        total_paket_baru,
        maks_cicilan,
        rencana_cicilan_default || null,
        keterangan || null,
        status,
        id,
      ]
    );
    res.json({ success: true, message: 'Paket SPP diperbarui' });
  })
);

app.delete(
  '/api/paket-spp/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM paket_spp WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Paket SPP dihapus' });
  })
);

app.get(
  '/api/langganan-paket',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tanggal_mulai', 'status'], 'id');
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(s.nama_siswa LIKE ? OR s.nis LIKE ? OR lp.nama_paket LIKE ? OR s.nama_ortu LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }
    if (req.query.status) {
      where.push('lp.status = ?');
      params.push(req.query.status);
    }
    if (req.query.siswa_id) {
      where.push('lp.siswa_id = ?');
      params.push(Number(req.query.siswa_id));
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM langganan_paket_siswa lp JOIN siswa s ON s.id = lp.siswa_id WHERE ${whereSql}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT lp.*, s.nis, s.nama_siswa, s.nama_ortu, s.no_hp_ortu, p.nama_program
       FROM langganan_paket_siswa lp
       JOIN siswa s ON s.id = lp.siswa_id
       LEFT JOIN program p ON p.id = s.program_id
       WHERE ${whereSql}
       ORDER BY lp.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/langganan-paket',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const siswa_id = Number(req.body.siswa_id);
    const paket_id = Number(req.body.paket_id);
    const tanggal_mulai = req.body.tanggal_mulai || new Date().toISOString().slice(0, 10);
    const termasuk_pendaftaran = req.body.termasuk_pendaftaran === true || req.body.termasuk_pendaftaran === 1 || req.body.termasuk_pendaftaran === 'true';
    const bayar_awal = Math.max(0, Number(req.body.bayar_awal) || 0);
    const metode = ['tunai', 'transfer', 'qris'].includes(req.body.metode) ? req.body.metode : 'transfer';
    const catatan = sanitizeStr(req.body.catatan, 300);

    if (!siswa_id || !paket_id) {
      return res.status(400).json({ success: false, message: 'Siswa dan paket SPP wajib dipilih' });
    }

    const [pRows] = await pool.query('SELECT * FROM paket_spp WHERE id = ?', [paket_id]);
    if (pRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Paket SPP tidak ditemukan' });
    }
    const paket = pRows[0];

    const startD = new Date(tanggal_mulai);
    const endD = new Date(startD);
    endD.setMonth(endD.getMonth() + Number(paket.durasi_bulan));
    endD.setDate(endD.getDate() - 1);
    const tanggal_selesai = endD.toISOString().slice(0, 10);

    const biaya_pendaftaran = termasuk_pendaftaran ? Number(paket.biaya_pendaftaran_default) : 0;
    const harga_spp_paket = Number(paket.harga_spp_paket);
    const total_tagihan = harga_spp_paket + biaya_pendaftaran;
    const total_terbayar = Math.min(total_tagihan, bayar_awal);
    const sisa_tagihan = Math.max(0, total_tagihan - total_terbayar);
    const status = sisa_tagihan <= 0 ? 'lunas' : 'aktif_cicilan';
    const cicilan_ke_terakhir = total_terbayar > 0 ? 1 : 0;

    const [resInsert] = await pool.query(
      `INSERT INTO langganan_paket_siswa
       (siswa_id, paket_id, nama_paket, durasi_bulan, tanggal_mulai, tanggal_selesai, termasuk_pendaftaran, biaya_pendaftaran, harga_spp_paket, total_tagihan, total_terbayar, sisa_tagihan, maks_cicilan, cicilan_ke_terakhir, rencana_cicilan, status, catatan)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        siswa_id,
        paket_id,
        paket.nama_paket,
        paket.durasi_bulan,
        tanggal_mulai,
        tanggal_selesai,
        termasuk_pendaftaran ? 1 : 0,
        biaya_pendaftaran,
        harga_spp_paket,
        total_tagihan,
        total_terbayar,
        sisa_tagihan,
        paket.maks_cicilan,
        cicilan_ke_terakhir,
        paket.rencana_cicilan_default || null,
        status,
        catatan || null,
      ]
    );

    const langgananId = resInsert.insertId;
    let kuitansiData = null;

    if (total_terbayar > 0) {
      const m = startD.getMonth() + 1;
      const y = startD.getFullYear();
      const [[seq]] = await pool.query('SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM pembayaran');
      const no_kuitansi = `KWT-${y}${String(m).padStart(2, '0')}-${String(seq.nextId).padStart(4, '0')}`;
      const ket =
        sisa_tagihan <= 0
          ? `Pelunasan ${paket.nama_paket}`
          : `Cicilan ke-1 ${paket.nama_paket} (Sisa Rp ${sisa_tagihan.toLocaleString('id-ID')})`;

      await pool.query(
        `INSERT INTO pembayaran
         (no_kuitansi, siswa_id, langganan_paket_id, cicilan_ke, jenis_pembayaran, bulan, tahun, nominal, metode, tanggal_bayar, keterangan, status, created_by)
         VALUES (?, ?, ?, 1, 'paket_spp', ?, ?, ?, ?, ?, ?, 'lunas', ?)`,
        [no_kuitansi, siswa_id, langgananId, m, y, total_terbayar, metode, tanggal_mulai, ket, req.user.id]
      );
      kuitansiData = { no_kuitansi };
    }

    res.status(201).json({
      success: true,
      message: 'Paket SPP siswa berhasil dibuat',
      data: { id: langgananId, ...kuitansiData },
    });
  })
);

app.post(
  '/api/langganan-paket/:id/bayar',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const nominal = Number(req.body.nominal) || 0;
    const metode = ['tunai', 'transfer', 'qris'].includes(req.body.metode) ? req.body.metode : 'transfer';
    const tanggal_bayar = req.body.tanggal_bayar || new Date().toISOString().slice(0, 10);

    if (nominal <= 0) {
      return res.status(400).json({ success: false, message: 'Nominal cicilan wajib lebih dari 0' });
    }

    const [rows] = await pool.query(
      `SELECT lp.*, s.nama_siswa, s.nama_ortu, s.no_hp_ortu, p.nama_program
       FROM langganan_paket_siswa lp
       JOIN siswa s ON s.id = lp.siswa_id
       LEFT JOIN program p ON p.id = s.program_id
       WHERE lp.id = ?`,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Langganan paket tidak ditemukan' });
    }
    const lp = rows[0];
    if (lp.status === 'lunas' || Number(lp.sisa_tagihan) <= 0) {
      return res.status(400).json({ success: false, message: 'Tagihan paket ini sudah lunas' });
    }

    const bayarActual = Math.min(Number(lp.sisa_tagihan), nominal);
    const newTerbayar = Number(lp.total_terbayar) + bayarActual;
    const newSisa = Math.max(0, Number(lp.total_tagihan) - newTerbayar);
    const cicilanKe = Number(lp.cicilan_ke_terakhir) + 1;
    const newStatus = newSisa <= 0 ? 'lunas' : 'aktif_cicilan';

    await pool.query(
      'UPDATE langganan_paket_siswa SET total_terbayar = ?, sisa_tagihan = ?, cicilan_ke_terakhir = ?, status = ? WHERE id = ?',
      [newTerbayar, newSisa, cicilanKe, newStatus, id]
    );

    const d = new Date(tanggal_bayar);
    const bulan = d.getMonth() + 1;
    const tahun = d.getFullYear();
    const [[seq]] = await pool.query('SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM pembayaran');
    const no_kuitansi = `KWT-${tahun}${String(bulan).padStart(2, '0')}-${String(seq.nextId).padStart(4, '0')}`;
    const ket =
      sanitizeStr(req.body.keterangan, 250) ||
      (newSisa <= 0
        ? `Cicilan ke-${cicilanKe} Pelunasan ${lp.nama_paket}`
        : `Cicilan ke-${cicilanKe} ${lp.nama_paket} (Sisa Rp ${newSisa.toLocaleString('id-ID')})`);

    const [pRes] = await pool.query(
      `INSERT INTO pembayaran
       (no_kuitansi, siswa_id, langganan_paket_id, cicilan_ke, jenis_pembayaran, bulan, tahun, nominal, metode, tanggal_bayar, keterangan, status, created_by)
       VALUES (?, ?, ?, ?, 'paket_spp', ?, ?, ?, ?, ?, ?, 'lunas', ?)`,
      [no_kuitansi, lp.siswa_id, id, cicilanKe, bulan, tahun, bayarActual, metode, tanggal_bayar, ket, req.user.id]
    );

    res.status(201).json({
      success: true,
      message: newSisa <= 0 ? 'Cicilan lunas! Kuitansi siap dicetak/disalin' : `Cicilan ke-${cicilanKe} tercatat`,
      data: {
        id: pRes.insertId,
        no_kuitansi,
        siswa_id: lp.siswa_id,
        nama_siswa: lp.nama_siswa,
        nama_ortu: lp.nama_ortu,
        no_hp_ortu: lp.no_hp_ortu,
        nama_program: lp.nama_program,
        jenis_pembayaran: 'paket_spp',
        bulan,
        tahun,
        nominal: bayarActual,
        metode,
        tanggal_bayar,
        keterangan: ket,
        status: 'lunas',
      },
    });
  })
);

app.delete(
  '/api/langganan-paket/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM langganan_paket_siswa WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Data langganan paket dihapus' });
  })
);

// =====================================================================
// KEUANGAN: PENGELUARAN UNIT
// =====================================================================
app.get(
  '/api/pengeluaran',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tanggal', 'nominal'], 'tanggal');
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(deskripsi LIKE ? OR kategori LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (req.query.bulan && req.query.tahun) {
      where.push('MONTH(tanggal) = ? AND YEAR(tanggal) = ?');
      params.push(Number(req.query.bulan), Number(req.query.tahun));
    }
    if (req.query.kategori) {
      where.push('kategori = ?');
      params.push(req.query.kategori);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM pengeluaran_unit WHERE ${whereSql}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM pengeluaran_unit WHERE ${whereSql} ORDER BY tanggal DESC, id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/pengeluaran',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const tanggal = req.body.tanggal || new Date().toISOString().slice(0, 10);
    const kategori = sanitizeStr(req.body.kategori, 100) || 'Operasional';
    const deskripsi = sanitizeStr(req.body.deskripsi, 255);
    const nominal = Number(req.body.nominal) || 0;

    if (!deskripsi || nominal <= 0) {
      return res.status(400).json({ success: false, message: 'Deskripsi dan nominal wajib diisi' });
    }

    const [result] = await pool.query(
      'INSERT INTO pengeluaran_unit (tanggal, kategori, deskripsi, nominal, created_by) VALUES (?, ?, ?, ?, ?)',
      [tanggal, kategori, deskripsi, nominal, req.user.id]
    );
    res.status(201).json({ success: true, message: 'Pengeluaran berhasil dicatat', data: { id: result.insertId } });
  })
);

app.delete(
  '/api/pengeluaran/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM pengeluaran_unit WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Pengeluaran dihapus' });
  })
);

// =====================================================================
// KEUANGAN: GAJI GURU (HARIAN VS PER PERTEMUAN + BONUS + KASBON)
// =====================================================================
app.get(
  '/api/gaji/komponen',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tanggal', 'nominal'], 'tanggal');
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(g.nama LIKE ? OR k.keterangan LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (req.query.bulan && req.query.tahun) {
      where.push('k.bulan = ? AND k.tahun = ?');
      params.push(Number(req.query.bulan), Number(req.query.tahun));
    }
    if (req.query.jenis) {
      where.push('k.jenis = ?');
      params.push(req.query.jenis);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM komponen_gaji k JOIN karyawan_guru g ON g.id = k.guru_id WHERE ${whereSql}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT k.*, g.nama AS nama_guru, g.nip
       FROM komponen_gaji k
       JOIN karyawan_guru g ON g.id = k.guru_id
       WHERE ${whereSql}
       ORDER BY k.tanggal DESC, k.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/gaji/komponen',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const guru_id = Number(req.body.guru_id);
    const bulan = Number(req.body.bulan);
    const tahun = Number(req.body.tahun);
    const jenis = ['bonus', 'kasbon', 'potongan'].includes(req.body.jenis) ? req.body.jenis : 'bonus';
    const nominal = Number(req.body.nominal) || 0;
    const keterangan = sanitizeStr(req.body.keterangan, 255);
    const tanggal = req.body.tanggal || new Date().toISOString().slice(0, 10);

    if (!guru_id || !bulan || !tahun || nominal <= 0) {
      return res.status(400).json({ success: false, message: 'Guru, periode, dan nominal wajib diisi' });
    }

    const [result] = await pool.query(
      'INSERT INTO komponen_gaji (guru_id, bulan, tahun, jenis, nominal, keterangan, tanggal) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [guru_id, bulan, tahun, jenis, nominal, keterangan || null, tanggal]
    );
    res.status(201).json({ success: true, message: `${jenis.toUpperCase()} berhasil dicatat`, data: { id: result.insertId } });
  })
);

app.delete(
  '/api/gaji/komponen/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM komponen_gaji WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Komponen gaji dihapus' });
  })
);

app.get(
  '/api/gaji/rekap',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const bulan = parseInt(req.query.bulan, 10) || now.getMonth() + 1;
    const tahun = parseInt(req.query.tahun, 10) || now.getFullYear();

    const [gurus] = await pool.query("SELECT * FROM karyawan_guru WHERE status = 'aktif' ORDER BY nama ASC");
    const result = [];

    for (const g of gurus) {
      const [[hadirRow]] = await pool.query(
        "SELECT COUNT(DISTINCT tanggal) AS hari_hadir FROM absensi_guru WHERE guru_id = ? AND status_kehadiran = 'hadir' AND MONTH(tanggal) = ? AND YEAR(tanggal) = ?",
        [g.id, bulan, tahun]
      );
      const [[sesiRow]] = await pool.query(
        'SELECT COUNT(*) AS jumlah_pertemuan FROM monitor_harian WHERE guru_id = ? AND MONTH(tanggal) = ? AND YEAR(tanggal) = ?',
        [g.id, bulan, tahun]
      );
      const [[kompRow]] = await pool.query(
        `SELECT
          COALESCE(SUM(CASE WHEN jenis = 'bonus' THEN nominal ELSE 0 END), 0) AS total_bonus,
          COALESCE(SUM(CASE WHEN jenis IN ('kasbon','potongan') THEN nominal ELSE 0 END), 0) AS total_kasbon
         FROM komponen_gaji WHERE guru_id = ? AND bulan = ? AND tahun = ?`,
        [g.id, bulan, tahun]
      );
      const [regRows] = await pool.query(
        'SELECT * FROM register_gaji WHERE guru_id = ? AND bulan = ? AND tahun = ? LIMIT 1',
        [g.id, bulan, tahun]
      );

      const jumlahUnit = g.skema_gaji === 'harian' ? Number(hadirRow.hari_hadir) : Number(sesiRow.jumlah_pertemuan);
      const tarifUnit = Number(g.tarif_gaji);
      const gajiPokok = jumlahUnit * tarifUnit;
      const totalBonus = Number(kompRow.total_bonus);
      const totalKasbon = Number(kompRow.total_kasbon);
      const gajiBersih = Math.max(0, gajiPokok + totalBonus - totalKasbon);

      result.push({
        guru_id: g.id,
        nip: g.nip,
        nama_guru: g.nama,
        jabatan: g.jabatan,
        skema_gaji: g.skema_gaji,
        hari_hadir: Number(hadirRow.hari_hadir),
        jumlah_pertemuan: Number(sesiRow.jumlah_pertemuan),
        jumlah_unit: regRows[0] ? Number(regRows[0].jumlah_unit) : jumlahUnit,
        tarif_unit: regRows[0] ? Number(regRows[0].tarif_unit) : tarifUnit,
        gaji_pokok: regRows[0] ? Number(regRows[0].gaji_pokok) : gajiPokok,
        total_bonus: regRows[0] ? Number(regRows[0].total_bonus) : totalBonus,
        total_kasbon: regRows[0] ? Number(regRows[0].total_kasbon) : totalKasbon,
        gaji_bersih: regRows[0] ? Number(regRows[0].gaji_bersih) : gajiBersih,
        status: regRows[0]?.status || 'belum_diproses',
        no_slip: regRows[0]?.no_slip || null,
        tanggal_bayar: regRows[0]?.tanggal_bayar || null,
      });
    }

    res.json({ success: true, data: result, periode: { bulan, tahun } });
  })
);

app.post(
  '/api/gaji/proses',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const guru_id = Number(req.body.guru_id);
    const bulan = Number(req.body.bulan);
    const tahun = Number(req.body.tahun);
    const skema_gaji = req.body.skema_gaji === 'harian' ? 'harian' : 'per_pertemuan';
    const jumlah_unit = Math.max(0, Number(req.body.jumlah_unit) || 0);
    const tarif_unit = Math.max(0, Number(req.body.tarif_unit) || 0);
    const total_bonus = Math.max(0, Number(req.body.total_bonus) || 0);
    const total_kasbon = Math.max(0, Number(req.body.total_kasbon) || 0);
    const catatan = sanitizeStr(req.body.catatan, 300);

    if (!guru_id || !bulan || !tahun) {
      return res.status(400).json({ success: false, message: 'Guru dan periode wajib diisi' });
    }

    const gaji_pokok = jumlah_unit * tarif_unit;
    const gaji_bersih = Math.max(0, gaji_pokok + total_bonus - total_kasbon);
    const [[seq]] = await pool.query('SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM register_gaji');
    const no_slip = `SLP-${tahun}${String(bulan).padStart(2, '0')}-${String(seq.nextId).padStart(3, '0')}`;
    const tanggal_bayar = req.body.tanggal_bayar || new Date().toISOString().slice(0, 10);

    await pool.query(
      `INSERT INTO register_gaji
       (no_slip, guru_id, bulan, tahun, skema_gaji, jumlah_unit, tarif_unit, gaji_pokok, total_bonus, total_kasbon, gaji_bersih, status, tanggal_bayar, catatan)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'dibayar', ?, ?)
       ON DUPLICATE KEY UPDATE
       skema_gaji = VALUES(skema_gaji), jumlah_unit = VALUES(jumlah_unit), tarif_unit = VALUES(tarif_unit),
       gaji_pokok = VALUES(gaji_pokok), total_bonus = VALUES(total_bonus), total_kasbon = VALUES(total_kasbon),
       gaji_bersih = VALUES(gaji_bersih), status = 'dibayar', tanggal_bayar = VALUES(tanggal_bayar), catatan = VALUES(catatan)`,
      [no_slip, guru_id, bulan, tahun, skema_gaji, jumlah_unit, tarif_unit, gaji_pokok, total_bonus, total_kasbon, gaji_bersih, tanggal_bayar, catatan || null]
    );

    res.json({ success: true, message: 'Gaji guru berhasil diproses & dibayarkan', data: { no_slip, gaji_bersih } });
  })
);

app.get(
  '/api/gaji/register',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tanggal_bayar', 'gaji_bersih'], 'id');
    const where = ['1=1'];
    const params = [];

    if (req.user.role === 'guru' && req.user.guru_id) {
      where.push('r.guru_id = ?');
      params.push(req.user.guru_id);
    }
    if (search) {
      where.push('(g.nama LIKE ? OR r.no_slip LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (req.query.bulan && req.query.tahun) {
      where.push('r.bulan = ? AND r.tahun = ?');
      params.push(Number(req.query.bulan), Number(req.query.tahun));
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM register_gaji r JOIN karyawan_guru g ON g.id = r.guru_id WHERE ${whereSql}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT r.*, g.nama AS nama_guru, g.nip, g.jabatan
       FROM register_gaji r
       JOIN karyawan_guru g ON g.id = r.guru_id
       WHERE ${whereSql}
       ORDER BY r.tahun DESC, r.bulan DESC, r.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

// =====================================================================
// TARGET BULANAN & ASET MODAL OWNER
// =====================================================================
app.get(
  '/api/target',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (_req, res) => {
    const [rows] = await pool.query('SELECT * FROM target_bulanan ORDER BY tahun DESC, bulan DESC');
    res.json({ success: true, data: rows });
  })
);

app.post(
  '/api/target',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const bulan = Number(req.body.bulan);
    const tahun = Number(req.body.tahun);
    const target_pendapatan = Number(req.body.target_pendapatan) || 0;
    const target_siswa_aktif = Number(req.body.target_siswa_aktif) || 0;
    const catatan = sanitizeStr(req.body.catatan, 300);

    await pool.query(
      `INSERT INTO target_bulanan (bulan, tahun, target_pendapatan, target_siswa_aktif, catatan)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE target_pendapatan = VALUES(target_pendapatan), target_siswa_aktif = VALUES(target_siswa_aktif), catatan = VALUES(catatan)`,
      [bulan, tahun, target_pendapatan, target_siswa_aktif, catatan || null]
    );
    res.json({ success: true, message: 'Target bulanan berhasil disimpan' });
  })
);

app.get(
  '/api/aset-modal',
  authMiddleware,
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tanggal', 'nominal'], 'tanggal');
    const where = ['1=1'];
    const params = [];
    if (search) {
      where.push('(nama_item LIKE ? OR keterangan LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (req.query.jenis) {
      where.push('jenis = ?');
      params.push(req.query.jenis);
    }
    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM aset_modal WHERE ${whereSql}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM aset_modal WHERE ${whereSql} ORDER BY tanggal DESC, id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/aset-modal',
  authMiddleware,
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const tanggal = req.body.tanggal || new Date().toISOString().slice(0, 10);
    const jenis = ['modal', 'aset', 'prive'].includes(req.body.jenis) ? req.body.jenis : 'aset';
    const nama_item = sanitizeStr(req.body.nama_item, 200);
    const nominal = Number(req.body.nominal) || 0;
    const keterangan = sanitizeStr(req.body.keterangan, 400);

    if (!nama_item || nominal <= 0) {
      return res.status(400).json({ success: false, message: 'Nama item dan nominal wajib diisi' });
    }

    const [result] = await pool.query(
      'INSERT INTO aset_modal (tanggal, jenis, nama_item, nominal, keterangan) VALUES (?, ?, ?, ?, ?)',
      [tanggal, jenis, nama_item, nominal, keterangan || null]
    );
    res.status(201).json({ success: true, message: 'Data aset/modal tersimpan', data: { id: result.insertId } });
  })
);

app.delete(
  '/api/aset-modal/:id',
  authMiddleware,
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM aset_modal WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Data aset/modal dihapus' });
  })
);

// =====================================================================
// INVENTARIS MODUL / BAHAN AJAR & PIUTANG
// =====================================================================
app.get(
  '/api/modul',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'kode_modul', 'nama_modul', 'stok'], 'id');
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(nama_modul LIKE ? OR kode_modul LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (req.query.kategori) {
      where.push('kategori = ?');
      params.push(req.query.kategori);
    }
    if (req.query.stok_rendah === 'true') {
      where.push('stok <= stok_minimum');
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM modul WHERE ${whereSql}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM modul WHERE ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/modul',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const kode_modul = sanitizeStr(req.body.kode_modul, 50).toUpperCase();
    const nama_modul = sanitizeStr(req.body.nama_modul, 150);
    const kategori = ['baca', 'bimbel', 'atk'].includes(req.body.kategori) ? req.body.kategori : 'baca';
    const stok = Math.max(0, Number(req.body.stok) || 0);
    const stok_minimum = Math.max(1, Number(req.body.stok_minimum) || 5);
    const harga_beli = Number(req.body.harga_beli) || 0;
    const harga_jual = Number(req.body.harga_jual) || 0;
    const satuan = sanitizeStr(req.body.satuan, 30) || 'eks';

    if (!kode_modul || !nama_modul) {
      return res.status(400).json({ success: false, message: 'Kode dan nama modul wajib diisi' });
    }

    const [result] = await pool.query(
      `INSERT INTO modul (kode_modul, nama_modul, kategori, stok, stok_minimum, harga_beli, harga_jual, satuan)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [kode_modul, nama_modul, kategori, stok, stok_minimum, harga_beli, harga_jual, satuan]
    );
    res.status(201).json({ success: true, message: 'Modul berhasil ditambahkan', data: { id: result.insertId } });
  })
);

app.put(
  '/api/modul/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const nama_modul = sanitizeStr(req.body.nama_modul, 150);
    const kategori = ['baca', 'bimbel', 'atk'].includes(req.body.kategori) ? req.body.kategori : 'baca';
    const stok = Math.max(0, Number(req.body.stok) || 0);
    const stok_minimum = Math.max(1, Number(req.body.stok_minimum) || 5);
    const harga_beli = Number(req.body.harga_beli) || 0;
    const harga_jual = Number(req.body.harga_jual) || 0;
    const satuan = sanitizeStr(req.body.satuan, 30) || 'eks';

    await pool.query(
      `UPDATE modul SET nama_modul = ?, kategori = ?, stok = ?, stok_minimum = ?, harga_beli = ?, harga_jual = ?, satuan = ?
       WHERE id = ?`,
      [nama_modul, kategori, stok, stok_minimum, harga_beli, harga_jual, satuan, id]
    );
    res.json({ success: true, message: 'Data modul diperbarui' });
  })
);

app.delete(
  '/api/modul/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query('DELETE FROM modul WHERE id = ?', [Number(req.params.id)]);
    res.json({ success: true, message: 'Modul dihapus' });
  })
);

app.get(
  '/api/transaksi-modul',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'tanggal'], 'tanggal');
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(m.nama_modul LIKE ? OR s.nama_siswa LIKE ? OR t.keterangan LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (req.query.jenis) {
      where.push('t.jenis = ?');
      params.push(req.query.jenis);
    }
    if (req.query.status_bayar) {
      where.push('t.status_bayar = ?');
      params.push(req.query.status_bayar);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM transaksi_modul t
       JOIN modul m ON m.id = t.modul_id
       LEFT JOIN siswa s ON s.id = t.siswa_id
       WHERE ${whereSql}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT t.*, m.nama_modul, m.kode_modul, s.nama_siswa
       FROM transaksi_modul t
       JOIN modul m ON m.id = t.modul_id
       LEFT JOIN siswa s ON s.id = t.siswa_id
       WHERE ${whereSql}
       ORDER BY t.tanggal DESC, t.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/transaksi-modul',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const modul_id = Number(req.body.modul_id);
    const siswa_id = req.body.siswa_id ? Number(req.body.siswa_id) : null;
    const jenis = req.body.jenis === 'masuk' ? 'masuk' : 'keluar';
    const jumlah = Math.max(1, Number(req.body.jumlah) || 1);
    const status_bayar = req.body.status_bayar === 'piutang' ? 'piutang' : 'lunas';
    const tanggal = req.body.tanggal || new Date().toISOString().slice(0, 10);
    const keterangan = sanitizeStr(req.body.keterangan, 255);

    const [mRows] = await pool.query('SELECT * FROM modul WHERE id = ?', [modul_id]);
    if (mRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Modul tidak ditemukan' });
    }
    const mod = mRows[0];

    if (jenis === 'keluar' && Number(mod.stok) < jumlah) {
      return res.status(400).json({ success: false, message: `Stok ${mod.nama_modul} tidak mencukupi (tersisa ${mod.stok})` });
    }

    const total_harga =
      Number(req.body.total_harga) ||
      jumlah * (jenis === 'masuk' ? Number(mod.harga_beli) : Number(mod.harga_jual));

    const newStok = jenis === 'masuk' ? Number(mod.stok) + jumlah : Number(mod.stok) - jumlah;
    await pool.query('UPDATE modul SET stok = ? WHERE id = ?', [newStok, modul_id]);

    const [result] = await pool.query(
      `INSERT INTO transaksi_modul (modul_id, siswa_id, jenis, jumlah, total_harga, status_bayar, tanggal, keterangan)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [modul_id, siswa_id, jenis, jumlah, total_harga, status_bayar, tanggal, keterangan || null]
    );

    res.status(201).json({ success: true, message: 'Transaksi stok modul berhasil dicatat', data: { id: result.insertId } });
  })
);

app.put(
  '/api/transaksi-modul/:id/lunasi',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    await pool.query("UPDATE transaksi_modul SET status_bayar = 'lunas' WHERE id = ?", [Number(req.params.id)]);
    res.json({ success: true, message: 'Piutang modul ditandai lunas' });
  })
);

// =====================================================================
// LAPORAN LABA RUGI (STRICTLY OWNER ONLY!)
// =====================================================================
app.get(
  '/api/laporan/laba-rugi',
  authMiddleware,
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const bulan = parseInt(req.query.bulan, 10) || now.getMonth() + 1;
    const tahun = parseInt(req.query.tahun, 10) || now.getFullYear();

    const [[sppRow]] = await pool.query(
      "SELECT COALESCE(SUM(nominal), 0) AS total FROM pembayaran WHERE status='lunas' AND jenis_pembayaran IN ('spp','paket_spp') AND MONTH(tanggal_bayar)=? AND YEAR(tanggal_bayar)=?",
      [bulan, tahun]
    );
    const [[daftarRow]] = await pool.query(
      "SELECT COALESCE(SUM(nominal), 0) AS total FROM pembayaran WHERE status='lunas' AND jenis_pembayaran IN ('pendaftaran','lainnya') AND MONTH(tanggal_bayar)=? AND YEAR(tanggal_bayar)=?",
      [bulan, tahun]
    );
    const [[modulJualRow]] = await pool.query(
      "SELECT COALESCE(SUM(total_harga), 0) AS total FROM transaksi_modul WHERE jenis='keluar' AND status_bayar='lunas' AND MONTH(tanggal)=? AND YEAR(tanggal)=?",
      [bulan, tahun]
    );
    const [[modulBeliRow]] = await pool.query(
      "SELECT COALESCE(SUM(total_harga), 0) AS total FROM transaksi_modul WHERE jenis='masuk' AND MONTH(tanggal)=? AND YEAR(tanggal)=?",
      [bulan, tahun]
    );
    const [[gajiRow]] = await pool.query(
      "SELECT COALESCE(SUM(gaji_bersih), 0) AS total FROM register_gaji WHERE status='dibayar' AND bulan=? AND tahun=?",
      [bulan, tahun]
    );
    const [pengeluaranKategori] = await pool.query(
      'SELECT kategori, COALESCE(SUM(nominal), 0) AS total FROM pengeluaran_unit WHERE MONTH(tanggal)=? AND YEAR(tanggal)=? GROUP BY kategori',
      [bulan, tahun]
    );

    const totalPengeluaranUnit = pengeluaranKategori.reduce((acc, r) => acc + Number(r.total), 0);
    const totalPendapatan = Number(sppRow.total) + Number(daftarRow.total) + Number(modulJualRow.total);
    const totalBeban = Number(gajiRow.total) + Number(modulBeliRow.total) + totalPengeluaranUnit;
    const labaBersih = totalPendapatan - totalBeban;
    const marginPersen = totalPendapatan > 0 ? Number(((labaBersih / totalPendapatan) * 100).toFixed(1)) : 0;

    // 6-month trend
    const trend = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(tahun, bulan - 1 - i, 1);
      const m = d.getMonth() + 1;
      const y = d.getFullYear();
      const [[p1]] = await pool.query(
        "SELECT COALESCE(SUM(nominal), 0) AS total FROM pembayaran WHERE status='lunas' AND MONTH(tanggal_bayar)=? AND YEAR(tanggal_bayar)=?",
        [m, y]
      );
      const [[b1]] = await pool.query(
        'SELECT COALESCE(SUM(nominal), 0) AS total FROM pengeluaran_unit WHERE MONTH(tanggal)=? AND YEAR(tanggal)=?',
        [m, y]
      );
      const [[g1]] = await pool.query(
        "SELECT COALESCE(SUM(gaji_bersih), 0) AS total FROM register_gaji WHERE status='dibayar' AND bulan=? AND tahun=?",
        [m, y]
      );
      const rev = Number(p1.total);
      const exp = Number(b1.total) + Number(g1.total);
      trend.push({ bulan: m, tahun: y, pendapatan: rev, pengeluaran: exp, laba_bersih: rev - exp });
    }

    res.json({
      success: true,
      data: {
        periode: { bulan, tahun },
        pendapatan: {
          spp: Number(sppRow.total),
          pendaftaran_lainnya: Number(daftarRow.total),
          penjualan_modul: Number(modulJualRow.total),
          total: totalPendapatan,
        },
        beban: {
          gaji_guru: Number(gajiRow.total),
          pembelian_modul: Number(modulBeliRow.total),
          operasional_unit: totalPengeluaranUnit,
          rincian_operasional: pengeluaranKategori,
          total: totalBeban,
        },
        laba_bersih: labaBersih,
        margin_persen: marginPersen,
        trend,
      },
    });
  })
);

// =====================================================================
// CASHFLOW HARIAN & REKAP BULANAN
// =====================================================================
app.get(
  '/api/laporan/cashflow-harian',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const bulan = parseInt(req.query.bulan, 10) || now.getMonth() + 1;
    const tahun = parseInt(req.query.tahun, 10) || now.getFullYear();
    const { page, limit, offset, search } = parsePagination(req.query, ['tanggal'], 'tanggal');
    const filterJenis = ['masuk', 'keluar'].includes(req.query.jenis) ? req.query.jenis : '';

    const [pbRows] = await pool.query(
      `SELECT pb.id, pb.tanggal_bayar AS tanggal, pb.jenis_pembayaran, pb.nominal, pb.metode, pb.no_kuitansi, pb.keterangan, s.nama_siswa
       FROM pembayaran pb
       JOIN siswa s ON s.id = pb.siswa_id
       WHERE pb.status = 'lunas' AND MONTH(pb.tanggal_bayar) = ? AND YEAR(pb.tanggal_bayar) = ?`,
      [bulan, tahun]
    );

    const [modMasukRows] = await pool.query(
      `SELECT tm.id, tm.tanggal, tm.total_harga AS nominal, tm.jumlah, m.nama_modul, s.nama_siswa
       FROM transaksi_modul tm
       JOIN modul m ON m.id = tm.modul_id
       LEFT JOIN siswa s ON s.id = tm.siswa_id
       WHERE tm.jenis = 'keluar' AND tm.status_bayar = 'lunas' AND MONTH(tm.tanggal) = ? AND YEAR(tm.tanggal) = ?`,
      [bulan, tahun]
    );

    const [expRows] = await pool.query(
      'SELECT id, tanggal, kategori, deskripsi, nominal FROM pengeluaran_unit WHERE MONTH(tanggal) = ? AND YEAR(tanggal) = ?',
      [bulan, tahun]
    );

    const [gajiRows] = await pool.query(
      `SELECT rg.id, rg.tanggal_bayar AS tanggal, rg.no_slip, rg.gaji_bersih AS nominal, g.nama AS nama_guru
       FROM register_gaji rg
       JOIN karyawan_guru g ON g.id = rg.guru_id
       WHERE rg.status = 'dibayar' AND MONTH(rg.tanggal_bayar) = ? AND YEAR(rg.tanggal_bayar) = ?`,
      [bulan, tahun]
    );

    const [modBeliRows] = await pool.query(
      `SELECT tm.id, tm.tanggal, tm.total_harga AS nominal, tm.jumlah, m.nama_modul
       FROM transaksi_modul tm
       JOIN modul m ON m.id = tm.modul_id
       WHERE tm.jenis = 'masuk' AND MONTH(tm.tanggal) = ? AND YEAR(tm.tanggal) = ?`,
      [bulan, tahun]
    );

    const allEvents = [
      ...pbRows.map((r) => ({
        uid: `pb-${r.id}`,
        tanggal: String(r.tanggal).slice(0, 10),
        jenis: 'masuk',
        kategori: String(r.jenis_pembayaran || 'spp').replace('_', ' ').toUpperCase(),
        keterangan: `${r.nama_siswa} • ${r.no_kuitansi} (${String(r.metode).toUpperCase()})${r.keterangan ? ` - ${r.keterangan}` : ''}`,
        nominal: Number(r.nominal),
      })),
      ...modMasukRows.map((r) => ({
        uid: `mod-in-${r.id}`,
        tanggal: String(r.tanggal).slice(0, 10),
        jenis: 'masuk',
        kategori: 'PENJUALAN MODUL',
        keterangan: `${r.nama_modul} (${r.jumlah}x)${r.nama_siswa ? ` • ${r.nama_siswa}` : ''}`,
        nominal: Number(r.nominal),
      })),
      ...expRows.map((r) => ({
        uid: `exp-${r.id}`,
        tanggal: String(r.tanggal).slice(0, 10),
        jenis: 'keluar',
        kategori: String(r.kategori || 'OPERASIONAL').toUpperCase(),
        keterangan: r.deskripsi,
        nominal: Number(r.nominal),
      })),
      ...gajiRows.map((r) => ({
        uid: `gaji-${r.id}`,
        tanggal: String(r.tanggal).slice(0, 10),
        jenis: 'keluar',
        kategori: 'GAJI GURU',
        keterangan: `${r.nama_guru} • ${r.no_slip}`,
        nominal: Number(r.nominal),
      })),
      ...modBeliRows.map((r) => ({
        uid: `mod-out-${r.id}`,
        tanggal: String(r.tanggal).slice(0, 10),
        jenis: 'keluar',
        kategori: 'BELI STOK MODUL',
        keterangan: `${r.nama_modul} (${r.jumlah}x)`,
        nominal: Number(r.nominal),
      })),
    ];

    allEvents.sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.uid.localeCompare(b.uid));

    let runningSaldo = 0;
    let totalMasuk = 0;
    let totalKeluar = 0;
    const dailyMap = new Map();

    const withBalance = allEvents.map((ev) => {
      if (ev.jenis === 'masuk') {
        totalMasuk += ev.nominal;
        runningSaldo += ev.nominal;
      } else {
        totalKeluar += ev.nominal;
        runningSaldo -= ev.nominal;
      }

      if (!dailyMap.has(ev.tanggal)) {
        dailyMap.set(ev.tanggal, {
          tanggal: ev.tanggal,
          jumlah_transaksi: 0,
          kas_masuk: 0,
          kas_keluar: 0,
          arus_bersih: 0,
          saldo_akumulasi: 0,
        });
      }
      const dayBucket = dailyMap.get(ev.tanggal);
      dayBucket.jumlah_transaksi += 1;
      if (ev.jenis === 'masuk') dayBucket.kas_masuk += ev.nominal;
      else dayBucket.kas_keluar += ev.nominal;
      dayBucket.arus_bersih = dayBucket.kas_masuk - dayBucket.kas_keluar;
      dayBucket.saldo_akumulasi = runningSaldo;

      return { ...ev, saldo_berjalan: runningSaldo };
    });

    const filtered = withBalance.filter((ev) => {
      if (filterJenis && ev.jenis !== filterJenis) return false;
      if (search) {
        const q = search.toLowerCase();
        return ev.keterangan.toLowerCase().includes(q) || ev.kategori.toLowerCase().includes(q);
      }
      return true;
    });

    const total = filtered.length;
    const pagedMutasi = filtered.slice(offset, offset + limit);

    res.json({
      success: true,
      data: pagedMutasi,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: {
        periode: { bulan, tahun },
        total_masuk: totalMasuk,
        total_keluar: totalKeluar,
        saldo_akhir: totalMasuk - totalKeluar,
        total_transaksi: allEvents.length,
      },
      rekap_harian: Array.from(dailyMap.values()),
    });
  })
);

// =====================================================================
// PORTAL ORANG TUA (/api/ortu/*)
// =====================================================================
async function getOrtuChildren(userId) {
  const [uRows] = await pool.query('SELECT no_hp FROM users WHERE id = ?', [userId]);
  const hp = uRows[0]?.no_hp || '';
  const [children] = await pool.query(
    `SELECT s.*, p.nama_program, k.nama_kelas, k.hari, k.jam_mulai, k.jam_selesai, g.nama AS nama_guru_wali
     FROM siswa s
     LEFT JOIN program p ON p.id = s.program_id
     LEFT JOIN kelas k ON k.id = s.kelas_id
     LEFT JOIN karyawan_guru g ON g.id = k.guru_id
     WHERE s.ortu_user_id = ? OR (? <> '' AND s.no_hp_ortu = ?)`,
    [userId, hp, hp]
  );
  return children;
}

app.get(
  '/api/ortu/dashboard',
  authMiddleware,
  requireRole('ortu'),
  asyncHandler(async (req, res) => {
    const children = await getOrtuChildren(req.user.id);
    if (children.length === 0) {
      return res.json({ success: true, data: { anak: [], kehadiran_terbaru: [], pembayaran_terbaru: [], laporan_terbaru: [] } });
    }
    const ids = children.map((c) => c.id);
    const now = new Date();
    const bulan = now.getMonth() + 1;
    const tahun = now.getFullYear();

    const [sppStatus] = await pool.query(
      "SELECT siswa_id, no_kuitansi, tanggal_bayar, nominal FROM pembayaran WHERE siswa_id IN (?) AND jenis_pembayaran IN ('spp','paket_spp') AND bulan=? AND tahun=? AND status='lunas'",
      [ids, bulan, tahun]
    );

    const [paketAktif] = await pool.query(
      "SELECT * FROM langganan_paket_siswa WHERE siswa_id IN (?) AND status IN ('aktif_cicilan', 'lunas') ORDER BY id DESC",
      [ids]
    );

    const [kehadiran] = await pool.query(
      `SELECT a.*, s.nama_siswa, m.materi_hari_ini, m.catatan_kelas, k.nama_kelas, g.nama AS nama_guru
       FROM absensi_siswa a
       JOIN monitor_harian m ON m.id = a.monitor_id
       JOIN siswa s ON s.id = a.siswa_id
       JOIN kelas k ON k.id = m.kelas_id
       JOIN karyawan_guru g ON g.id = m.guru_id
       WHERE a.siswa_id IN (?)
       ORDER BY a.tanggal DESC, a.id DESC
       LIMIT 10`,
      [ids]
    );

    const [pembayaran] = await pool.query(
      `SELECT pb.*, s.nama_siswa
       FROM pembayaran pb
       JOIN siswa s ON s.id = pb.siswa_id
       WHERE pb.siswa_id IN (?)
       ORDER BY pb.tanggal_bayar DESC, pb.id DESC
       LIMIT 10`,
      [ids]
    );

    const [laporan] = await pool.query(
      `SELECT r.*, s.nama_siswa, p.nama_program, g.nama AS nama_guru
       FROM laporan_perkembangan r
       JOIN siswa s ON s.id = r.siswa_id
       LEFT JOIN program p ON p.id = s.program_id
       JOIN karyawan_guru g ON g.id = r.guru_id
       WHERE r.siswa_id IN (?)
       ORDER BY r.tahun DESC, r.bulan DESC
       LIMIT 6`,
      [ids]
    );

    res.json({
      success: true,
      data: {
        anak: children.map((c) => ({
          ...c,
          spp_bulan_ini: sppStatus.find((sp) => sp.siswa_id === c.id) || null,
          paket_aktif: paketAktif.find((pk) => pk.siswa_id === c.id) || null,
        })),
        kehadiran_terbaru: kehadiran,
        pembayaran_terbaru: pembayaran,
        laporan_terbaru: laporan.map(normalizeDetailNilai),
      },
    });
  })
);

app.get(
  '/api/ortu/kehadiran',
  authMiddleware,
  requireRole('ortu'),
  asyncHandler(async (req, res) => {
    const children = await getOrtuChildren(req.user.id);
    const { page, limit, offset, search } = parsePagination(req.query, ['tanggal', 'id'], 'tanggal');
    if (children.length === 0) return sendPaginated(res, [], 0, page, limit);

    const ids = children.map((c) => c.id);
    const where = ['a.siswa_id IN (?)'];
    const params = [ids];
    if (req.query.siswa_id) {
      where.push('a.siswa_id = ?');
      params.push(Number(req.query.siswa_id));
    }
    if (search) {
      where.push('(m.materi_hari_ini LIKE ? OR a.materi_individu LIKE ? OR g.nama LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM absensi_siswa a
       JOIN monitor_harian m ON m.id = a.monitor_id
       JOIN karyawan_guru g ON g.id = m.guru_id
       WHERE ${whereSql}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT a.*, s.nama_siswa, m.materi_hari_ini, m.catatan_kelas, k.nama_kelas, g.nama AS nama_guru
       FROM absensi_siswa a
       JOIN monitor_harian m ON m.id = a.monitor_id
       JOIN siswa s ON s.id = a.siswa_id
       JOIN kelas k ON k.id = m.kelas_id
       JOIN karyawan_guru g ON g.id = m.guru_id
       WHERE ${whereSql}
       ORDER BY a.tanggal DESC, a.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.get(
  '/api/ortu/pembayaran',
  authMiddleware,
  requireRole('ortu'),
  asyncHandler(async (req, res) => {
    const children = await getOrtuChildren(req.user.id);
    const { page, limit, offset, search } = parsePagination(req.query, ['tanggal_bayar', 'id'], 'tanggal_bayar');
    if (children.length === 0) return sendPaginated(res, [], 0, page, limit);

    const ids = children.map((c) => c.id);
    const where = ['pb.siswa_id IN (?)'];
    const params = [ids];
    if (search) {
      where.push('(pb.no_kuitansi LIKE ? OR pb.keterangan LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM pembayaran pb WHERE ${whereSql}`, params);
    const [rows] = await pool.query(
      `SELECT pb.*, s.nama_siswa, s.nis, s.nama_ortu, s.no_hp_ortu, p.nama_program
       FROM pembayaran pb
       JOIN siswa s ON s.id = pb.siswa_id
       LEFT JOIN program p ON p.id = s.program_id
       WHERE ${whereSql}
       ORDER BY pb.tanggal_bayar DESC, pb.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.get(
  '/api/ortu/perkembangan',
  authMiddleware,
  requireRole('ortu'),
  asyncHandler(async (req, res) => {
    const children = await getOrtuChildren(req.user.id);
    const { page, limit, offset } = parsePagination(req.query, ['tahun', 'bulan'], 'tahun');
    if (children.length === 0) return sendPaginated(res, [], 0, page, limit);

    const ids = children.map((c) => c.id);
    const [[countRow]] = await pool.query('SELECT COUNT(*) AS total FROM laporan_perkembangan WHERE siswa_id IN (?)', [ids]);
    const [rows] = await pool.query(
      `SELECT r.*, s.nama_siswa, s.nis, p.nama_program, k.nama_kelas, g.nama AS nama_guru
       FROM laporan_perkembangan r
       JOIN siswa s ON s.id = r.siswa_id
       LEFT JOIN program p ON p.id = s.program_id
       LEFT JOIN kelas k ON k.id = s.kelas_id
       JOIN karyawan_guru g ON g.id = r.guru_id
       WHERE r.siswa_id IN (?)
       ORDER BY r.tahun DESC, r.bulan DESC
       LIMIT ? OFFSET ?`,
      [ids, limit, offset]
    );
    sendPaginated(res, rows.map(normalizeDetailNilai), countRow.total, page, limit);
  })
);

// =====================================================================
// PENGATURAN, USER MANAGEMENT, LOGS & SYSTEM HEALTH
// =====================================================================
app.get(
  '/api/pengaturan',
  authMiddleware,
  asyncHandler(async (_req, res) => {
    const map = await getSettingsMap();
    res.json({ success: true, data: map });
  })
);

app.put(
  '/api/pengaturan',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const entries = Object.entries(req.body || {});
    for (const [kunci, nilai] of entries) {
      const cleanVal = typeof nilai === 'object' ? JSON.stringify(nilai) : String(nilai ?? '');
      await pool.query(
        `INSERT INTO pengaturan_sistem (kunci, nilai) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE nilai = VALUES(nilai)`,
        [sanitizeStr(kunci, 100), cleanVal]
      );
    }
    await writeLog(req.user, 'UPDATE_PENGATURAN', 'Memperbarui konfigurasi sistem');
    res.json({ success: true, message: 'Pengaturan berhasil disimpan' });
  })
);

app.get(
  '/api/users',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'nama', 'username', 'role'], 'id');
    const where = ['1=1'];
    const params = [];

    if (search) {
      where.push('(nama LIKE ? OR username LIKE ? OR email LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (req.query.role) {
      where.push('role = ?');
      params.push(req.query.role);
    }

    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM users WHERE ${whereSql}`, params);
    const [rows] = await pool.query(
      `SELECT id, nama, username, email, role, no_hp, foto, status, created_at
       FROM users WHERE ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

app.post(
  '/api/users',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const nama = sanitizeStr(req.body.nama, 120);
    const username = sanitizeStr(req.body.username, 60);
    const email = sanitizeStr(req.body.email, 120);
    const no_hp = sanitizeStr(req.body.no_hp, 25);
    const role = ['owner', 'admin', 'guru', 'ortu'].includes(req.body.role) ? req.body.role : 'ortu';
    const password = String(req.body.password || '123456');

    if (!nama || !username) {
      return res.status(400).json({ success: false, message: 'Nama dan username wajib diisi' });
    }
    if (role === 'owner' && req.user.role !== 'owner') {
      return res.status(403).json({ success: false, message: 'Hanya Owner yang dapat membuat akun Owner' });
    }

    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (nama, username, email, password_hash, role, no_hp, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [nama, username, email || null, hash, role, no_hp || null, 'aktif']
    );
    res.status(201).json({ success: true, message: 'User berhasil dibuat', data: { id: result.insertId } });
  })
);

app.put(
  '/api/users/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const nama = sanitizeStr(req.body.nama, 120);
    const email = sanitizeStr(req.body.email, 120);
    const no_hp = sanitizeStr(req.body.no_hp, 25);
    const role = ['owner', 'admin', 'guru', 'ortu'].includes(req.body.role) ? req.body.role : 'ortu';
    const status = req.body.status === 'nonaktif' ? 'nonaktif' : 'aktif';
    const password = String(req.body.password || '');

    const updates = ['nama = ?', 'email = ?', 'no_hp = ?', 'role = ?', 'status = ?'];
    const params = [nama, email || null, no_hp || null, role, status];
    if (password.length >= 4) {
      updates.push('password_hash = ?');
      params.push(await bcrypt.hash(password, 10));
    }
    params.push(id);

    await pool.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
    res.json({ success: true, message: 'Data user diperbarui' });
  })
);

app.delete(
  '/api/users/:id',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (id === req.user.id) {
      return res.status(400).json({ success: false, message: 'Tidak dapat menghapus akun sendiri' });
    }
    await pool.query('DELETE FROM users WHERE id = ?', [id]);
    res.json({ success: true, message: 'User berhasil dihapus' });
  })
);

app.get(
  '/api/logs',
  authMiddleware,
  requireRole('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const { page, limit, offset, search } = parsePagination(req.query, ['id', 'created_at'], 'id');
    const where = ['1=1'];
    const params = [];
    if (search) {
      where.push('(nama_user LIKE ? OR aksi LIKE ? OR detail LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    const whereSql = where.join(' AND ');
    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM log_aktivitas WHERE ${whereSql}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM log_aktivitas WHERE ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, countRow.total, page, limit);
  })
);

// =====================================================================
// GLOBAL ERROR HANDLER
// =====================================================================
app.use((err, _req, res, _next) => {
  console.error('[API Error]', err);
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ success: false, message: 'Data duplikat terdeteksi (kode/username sudah ada)' });
  }
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Terjadi kesalahan pada server',
  });
});

app.listen(PORT, () => {
  console.log(`Rumah Belajar Anak Hebat API berjalan di http://localhost:${PORT}`);
});
