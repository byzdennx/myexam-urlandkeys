# API Documentation — myexam-urlandkey

Dokumentasi lengkap endpoint API untuk backend **myexam-urlandkey** yang kompatibel dengan klien Android **MyExam Student** dan konsol manajemen sekolah.

Base URL (Development): `http://localhost:3000`  
Base URL (Railway / Production): `https://<domain-railway-anda>.app`

---

## 1. Public Endpoints (Klien Android & Pendaftaran)

### A. GET `/api/views`
Digunakan oleh aplikasi Android **MyExam Student** untuk mengambil daftar URL server mandiri berdasarkan kode akses sekolah.

- **Query Parameters**:
  - `keys` (opsional): Kode akses sekolah (contoh: `?keys=MYX-8K4P2M9Q` atau `?keys=` untuk semua sekolah aktif). Pencocokan bersifat *case-insensitive* (`trim().toUpperCase()`).
- **Response `200 OK` (Jika `keys` dikosongkan)**:
  Mengembalikan array seluruh sekolah dengan `active: true`.
  ```json
  [
    {
      "access_key": "MYX-8K4P2M9Q",
      "url": "https://exam.sman1nusantara.sch.id",
      "school_name": "SMA Negeri 1 Nusantara",
      "active": true
    }
  ]
  ```
- **Response `200 OK` (Jika `keys` diisi dan ditemukan)**:
  Mengembalikan array berisi 1 objek sekolah yang cocok.
- **Response `404 Not Found` (Jika kode tidak ditemukan atau nonaktif)**:
  ```json
  {
    "error": "Kode akses tidak ditemukan."
  }
  ```

---

### B. POST `/api/req`
Digunakan oleh sekolah atau pihak ketiga untuk mengajukan pendaftaran server mandiri baru agar masuk ke antrean inbox.

- **Query / Body Parameters**:
  - `nama_sekolah` (string, wajib): Nama lengkap sekolah (2–120 karakter).
  - `url_server` (string, wajib): URL server ujian mandiri (harus valid dengan protokol `http://` atau `https://`).
  - `access_code` (string, wajib): Kode akses yang diinginkan (3–40 karakter, huruf kapital/angka/simbol aman).
- **Contoh Request**:
  `POST /api/req?nama_sekolah=SMA%20Negeri%203%20Cendekia&url_server=https://exam.sman3cendekia.sch.id&access_code=MYX-3C9D2E7F`
- **Response `201 Created`**:
  ```json
  {
    "message": "Permintaan berhasil masuk ke inbox.",
    "data": {
      "id": "req-3a1f9e2b",
      "nama_sekolah": "SMA Negeri 3 Cendekia",
      "url_server": "https://exam.sman3cendekia.sch.id",
      "access_code": "MYX-3C9D2E7F",
      "created_at": "2026-12-08T10:15:00.000Z",
      "status": "pending"
    }
  }
  ```
- **Response `400 Bad Request`**: Jika parameter tidak lengkap atau format URL/kode akses tidak valid.

---

## 2. Dashboard & Inbox Management Endpoints

### A. GET `/api/inbox`
Mengambil semua daftar permintaan pendaftaran sekolah yang masuk melalui endpoint `/api/req`.
- **Response `200 OK`**:
  Array objek `InboxEntry`.

---

### B. POST `/api/inbox/:id/approve`
Menyetujui dan menambahkan sekolah dari inbox ke direktori aktif dengan 1 klik.
- **Body Parameters (Opsional / Override)**:
  - `nama_sekolah`, `url_server`, `access_code`, `active` (boolean).
- **Response `201 Created`**:
  ```json
  {
    "school": {
      "access_key": "MYX-3C9D2E7F",
      "url": "https://exam.sman3cendekia.sch.id",
      "school_name": "SMA Negeri 3 Cendekia",
      "active": true
    },
    "inboxItem": {
      "id": "req-3a1f9e2b",
      "status": "added"
    }
  }
  ```

---

### C. DELETE `/api/inbox/:id`
Menghapus permintaan dari inbox.
- **Response `200 OK`**:
  `{ "deleted": "req-3a1f9e2b" }`

---

## 3. Direktori Sekolah (CRUD Konsol)

- **GET `/api/schools`**: Mengambil seluruh daftar sekolah.
- **POST `/api/schools`**: Menambah sekolah baru secara manual.
- **PUT `/api/schools/:accessKey`**: Memperbarui data sekolah.
- **PATCH `/api/schools/:accessKey/toggle`**: Mengubah status aktif/nonaktif sekolah.
- **DELETE `/api/schools/:accessKey`**: Menghapus sekolah dari direktori.

---

## 4. System & Healthcheck

- **GET `/api/health`**: Memeriksa kesehatan server.
  - **Response `200 OK`**: `{ "ok": true, "service": "myexam-urlandkey" }`
