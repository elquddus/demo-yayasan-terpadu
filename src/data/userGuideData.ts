export type UserGuideRoleKey = 'guru' | 'wali';

export interface GuideStep {
  title: string;
  detail: string;
}

export interface GuideChapter {
  id: string;
  number: string;
  title: string;
  summary: string;
  unitScope?: string;
  steps: GuideStep[];
  tips?: string[];
}

export interface GuideFaqItem {
  question: string;
  answer: string;
}

export interface RoleUserGuide {
  key: UserGuideRoleKey;
  title: string;
  shortLabel: string;
  audience: string;
  subtitle: string;
  quickHighlights: string[];
  chapters: GuideChapter[];
  faqs: GuideFaqItem[];
}

export const USER_GUIDE_GURU: RoleUserGuide = {
  key: 'guru',
  title: 'Panduan Pengguna Portal Guru, Ustadz & Staf',
  shortLabel: 'Guru & Staf',
  audience: 'Guru RA, Pengajar Halaqah TPA & Staf/Karyawan',
  subtitle:
    'Panduan lengkap operasional harian pegawai dan pengajar: presensi masuk harian guru/staf berbasis GPS, absensi kelas/halaqah, jurnal & setoran mengaji, tabungan RA, kalender akademik, serta komunikasi wali murid.',
  quickHighlights: [
    'Presensi masuk harian Guru, Ustadz & Staf (Check-in 1x/hari) lengkap dengan jam WIB & verifikasi lokasi GPS',
    'Login cepat dengan Nomor WhatsApp terdaftar + PIN 6 digit atau akun Gmail resmi',
    'Absensi siswa/santri & jurnal harian otomatis tersinkronisasi ke Admin & Portal Wali Murid',
    'Riwayat kehadiran pribadi bulanan & ekspor rekap absensi kelas format Excel (.xlsx) & PDF',
  ],
  chapters: [
    {
      id: 'guru-login-pwa',
      number: '01',
      title: 'Cara Masuk (Login) & Memasang Aplikasi di HP (PWA)',
      summary:
        'Akses aplikasi melalui tautan browser resmi atau pasang ke layar utama HP agar lebih cepat dibuka seperti aplikasi biasa.',
      steps: [
        {
          title: 'Buka Tautan Aplikasi & Pilih Tab Login Guru / Pengurus',
          detail:
            'Buka tautan Portal Pendidikan Cendekia Nusantara di Chrome (Android) atau Safari (iPhone). Pilih metode masuk menggunakan Nomor WhatsApp + PIN 6 digit (atau akun Gmail/username yang didaftarkan Admin).',
        },
        {
          title: 'Masukkan Nomor WhatsApp & PIN 6 Digit',
          detail:
            'Ketik nomor WhatsApp aktif Anda yang sudah terdaftar di data Guru/Pegawai (misalnya 0812xxxxxxxx) lalu masukkan PIN 6 digit. Sistem otomatis mengenali peran (Guru RA, Ustadz TPA, atau Staf/Karyawan) beserta unit penempatan Anda.',
        },
        {
          title: 'Aktifkan Opsi "Tetap Masuk di Perangkat Ini"',
          detail:
            'Biarkan centang sesi tetap aktif agar Anda tidak perlu login ulang setiap pagi saat membuka aplikasi di HP pribadi.',
        },
        {
          title: 'Pasang Aplikasi (Install PWA) & Aktifkan Notifikasi',
          detail:
            'Klik ikon menu garis tiga (hamburger) di pojok kanan atas, pilih "Install Aplikasi" untuk menambahkan ikon ke layar utama HP, lalu aktifkan Notifikasi Push agar langsung mendapat pemberitahuan saat ada izin sakit dari wali murid atau pengumuman baru.',
        },
      ],
      tips: [
        'Penggunaan lewat browser biasa maupun aplikasi PWA terpasang menggunakan data yang sama secara real-time.',
        'Jika mengampu lebih dari satu kelas/halaqah, Anda dapat berpindah kelas lewat pemilih kelas di bagian atas atau bilah samping.',
      ],
    },
    {
      id: 'guru-presensi-pegawai',
      number: '02',
      title: 'Presensi Masuk Harian Guru, Ustadz & Staf (Check-in GPS)',
      summary:
        'Catat kehadiran harian Anda sendiri sekali setiap hari kerja lengkap dengan jam kedatangan resmi WIB dan verifikasi radius lokasi sekolah berbasis GPS perangkat.',
      unitScope: 'Guru RA, Ustadz TPA & Staf/Karyawan',
      steps: [
        {
          title: 'Buka Menu "Presensi Saya" (Guru/Ustadz) atau "Presensi Masuk Harian" (Staf)',
          detail:
            'Bagi Guru RA & Ustadz/Ustadzah TPA, buka tab "Presensi Saya" di menu navigasi utama. Bagi Staf & Karyawan, kartu "Presensi Masuk Harian" langsung tampil di bagian paling atas halaman Portal Staf begitu Anda login.',
        },
        {
          title: 'Pastikan Izin Lokasi (GPS) Aktif untuk Verifikasi Area Sekolah',
          detail:
            'Saat halaman presensi dibuka, sistem otomatis mendeteksi posisi GPS perangkat Anda untuk menghitung jarak terhadap titik lokasi sekolah. Jika lokasi belum terbaca atau ingin memperbarui posisi saat sudah tiba di sekolah, tekan tombol "Perbarui GPS" hingga status menunjukkan "Di Area Sekolah".',
        },
        {
          title: 'Pilih Status Kehadiran (Hadir / Izin / Sakit) & Kirim Check-in',
          detail:
            'Pilih salah satu status kehadiran: "Hadir", "Izin", atau "Sakit". Jika memilih "Hadir", tekan tombol "Absen Hadir (Check-in)" (atau "Absen Masuk Hari Ini" pada Portal Staf). Jika memilih "Izin" atau "Sakit", isi kolom "Keterangan Singkat" (minimal 3 karakter, misalnya alasan izin atau kondisi sakit) lalu tekan "Kirim Keterangan Izin/Sakit".',
        },
        {
          title: 'Cek Status Terkunci & Pantau Riwayat Kehadiran Bulanan',
          detail:
            'Setelah berhasil terkirim, jam masuk resmi WIB, status kehadiran, serta status lokasi GPS ("Di Area Sekolah", "Luar Area", atau "Lokasi Tidak Aktif") langsung tersimpan dan tombol terkunci ("Presensi Terkunci (1x/Hari)"). Gulir ke bagian "Riwayat Kehadiran" untuk melihat rekap Hadir, Izin, dan Sakit pribadi per bulan beserta pemilih bulan.',
        },
      ],
      tips: [
        'Presensi pegawai hanya bisa dilakukan 1 kali per hari dan jam kedatangan diambil otomatis dari waktu resmi server WIB (Asia/Jakarta) sehingga tidak dipengaruhi jam HP.',
        'Data presensi yang Anda kirim otomatis masuk secara real-time ke menu Rekap Presensi Pegawai milik Pembina Yayasan, Admin, dan Kepala Unit (RA/TPA).',
        'Apabila status GPS menampilkan "Lokasi Tidak Aktif" karena izin browser ditolak, aktifkan layanan Lokasi di pengaturan HP/browser lalu tekan "Perbarui GPS" sebelum menekan tombol Check-in. Anda tetap bisa mengirim presensi bila darurat, namun status lokasi akan tercatat sesuai kondisi GPS saat itu.',
      ],
    },
    {
      id: 'guru-absensi',
      number: '03',
      title: 'Mengisi Absensi Harian Siswa/Santri & Konfirmasi Izin Wali',
      summary:
        'Setiap absensi kelas yang Anda simpan langsung masuk ke rekap Admin/Kepala Unit dan langsung terlihat di layar HP Wali Murid.',
      unitScope: 'Khusus Guru RA & Pengajar TPA',
      steps: [
        {
          title: 'Buka Menu Absensi Harian & Pilih Tanggal',
          detail:
            'Masuk ke tab "Absensi". Secara bawaan sistem menampilkan hari belajar aktif hari ini. Anda dapat menggeser tanggal bila perlu memeriksa atau melengkapi absensi hari sebelumnya.',
        },
        {
          title: 'Tandai Status Kehadiran Setiap Siswa / Santri',
          detail:
            'Pilih status kehadiran untuk masing-masing anak: Hadir, Sakit, Izin, atau Alpa. Anda juga dapat memakai tombol "Hadirkan Semua" terlebih dahulu lalu mengubah anak yang tidak hadir agar lebih cepat.',
        },
        {
          title: 'Konfirmasi Pengajuan Izin / Sakit dari Wali Murid',
          detail:
            'Jika ada orang tua yang mengirim izin sakit/berhalangan dari Portal Wali, daftar pengajuan akan muncul di bagian atas halaman Absensi. Tekan tombol "Konfirmasi" agar status kehadiran anak otomatis tercatat sebagai Sakit atau Izin.',
        },
        {
          title: 'Tandai Hari Libur / Kegiatan Khusus (Jika Diperlukan)',
          detail:
            'Apabila kelas diliburkan atau sedang ada kegiatan luar kelas, gunakan tombol opsi Hari Libur pada halaman Absensi agar tidak tercatat sebagai Alpa. Hari libur nasional dari Kalender Akademik juga ditandai otomatis.',
        },
      ],
      tips: [
        'Perubahan absensi tersimpan otomatis ke server dan cloud begitu tombol status ditekan — tidak perlu khawatir data hilang saat ganti HP.',
        'Jika sedang di area sinyal lemah, catatan absensi tersimpan sementara di perangkat lalu otomatis tersinkronkan saat internet kembali lancar.',
      ],
    },
    {
      id: 'guru-jurnal',
      number: '04',
      title: 'Jurnal Harian, Buku Penghubung & Setoran Mengaji',
      summary:
        'Catat perkembangan hafalan, capaian Iqro/Al-Qur\'an, dan pesan buku penghubung harian agar orang tua ikut mendampingi di rumah.',
      unitScope: 'Khusus Guru RA & Pengajar TPA',
      steps: [
        {
          title: 'Buka Tab Jurnal Harian / Buku Penghubung',
          detail:
            'Pilih tab "Jurnal" pada menu utama, lalu pilih nama siswa/santri yang ingin dicatat perkembangannya hari ini.',
        },
        {
          title: 'Isi Progres Mengaji & Hafalan',
          detail:
            'Untuk Unit RA, catat hafalan surat pendek/doa, progres Iqro, suasana hati (mood) anak, dan catatan aktivitas. Untuk Unit TPA, isi jenis setoran (Iqro atau Al-Qur\'an), halaman/surat/ayat, kualitas kelancaran bacaan, serta catatan muroja\'ah.',
        },
        {
          title: 'Tulis Pesan Buku Penghubung & Simpan',
          detail:
            'Tambahkan pesan singkat untuk orang tua di kolom Buku Penghubung (misalnya pengingat perlengkapan besok atau latihan baca di rumah), lalu klik "Simpan Jurnal". Orang tua langsung menerima pembaruan secara real-time.',
        },
      ],
      tips: [
        'Data level mengaji (Iqro / Al-Qur\'an) yang diperbarui juga dapat disesuaikan melalui tombol edit profil siswa/santri di daftar kelas.',
      ],
    },
    {
      id: 'guru-tabungan',
      number: '05',
      title: 'Mengelola Tabungan Santri (Khusus Unit RA)',
      summary:
        'Catat setoran tabungan harian/wajib santri dan konfirmasi titipan orang tua sebelum disetorkan ke Bendahara.',
      unitScope: 'Khusus Unit RA',
      steps: [
        {
          title: 'Buka Tab Tabungan Santri',
          detail:
            'Pada Portal Guru RA, pilih menu "Tabungan" untuk melihat daftar saldo Tabungan Wajib dan Tabungan Harian seluruh siswa di kelas Anda.',
        },
        {
          title: 'Input Setoran atau Penarikan Tabungan',
          detail:
            'Pilih nama siswa, tentukan jenis tabungan (Tabungan Wajib atau Tabungan Harian), arah transaksi (Setoran Masuk atau Penarikan), nominal, serta catatan singkat lalu simpan.',
        },
        {
          title: 'Konfirmasi Setoran dari Wali Murid',
          detail:
            'Jika wali murid mengajukan catatan setoran dari aplikasi mereka, statusnya akan tampil "Menunggu Konfirmasi Wali Kelas". Periksa uang titipan yang diterima lalu tekan "Konfirmasi" agar masuk antrean validasi Bendahara.',
        },
      ],
      tips: [
        'Menu Tabungan otomatis tidak ditampilkan pada akun Ustadz/Ustadzah Unit TPA maupun Staf agar tampilan tetap fokus sesuai tugas.',
      ],
    },
    {
      id: 'guru-kalender-rekap',
      number: '06',
      title: 'Kalender Akademik, Pengumuman & Unduh Rekap Kelas',
      summary:
        'Pantau agenda sekolah, hari libur nasional, pengumuman resmi yayasan, dan unduh laporan absensi kelas dengan mudah.',
      steps: [
        {
          title: 'Cek Kalender Akademik & Hari Libur Nasional',
          detail:
            'Buka tab "Kalender" (atau bagian Kalender di Portal Staf) untuk melihat agenda resmi sekolah dan tanggal merah libur nasional lengkap dengan penanggalan Masehi dan Hijriyah. Anda bisa menyaring berdasarkan semester atau kategori kegiatan.',
        },
        {
          title: 'Pantau Pengumuman Resmi & Notulen Rapat',
          detail:
            'Pengumuman terbaru dari Admin/Yayasan tampil di bagian atas portal dan ikon lonceng notifikasi. Anda juga dapat membaca daftar Notulen Rapat yang ditujukan untuk unit Anda atau Semua Pegawai.',
        },
        {
          title: 'Buka Tab Rekap & Unduh Laporan Excel/PDF (Guru/Ustadz)',
          detail:
            'Masuk ke tab "Rekap" untuk meninjau akumulasi kehadiran bulanan per anak (Hadir, Sakit, Izin, Alpa). Tekan tombol "Rekap (.xlsx)" di bilah atas atau tombol ekspor PDF di halaman Rekap untuk mengunduh laporan siap cetak.',
        },
      ],
    },
    {
      id: 'guru-wa-keamanan',
      number: '07',
      title: 'Kirim WhatsApp Wali, Ganti PIN & Keamanan Akun',
      summary:
        'Hubungi orang tua langsung lewat WhatsApp tanpa simpan nomor manual, serta jaga keamanan akun Anda dengan mengganti PIN bawaan.',
      steps: [
        {
          title: 'Kirim Pesan WhatsApp ke Wali Murid (Guru/Ustadz)',
          detail:
            'Buka menu garis tiga (hamburger) di pojok kanan atas, pilih "Kirim WA Wali". Pilih nama wali murid dan template pesan siap pakai (konfirmasi kehadiran, kabar perkembangan, atau pengingat kegiatan), lalu kirim langsung ke WhatsApp.',
        },
        {
          title: 'Segera Ganti PIN Bawaan (6 Digit)',
          detail:
            'Demi keamanan data pribadi dan kelas, buka menu garis tiga -> pilih "Ganti PIN" (atau tombol "Ubah PIN" di pojok kanan atas Portal Staf). Masukkan PIN lama Anda, lalu buat PIN 6 digit baru yang mudah diingat namun aman.',
        },
        {
          title: 'Keluar Akun Jika Memakai Perangkat Bersama',
          detail:
            'Jika suatu saat membuka aplikasi di komputer sekolah atau HP bukan milik pribadi, pastikan selalu menekan "Keluar Akun" setelah selesai bekerja.',
        },
      ],
      tips: [
        'Jika lupa PIN 6 digit, hubungi Admin RA / Kepala TPA untuk mereset PIN akun Anda melalui menu Data Guru & Pegawai.',
      ],
    },
  ],
  faqs: [
    {
      question: 'Mengapa status lokasi presensi saya muncul "Luar Area" atau "Lokasi Tidak Aktif"?',
      answer:
        'Pastikan GPS/Lokasi di HP Anda sudah aktif dan izin lokasi untuk browser/aplikasi telah diizinkan, lalu tekan tombol "Perbarui GPS" saat sudah berada di area sekolah. Jika dibuka lewat jendela pratinjau/in-app browser (misalnya tautan di dalam WhatsApp), buka aplikasi langsung di Chrome/Safari atau lewat ikon aplikasi terpasang (PWA) agar GPS terbaca akurat.',
    },
    {
      question: 'Apakah saya bisa absen masuk dua kali atau mengubah status presensi yang sudah terkirim?',
      answer:
        'Presensi harian guru dan staf dirancang 1 kali per hari dan otomatis terkunci setelah berhasil tercatat untuk menjaga keakuratan jam masuk WIB. Jika terjadi kekeliruan pengisian status (misalnya salah tekan Hadir/Izin/Sakit), silakan informasikan kepada Admin Sekolah atau Kepala Unit Anda.',
    },
    {
      question: 'Apakah absensi guru/staf dan absensi siswa langsung terlihat di Dashboard Admin?',
      answer:
        'Ya. Presensi harian Anda langsung masuk ke Rekap Presensi Pegawai milik Pimpinan & Admin, sementara absensi siswa/santri langsung tersinkronisasi real-time ke Dashboard Admin, Kepala Unit, Pembina, serta Portal Wali Murid.',
    },
    {
      question: 'Bagaimana jika saya lupa PIN 6 digit untuk login?',
      answer:
        'Silakan hubungi Admin Sekolah atau Kepala TPA. Admin dapat mereset PIN Anda dalam hitungan detik, setelah itu Anda bisa masuk kembali dan membuat PIN baru di menu Ganti PIN.',
    },
    {
      question: 'Apakah saya harus mengunduh ulang aplikasi setiap ada pembaruan?',
      answer:
        'Tidak perlu. Aplikasi PWA otomatis memeriksa pembaruan saat dibuka dengan koneksi internet. Cukup tutup lalu buka ulang aplikasi bila diperlukan.',
    },
    {
      question: 'Mengapa saya tidak melihat menu Buku Kas atau data kelas lain?',
      answer:
        'Demi keamanan dan privasi, setiap peran hanya melihat data yang sesuai tugasnya. Guru hanya melihat kelas/halaqah binaannya, Staf melihat presensi & informasi internal yayasan, sedangkan Buku Kas khusus diakses oleh Admin dan Bendahara.',
    },
  ],
};

