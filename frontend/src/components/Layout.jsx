import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  BookOpen,
  CalendarDays,
  School,
  ClipboardList,
  Trophy,
  Wallet,
  CalendarClock,
  Receipt,
  Calculator,
  History,
  Target,
  Building2,
  Package,
  TrendingUp,
  FileBarChart2,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronDown,
  MapPin,
  FileCheck2,
  UserCircle,
  ArrowLeftRight,
  Award,
  MessageSquareHeart,
  BookOpenCheck,
  FolderKanban,
  Sparkles,
  NotebookPen,
  BookMarked,
  Tags,
  Clock,
  Search,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { formatTanggalLengkap, getAssetUrl } from '@/utils/format';

function getMenuConfig(role, menuSidebarGuru = {}, adminLevel = 'admin_1') {
  if (role === 'guru') {
    const items = [
      { to: '/guru/absensi', label: 'Absensi GPS', icon: MapPin, key: 'absensi' },
      { to: '/guru/jadwal', label: 'Jadwal & Kelas', icon: School, key: 'jadwal' },
      { to: '/guru/jadwal-pengganti', label: 'Jadwal Pengganti', icon: CalendarClock, key: 'jadwal_pengganti' },
      { to: '/guru/monitor-harian', label: 'Monitor Harian', icon: ClipboardList, key: 'monitor_harian' },
      { to: '/guru/perkembangan', label: 'Monthly Report', icon: FileBarChart2, key: 'perkembangan' },
      { to: '/akademik/materi-soal', label: 'Materi & Bank Soal', icon: NotebookPen, key: 'materi_soal' },
      { to: '/informasi/rapat-bulanan', label: 'Catatan Rapat Bulanan', icon: CalendarDays, key: 'rapat' },
      { to: '/informasi/sop-guru', label: 'SOP Tentor', icon: BookOpenCheck, key: 'sop_guru' },
      { to: '/informasi/prestasi', label: 'Prestasi Siswa', icon: Award, key: 'prestasi' },
      { to: '/informasi/testimoni', label: 'Testimoni Orang Tua', icon: MessageSquareHeart, key: 'testimoni' },
      { to: '/guru/izin', label: 'Pengajuan Izin', icon: FileCheck2, key: 'izin' },
      { to: '/profil', label: 'Profil Saya', icon: UserCircle, key: 'profil' },
    ];
    return [
      {
        title: 'PORTAL TENTOR',
        items: items.filter((it) => it.key === 'profil' || menuSidebarGuru[it.key] !== false),
      },
    ];
  }

  if (role === 'ortu' || role === 'siswa') {
    return [
      {
        title: role === 'siswa' ? 'PORTAL SISWA' : 'PORTAL ORANG TUA',
        items: [
          { to: '/ortu', label: role === 'siswa' ? 'Ringkasan Belajar' : 'Ringkasan Anak', icon: LayoutDashboard },
          { to: '/ortu/kehadiran', label: 'Kehadiran & Jam Belajar', icon: ClipboardList },
          { to: '/ortu/jadwal-pengganti', label: 'Jadwal Pengganti', icon: CalendarClock },
          { to: '/ortu/pembayaran', label: 'Riwayat SPP', icon: Wallet },
          { to: '/ortu/perkembangan', label: 'Laporan Perkembangan', icon: FileBarChart2 },
          { to: '/informasi/sop-ortu', label: 'SOP Orang Tua', icon: BookOpenCheck },
          { to: '/informasi/prestasi', label: 'Prestasi Siswa', icon: Award },
          { to: '/informasi/testimoni', label: 'Testimoni Orang Tua', icon: MessageSquareHeart },
          { to: '/profil', label: 'Profil Akun', icon: UserCircle },
        ],
      },
    ];
  }

  const isAdmin2 = role === 'admin' && adminLevel === 'admin_2';

  const keuanganItems = [
    { to: '/keuangan/pembayaran', label: 'Pembayaran & Kuitansi', icon: Wallet },
    { to: '/keuangan/jatuh-tempo', label: 'Rekap Jatuh Tempo SPP', icon: CalendarClock },
    { to: '/keuangan/pengeluaran', label: 'Pengeluaran Unit', icon: Receipt },
    { to: '/keuangan/cashflow-harian', label: 'Cashflow Harian', icon: ArrowLeftRight },
    ...(!isAdmin2
      ? [
          { to: '/keuangan/gaji', label: 'Honor Tentor', icon: Calculator },
          { to: '/keuangan/register-gaji', label: 'Riwayat Honor Tentor', icon: History },
        ]
      : []),
    { to: '/keuangan/modul', label: 'Stok Modul & Piutang', icon: Package },
    { to: '/keuangan/target', label: 'Target Bulanan', icon: Target },
  ];

  if (role === 'owner') {
    keuanganItems.push(
      { to: '/keuangan/aset-modal', label: 'Aset & Modal Owner', icon: Building2 },
      { to: '/keuangan/laba-rugi', label: 'Laporan Laba Rugi', icon: TrendingUp }
    );
  }

  return [
    {
      title: 'UTAMA',
      items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      title: 'MASTER DATA',
      collapsible: true,
      items: [
        { to: '/master/siswa', label: 'Siswa', icon: Users },
        ...(!isAdmin2
          ? [
              { to: '/master/guru', label: 'Data Tentor', icon: UserCheck },
              { to: '/master/absensi-guru', label: 'Rekap Absensi Tentor', icon: MapPin },
              { to: '/master/izin-guru', label: 'Pengajuan Izin Tentor', icon: FileCheck2 },
            ]
          : []),
        { to: '/master/hari-libur', label: 'Hari Libur', icon: CalendarDays },
      ],
    },
    {
      title: 'MANAJEMEN SISWA',
      collapsible: true,
      items: [
        { to: '/akademik/jadwal', label: 'Jadwal Kelas Berjalan', icon: CalendarDays },
        { to: '/akademik/jadwal-pengganti', label: 'Jadwal Pengganti', icon: CalendarClock },
        { to: '/akademik/kelas', label: 'Data Kelas', icon: School },
        { to: '/akademik/absensi-siswa', label: 'Absensi Jam Siswa', icon: Clock },
        { to: '/akademik/monitor-harian', label: 'Monitor Harian', icon: ClipboardList },
        { to: '/akademik/perkembangan', label: 'Monthly Report Siswa', icon: FileBarChart2 },
        { to: '/akademik/materi-soal', label: 'Materi & Bank Soal', icon: NotebookPen },
        { to: '/akademik/leaderboard-guru', label: 'Leaderboard Tentor', icon: Trophy },
      ],
    },
    {
      title: 'INFORMASI & SOP',
      collapsible: true,
      items: [
        { to: '/informasi/kumpulan-sop', label: 'Kumpulan SOP', icon: FolderKanban },
        { to: '/informasi/sop-guru', label: 'SOP untuk Tentor', icon: BookOpenCheck },
        { to: '/informasi/sop-ortu', label: 'SOP untuk Orang Tua', icon: BookOpenCheck },
        { to: '/informasi/rapat-bulanan', label: 'Catatan Rapat Bulanan', icon: CalendarDays },
        { to: '/informasi/prestasi', label: 'Prestasi Siswa', icon: Award },
        { to: '/informasi/testimoni', label: 'Testimoni Orang Tua', icon: MessageSquareHeart },
      ],
    },
    {
      title: 'KEUANGAN',
      collapsible: true,
      items: keuanganItems,
    },
    {
      title: 'SISTEM',
      collapsible: true,
      items: [
        { to: '/pengaturan', label: 'Pengaturan Sistem', icon: Settings },
        { to: '/pengaturan/users', label: 'Manajemen User', icon: Users },
        { to: '/profil', label: 'Profil Saya', icon: UserCircle },
      ],
    },
  ];
}

