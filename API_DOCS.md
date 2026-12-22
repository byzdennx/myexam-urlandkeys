# API Documentation — myexam-urlandkey

Dokumentasi lengkap endpoint API untuk backend **myexam-urlandkey** yang digunakan klien Android **MyExam Student** dan konsol manajemen direktori sekolah.

Base URL (Development): `http://localhost:3000`  
Base URL (Railway / Production): `https://<domain-railway-anda>.app`

---

## 1. Public Endpoints (Klien Android & Pendaftaran Sekolah)

### A. GET `/api/views`
Digunakan oleh aplikasi Android **MyExam Student** untuk mengambil daftar sekolah dan URL server mandiri yang aktif. Tidak memerlukan kode akses—cukup berdasarkan nama sekolah dan URL server.

- **Query Parameters**:
  - `q` (opsional, alias: `search`, `nama_sekolah`): Kata kunci pencarian *case-insensitive* yang mencocokkan `school_name` atau `url`. Jika kosong atau tidak dikirim, mengembalikan seluruh sekolah aktif.
- **Response `200 OK`**:
  Mengembalikan array objek sekolah dengan `active: true`.
  ```json
  [
    {
      "id": "sch-sman1nusantara",
      "school_name": "SMA Negeri 1 Nusantara",
      "url": "https://exam.sman1nusantara.sch.id",
      "support_phone": "021-5550101",
      "active": true
    }
  ]
  ```
- **Response `404 Not Found` (Jika pencarian `q` diisi dan tidak ada sekolah yang cocok)**:
  ```json
  {
    "error": "Sekolah tidak ditemukan."
  }
  ```

---

### B. POST `/api/req`
Digunakan oleh sekolah atau pihak ketiga untuk mengajukan pendaftaran server mandiri baru ke dalam antrean inbox.

- **Query / Body Parameters**:
  - `nama_sekolah` (string, wajib): Nama lengkap sekolah (2–120 karakter).
  - `url_server` (string, wajib): URL server ujian mandiri (harus valid dengan protokol `http://` atau `https://`).
  - `telepon_support` (string, wajib; alias: `no_telp`, `telepon`, `support_phone`): Nomor telepon support sekolah (6–25 karakter).
- **Contoh Request**:
  `POST /api/req?nama_sekolah=SMA%20Negeri%203%20Cendekia&url_server=https://exam.sman3cendekia.sch.id&telepon_support=0813-9000-1122`
- **Response `201 Created`**:
  ```json
  {
    "message": "Permintaan berhasil masuk ke inbox.",
    "data": {
      "id": "req-3a1f9e2b",
      "nama_sekolah": "SMA Negeri 3 Cendekia",
      "url_server": "https://exam.sman3cendekia.sch.id",
      "telepon_support": "0813-9000-1122",
      "created_at": "2026-12-08T10:15:00.000Z",
      "status": "pending"
    }
  }
  ```
- **Response `400 Bad Request`**: Jika parameter tidak lengkap atau format URL / nomor telepon tidak valid.

---

## 2. Dashboard & Inbox Management Endpoints

### A. GET `/api/inbox`
Mengambil semua daftar permintaan pendaftaran sekolah yang masuk melalui endpoint `/api/req`.
- **Response `200 OK`**:
  ```json
  [
    {
      "id": "req-seed-001",
      "nama_sekolah": "SMA Negeri 3 Cendekia",
      "url_server": "https://exam.sman3cendekia.sch.id",
      "telepon_support": "0813-9000-1122",
      "created_at": "2026-12-08T10:15:00.000Z",
      "status": "pending"
    }
  ]
  ```

---

### B. POST `/api/inbox/:id/approve`
Menyetujui dan menambahkan sekolah dari inbox ke direktori aktif dengan 1 klik.
- **Body Parameters (Opsional / Override)**:
  - `nama_sekolah`, `url_server`, `telepon_support`, `active` (boolean).
- **Response `201 Created`**:
  ```json
  {
    "school": {
      "id": "sch-8b12d4e0",
      "school_name": "SMA Negeri 3 Cendekia",
      "url": "https://exam.sman3cendekia.sch.id",
      "support_phone": "0813-9000-1122",
      "active": true
    },
    "inboxItem": {
      "id": "req-seed-001",
      "status": "added"
    }
  }
  ```

---

### C. DELETE `/api/inbox/:id`
Menghapus permintaan dari inbox.
- **Response `200 OK`**:
  `{ "deleted": "req-seed-001" }`

---

## 3. Direktori Sekolah (CRUD Konsol)

- **GET `/api/schools`**: Mengambil seluruh daftar sekolah.
- **POST `/api/schools`**: Menambah sekolah baru (`school_name`, `url`, `support_phone`, `active`).
- **PUT `/api/schools/:id`**: Memperbarui data sekolah berdasarkan `id`.
- **PATCH `/api/schools/:id/toggle`**: Mengubah status aktif/nonaktif sekolah berdasarkan `id`.
- **DELETE `/api/schools/:id`**: Menghapus sekolah dari direktori berdasarkan `id`.

---

## 4. System & Healthcheck

- **GET `/api/health`**: Memeriksa kesehatan server.
  - **Response `200 OK`**: `{ "ok": true, "service": "myexam-urlandkey" }`