export const USER_GUIDE_WALI: RoleUserGuide = {
  key: 'wali',
  title: 'Panduan Pengguna Portal Wali Murid (RA & TPA)',
  shortLabel: 'Wali Murid',
  audience: 'Orang Tua / Wali Siswa RA & Santri TPA',
  subtitle:
    'Panduan lengkap untuk Ayah & Bunda: memantau kehadiran ananda, membaca jurnal harian & progres mengaji, cek & bayar SPP/Syahriah, menyalurkan ZISWAF & menghitung zakat, hingga mengirim izin sakit online.',
  quickHighlights: [
    'Login mudah dengan Nomor WhatsApp orang tua yang terdaftar + PIN 6 digit',
    'Satu akun otomatis menampilkan semua profil ananda (Unit RA maupun Unit TPA)',
    'Bayar SPP/Syahriah via transfer atau tunai kantor lengkap dengan Kuitansi Digital (.pdf)',
    'Salurkan Zakat, Infak, Sedekah & Wakaf (ZISWAF), ikut Donatur Tetap & hitung Zakat di Kalkulator Zakat',
    'Kirim izin/sakit online dan pantau jurnal mengaji ananda secara real-time',
  ],
  chapters: [
    {
      id: 'wali-login-pwa',
      number: '01',
      title: 'Cara Masuk (Login) & Memasang Aplikasi di HP (PWA)',
      summary:
        'Masuk cukup menggunakan Nomor WhatsApp yang sudah didaftarkan ke sekolah dan PIN 6 digit, tanpa perlu membuat akun rumit.',
      steps: [
        {
          title: 'Buka Tautan Aplikasi & Pilih Tab Wali Murid',
          detail:
            'Buka tautan Portal Pendidikan Cendekia Nusantara di browser HP (Chrome untuk Android atau Safari untuk iPhone). Pastikan tab "Wali Murid" terpilih di halaman login.',
        },
        {
          title: 'Masukkan Nomor WhatsApp & PIN 6 Digit',
          detail:
            'Ketik nomor WhatsApp Ayah/Bunda yang terdaftar pada data siswa/santri di sekolah (contoh: 0812xxxxxxxx), lalu masukkan PIN 6 digit sementara yang diberikan secara pribadi oleh sekolah.',
        },
        {
          title: 'Centang "Tetap Masuk" Agar Tidak Perlu Login Berulang',
          detail:
            'Aktifkan opsi tetap masuk di perangkat agar setiap kali membuka aplikasi dari HP pribadi, Ayah/Bunda langsung masuk ke halaman beranda ananda.',
        },
        {
          title: 'Pasang Ikon Aplikasi ke Layar Utama (Install PWA)',
          detail:
            'Tekan ikon menu garis tiga (hamburger) di pojok kanan atas -> pilih "Install Aplikasi" (atau di iPhone: tekan tombol Bagikan/Share -> Tambah ke Layar Utama). Aktifkan juga Notifikasi Push agar kabar kehadiran, tagihan, dan pengumuman langsung muncul di layar HP.',
        },
      ],
      tips: [
        'Jika Ayah/Bunda memiliki lebih dari satu anak (misalnya kakak di Unit TPA dan adik di Unit RA) dengan nomor WhatsApp yang sama, semua profil anak otomatis terhubung dalam satu login.',
      ],
    },
    {
      id: 'wali-beranda',
      number: '02',
      title: 'Memahami Halaman Beranda & Ganti Profil Ananda',
      summary:
        'Halaman Beranda merangkum kondisi ananda hari ini dalam satu layar: kehadiran, tagihan berjalan, tabungan RA, pengumuman, dan agenda terdekat.',
      steps: [
        {
          title: 'Berpindah Profil Jika Memiliki Lebih dari 1 Anak',
          detail:
            'Jika terdaftar lebih dari satu anak, gunakan pemilih nama ananda di bagian atas halaman atau bilah samping untuk melihat data masing-masing anak secara terpisah (Unit RA dan Unit TPA).',
        },
        {
          title: 'Cek Ringkasan Status Harian',
          detail:
            'Lihat kartu ringkasan di Beranda untuk mengetahui status kehadiran ananda hari ini, jumlah tagihan SPP/Syahriah yang belum lunas, saldo tabungan (khusus Unit RA), serta catatan jurnal terbaru dari guru.',
        },
        {
          title: 'Baca Pengumuman Sekolah & Perbarui Foto Ananda',
          detail:
            'Pengumuman penting dari Kepala Unit/Yayasan tampil langsung di Beranda dan ikon lonceng notifikasi. Ayah/Bunda juga dapat mengganti foto profil ananda dengan menekan ikon foto di profil ananda (foto otomatis dikompresi ringan agar hemat kuota).',
        },
      ],
    },
    {
      id: 'wali-tagihan-kuitansi',
      number: '03',
      title: 'Cek Tagihan SPP/Syahriah, Pembayaran & Kuitansi Digital',
      summary:
        'Pantau rincian tagihan secara transparan, kirim bukti transfer atau pilih bayar tunai di kantor, lalu unduh kuitansi PDF resmi setelah lunas.',
      steps: [
        {
          title: 'Buka Menu Tagihan',
          detail:
            'Pilih tab "Tagihan" untuk melihat seluruh rincian tagihan ananda (SPP RA / Syahriah TPA, Uang Kegiatan, Ekskul, dll.) lengkap dengan nominal, tanggal jatuh tempo, dan statusnya.',
        },
        {
          title: 'Pilih Tagihan & Metode Pembayaran',
          detail:
            'Centang satu atau beberapa tagihan yang ingin dibayar, lalu klik tombol "Bayar". Tersedia dua pilihan resmi: Transfer Bank ke rekening yayasan atau Bayar Tunai di Kantor Sekolah.',
        },
        {
          title: 'Unggah Bukti Transfer (Untuk Pembayaran Transfer)',
          detail:
            'Jika memilih Transfer Bank, salin nomor rekening resmi yayasan yang tertera, lakukan transfer, lalu unggah foto/tangkapan layar bukti transfer beserta nama pengirim. Status berubah menjadi "Menunggu Verifikasi Bendahara".',
        },
        {
          title: 'Unduh Kuitansi Digital Resmi (.pdf)',
          detail:
            'Begitu Bendahara memverifikasi pembayaran (transfer maupun tunai kantor), status tagihan otomatis menjadi "Lunas" dan Kuitansi Digital resmi tersedia di tombol "Kuitansi" di bagian atas layar untuk dilihat atau diunduh sebagai file PDF.',
        },
      ],
      tips: [
        'Simpan kuitansi PDF di HP Anda sebagai arsip pembayaran resmi keluarga.',
        'Jika memilih Bayar Tunai di Kantor, cukup serahkan uang pembayaran ke Bendahara di sekolah dan status akan langsung diperbarui menjadi Lunas di HP Anda.',
      ],
    },
    {
      id: 'wali-kehadiran-jurnal',
      number: '04',
      title: 'Pantau Kehadiran, Kirim Izin/Sakit & Baca Jurnal Mengaji',
      summary:
        'Tidak perlu bingung saat ananda berhalangan hadir — cukup kirim izin lewat aplikasi dan baca laporan belajar harian dari guru.',
      steps: [
        {
          title: 'Buka Menu Kehadiran & Jurnal',
          detail:
            'Pilih tab "Kehadiran" untuk melihat rekap kehadiran bulanan ananda (Hadir, Sakit, Izin, Alpa) beserta riwayat harian terbaru.',
        },
        {
          title: 'Kirim Pengajuan Izin atau Sakit Secara Online',
          detail:
            'Tekan tombol "Ajukan Izin / Sakit", pilih tanggal, pilih kategori (Sakit atau Izin), dan tuliskan keterangan singkat. Pengajuan langsung masuk ke layar Wali Kelas/Ustadz untuk dikonfirmasi.',
        },
        {
          title: 'Baca Jurnal Harian & Progres Mengaji Ananda',
          detail:
            'Gulir ke bagian Jurnal Harian / Buku Penghubung untuk membaca capaian hafalan surat/doa, perkembangan Iqro atau Al-Qur\'an, kualitas setoran (Unit TPA), suasana hati anak, serta pesan khusus dari guru.',
        },
      ],
    },
    {
      id: 'wali-tabungan',
      number: '05',
      title: 'Memantau & Mengajukan Setoran Tabungan (Khusus Unit RA)',
      summary:
        'Transparansi penuh saldo Tabungan Wajib dan Tabungan Harian ananda beserta riwayat mutasi keluar-masuk.',
      unitScope: 'Khusus Unit RA',
      steps: [
        {
          title: 'Buka Menu Tabungan',
          detail:
            'Pada profil siswa Unit RA, buka tab "Tabungan" untuk melihat saldo terkini Tabungan Wajib dan Tabungan Harian secara terpisah.',
        },
        {
          title: 'Periksa Riwayat Mutasi Tabungan',
          detail:
            'Lihat daftar transaksi lengkap beserta tanggal, nominal, catatan, dan status validasinya (Menunggu Konfirmasi Wali Kelas, Menunggu Validasi Bendahara, atau Tervalidasi).',
        },
        {
          title: 'Ajukan Catatan Setoran Tabungan',
          detail:
            'Gunakan tombol "Catat Setoran" saat menitipkan uang tabungan melalui anak/guru agar tercatat rapi dan segera dikonfirmasi oleh Wali Kelas.',
        },
      ],
      tips: [
        'Khusus santri Unit TPA, menu Tabungan tidak berlaku sehingga halaman lebih ringkas berfokus pada Syahriah, Kehadiran, dan Progres Mengaji.',
      ],
    },
    {
      id: 'wali-ziswaf',
      number: '06',
      title: 'ZISWAF, Kampanye Program Donasi & Kalkulator Zakat',
      summary:
        'Salurkan Zakat, Infak, Sedekah & Wakaf secara mudah, amanah, dan transparan langsung dari Portal Wali Murid lengkap dengan Kalkulator Zakat serta Bukti Setor resmi.',
      steps: [
        {
          title: 'Buka Menu "ZISWAF & Program Donasi" dan Pilih Kampanye Aktif',
          detail:
            'Klik tab "ZISWAF & Program Donasi" pada Portal Wali Murid. Untuk program bertarget (seperti Pengadaan Sarana & Fasilitas Belajar), Ayah/Bunda dapat melihat progress bar dana terkumpul dan jumlah donatur. Untuk program rutin (Sedekah Jumat Berkah, Sedekah Subuh, dan Donatur Tetap), tersedia tombol nominal cepat (Rp10.000, Rp20.000, Rp50.000, Rp100.000, atau Nominal Bebas) serta tombol "Salurkan Sekarang".',
        },
        {
          title: 'Aktifkan Komitmen Donatur Tetap Bulanan',
          detail:
            'Pada program "Donatur Tetap Operasional & Beasiswa Pendidikan", Ayah/Bunda dapat mengaktifkan komitmen donasi bulanan dengan nominal pilihan. Jika pada bulan berjalan belum menyalurkan donasi rutin, portal akan menampilkan kartu pengingat lembut "Waktunya Donasi Rutin Bulan Ini" di halaman utama.',
        },
        {
          title: 'Hitung Kewajiban dengan Tab Kalkulator Zakat',
          detail:
            'Buka tab "Kalkulator Zakat" untuk menghitung Zakat Penghasilan/Profesi (2,5%), Zakat Maal (2,5% dengan acuan Nisab 85 gram emas yang tersinkronisasi dengan pengaturan Bendahara), maupun Zakat Fitrah. Setelah hasil muncul, klik "Salurkan Sekarang" agar nominal dan jenis zakat langsung terisi otomatis di formulir penyaluran.',
        },
        {
          title: 'Isi Formulir Penyaluran, Opsi Hamba Allah & Pilih 3 Metode Pembayaran',
          detail:
            'Nama Wali Murid dan nama Ananda terisi otomatis (tersedia opsi centang "Sembunyikan Nama / Hamba Allah" bila ingin donasi tampil anonim). Pilih salah satu dari 3 metode resmi: (1) Tunai — serahkan langsung ke Bendahara / Tata Usaha di kantor Yayasan dengan status "Menunggu Penerimaan Tunai"; (2) Transfer Bank Mandiri — gunakan tombol "Salin No. Rekening", lakukan transfer, lalu unggah bukti transfer & catatan waktu; atau (3) QRIS Yayasan Cendekia Nusantara — gunakan tombol "Simpan Gambar QRIS ke Galeri", lakukan pembayaran, lalu unggah bukti bayar QRIS.',
        },
        {
          title: 'Pantau Verifikasi & Unduh Bukti Setor ZISWAF',
          detail:
            'Setelah Bendahara Yayasan memverifikasi setoran menjadi "Lunas", donasi otomatis menambah total dana terkumpul pada kampanye terkait dan tombol "Unduh Bukti Setor ZISWAF" langsung tersedia pada riwayat transaksi ZISWAF Ayah/Bunda.',
        },
      ],
      tips: [
        'Pembukuan Dana Zakat dipisahkan secara ketat khusus untuk 8 asnaf/mustahik dan tidak dicampur dengan Dana Infak, Sedekah, maupun Wakaf.',
        'Acuan harga emas per gram pada Kalkulator Zakat selalu mengikuti pembaruan harga emas terkini atau ketetapan resmi Bendahara Yayasan.',
      ],
    },
    {
      id: 'wali-kalender-wa-keamanan',
      number: '07',
      title: 'Kalender Akademik, Chat WhatsApp & Keamanan PIN',
      summary:
        'Pantau jadwal libur sekolah, hubungi guru/bendahara dengan satu klik, dan lindungi privasi data ananda dengan PIN pribadi.',
      steps: [
        {
          title: 'Cek Agenda Sekolah & Hari Libur Nasional',
          detail:
            'Buka tab "Kalender" untuk melihat jadwal kegiatan sekolah, ujian/pembagian rapor, serta tanggal merah libur nasional lengkap dengan kalender Masehi dan Hijriyah.',
        },
        {
          title: 'Hubungi Wali Kelas / Pengajar atau Bendahara via WhatsApp',
          detail:
            'Klik ikon menu garis tiga (hamburger) di pojok kanan atas -> pilih "Chat Wali Kelas / Bendahara" untuk langsung terhubung ke WhatsApp resmi guru atau bendahara unit ananda.',
        },
        {
          title: 'Ganti PIN Sementara Demi Privasi Keluarga',
          detail:
            'Segera ganti PIN sementara setelah pertama kali login dengan kombinasi 6 digit pribadi yang unik (hindari angka berulang atau berurutan). Buka menu garis tiga -> pilih "Ganti PIN", masukkan PIN lama, lalu ketik PIN 6 digit baru pilihan Anda dan simpan.',
        },
      ],
      tips: [
        'Data ananda bersifat pribadi dan hanya dapat dilihat oleh akun Wali Murid yang terhubung dengan nomor WhatsApp resmi orang tua serta pengurus sekolah yang berwenang.',
      ],
    },
  ],
  faqs: [
    {
      question: 'Bagaimana jika nomor WhatsApp saya ganti atau belum terdaftar?',
      answer:
        'Hubungi Admin RA atau Kepala TPA agar nomor WhatsApp terbaru Ayah/Bunda diperbarui di data siswa/santri. Begitu diperbarui, Anda langsung bisa login dengan nomor baru tersebut.',
    },
    {
      question: 'Bagaimana jika lupa PIN 6 digit?',
      answer:
        'Silakan hubungi Wali Kelas atau Admin Sekolah melalui WhatsApp untuk mereset PIN ananda. Setelah direset, Anda bisa masuk lagi dan mengatur PIN pribadi lewat menu Ganti PIN.',
    },
    {
      question: 'Sudah transfer SPP tapi status belum "Lunas", apakah harus transfer ulang?',
      answer:
        'Jangan transfer ulang. Setelah Anda mengunggah bukti transfer, status menjadi "Menunggu Verifikasi Bendahara". Bendahara akan mengecek mutasi rekening lalu menyetujuinya, dan kuitansi PDF otomatis muncul di aplikasi Anda.',
    },
    {
      question: 'Apakah Dana Zakat di menu ZISWAF digabung dengan Infak/Sedekah/Wakaf, dan kapan Bukti Setor ZISWAF tersedia?',
      answer:
        'Tidak digabung. Sistem pembukuan Yayasan memisahkan saldo Dana Zakat (khusus penyaluran 8 asnaf/mustahik) dari Dana Infak, Sedekah, dan Wakaf, sekaligus memisahkan Kas Tunai dan Saldo Bank Mandiri. Begitu Bendahara memverifikasi transaksi Anda menjadi "Lunas", tombol "Unduh Bukti Setor ZISWAF" langsung aktif di riwayat ZISWAF.',
    },
    {
      question: 'Bisakah saya berdonasi tanpa menampilkan nama asli atau mengubah komitmen Donatur Tetap?',
      answer:
        'Bisa. Pada formulir penyaluran ZISWAF, cukup centang opsi "Sembunyikan Nama / Hamba Allah" agar nama Anda tercatat sebagai Hamba Allah. Komitmen Donatur Tetap bulanan juga dapat diaktifkan, diubah nominalnya, atau dinonaktifkan kapan saja di menu ZISWAF & Program Donasi.',
    },
    {
      question: 'Apakah aplikasi ini boros kuota atau memori HP?',
      answer:
        'Sangat hemat. Tampilan aplikasi tersimpan ringan di perangkat, foto dikompresi otomatis di bawah 20 KB, dan aplikasi hanya mengambil data ananda Anda sendiri.',
    },
  ],
};

export const USER_GUIDES: Record<UserGuideRoleKey, RoleUserGuide> = {
  guru: USER_GUIDE_GURU,
  wali: USER_GUIDE_WALI,
};