export function Layout({ children, title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsedDesktop, setCollapsedDesktop] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    'MASTER DATA': true,
    'MANAJEMEN SISWA': true,
    KEUANGAN: true,
    SISTEM: false,
  });

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const [menuSearch, setMenuSearch] = useState('');
  const rawGroups = getMenuConfig(user?.role, user?.menu_sidebar_guru, user?.admin_level);
  const groups = menuSearch.trim()
    ? rawGroups
        .map((g) => ({
          ...g,
          items: g.items.filter((it) => it.label.toLowerCase().includes(menuSearch.trim().toLowerCase())),
        }))
        .filter((g) => g.items.length > 0)
    : rawGroups;

  const toggleGroup = (groupTitle) => {
    setOpenGroups((prev) => ({ ...prev, [groupTitle]: !prev[groupTitle] }));
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleBadgeLabel =
    user?.role === 'owner'
      ? 'Owner'
      : user?.role === 'admin'
      ? 'Administrator'
      : user?.role === 'guru'
      ? 'Tentor Pengajar'
      : user?.role === 'siswa'
      ? 'Siswa'
      : 'Orang Tua';

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-[100dvh] bg-gradient-to-b from-[#9A3412] via-[#B45309] to-[#A16207] text-white flex flex-col transition-all duration-300 ease-in-out shrink-0 shadow-lg no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${collapsedDesktop ? 'lg:w-20' : 'w-64'}`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/15 bg-black/10">
          <div className="flex items-center gap-3 overflow-hidden">
            <img
              src="/logo.png"
              alt="Logo BHC COURSE"
              className="w-9 h-9 rounded-xl object-contain bg-white p-0.5 shadow-xs shrink-0"
            />
            {!collapsedDesktop && (
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-white truncate tracking-tight">BHC COURSE</p>
                <p className="text-[10px] text-amber-100/90 truncate uppercase tracking-wider font-semibold">
                  Brilliant House Course
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-white hover:bg-black/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Info Mini */}
        {!collapsedDesktop && (
          <div className="px-4 py-3.5 border-b border-white/15 bg-black/15 space-y-2.5">
            <div className="flex items-center gap-2.5">
              {user?.foto ? (
                <img
                  src={getAssetUrl(user.foto)}
                  alt={user?.nama}
                  className="w-9 h-9 rounded-full object-cover border border-white/30 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-white/20 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {String(user?.nama || 'U').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{user?.nama}</p>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-100">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-black/20" />
                  {roleBadgeLabel}
                </span>
              </div>
            </div>
            {(user?.role === 'owner' || user?.role === 'admin') && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-amber-100/80 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  placeholder="Cari menu..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-black/20 border border-white/15 text-xs text-white placeholder:text-amber-100/70 focus:outline-none focus:bg-black/30"
                />
              </div>
            )}
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
          {groups.map((group) => {
            const isOpen = !group.collapsible || openGroups[group.title] !== false;
            return (
              <div key={group.title}>
                {!collapsedDesktop && (
                  <button
                    type="button"
                    onClick={() => group.collapsible && toggleGroup(group.title)}
                    className="w-full flex items-center justify-between px-2.5 mb-1.5 text-[10px] font-bold tracking-wider text-amber-100/80 uppercase hover:text-white transition-colors"
                  >
                    <span>{group.title}</span>
                    {group.collapsible && (
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? '' : '-rotate-90'}`} />
                    )}
                  </button>
                )}

                {isOpen && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.to === '/ortu' || item.to === '/dashboard' || item.to === '/pengaturan'}
                          className={({ isActive }) =>
                            `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                              isActive
                                ? 'bg-white text-[#9A3412] font-bold shadow-md'
                                : 'text-white/90 hover:bg-black/15 hover:text-white'
                            }`
                          }
                          title={collapsedDesktop ? item.label : undefined}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {!collapsedDesktop && <span className="truncate">{item.label}</span>}
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Sign Out */}
        <div className="p-3 border-t border-white/15 bg-black/10">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-white bg-black/15 hover:bg-red-950/45 hover:text-rose-100 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsedDesktop && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 lg:px-6 flex items-center justify-between no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsedDesktop((v) => !v)}
              className="hidden lg:inline-flex p-2 rounded-xl text-slate-500 hover:bg-slate-100"
              aria-label="Toggle sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base lg:text-lg font-bold text-slate-900 truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <span className="hidden md:inline text-xs font-medium text-slate-500">
              {formatTanggalLengkap(new Date())}
            </span>
            <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-amber-100 text-orange-700 flex items-center justify-center font-bold text-xs shrink-0">
                {user?.nama?.[0]?.toUpperCase() || 'U'}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs font-bold text-slate-800">{user?.nama}</p>
                <p className="text-[11px] text-slate-500">{roleBadgeLabel}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Keluar"
                className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="sm:hidden">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1400px] w-full mx-auto print:p-0 print:max-w-none">{children}</main>
      </div>
    </div>
  );
}
