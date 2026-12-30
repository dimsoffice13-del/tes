/**
 * Panel Editor Visual
 * Memudahkan pengguna mengganti gambar (upload dari perangkat atau URL)
 * dan mengubah seluruh tulisan langsung di browser, lalu export ke config.js.
 */

(function () {
  const drawer = document.getElementById("editor-drawer");
  const editorBody = document.getElementById("editor-body");
  const toggleBtn = document.getElementById("edit-toggle-btn");
  const closeBtn = document.getElementById("editor-close-btn");
  const saveBtn = document.getElementById("ed-save-local");
  const exportBtn = document.getElementById("ed-export-config");
  const resetBtn = document.getElementById("ed-reset");

  // Sembunyikan tombol Edit dari penerima; hanya muncul jika URL mengandung ?edit=1 atau menekan Ctrl+Shift+E
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get("edit") === "1" || urlParams.get("edit") === "true") {
    toggleBtn.style.display = "inline-flex";
  }

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.shiftKey && (e.key === "E" || e.key === "e")) {
      e.preventDefault();
      toggleBtn.style.display = "inline-flex";
      renderEditor();
      drawer.classList.add("open");
    }
  });

  let draft = null;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getByPath(obj, path) {
    return path.split(".").reduce((acc, k) => (acc ? acc[k] : undefined), obj);
  }

  function setByPath(obj, path, value) {
    const keys = path.split(".");
    let cur = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      cur = cur[keys[i]];
    }
    cur[keys[keys.length - 1]] = value;
  }

  // Kompres gambar yang diupload agar ringan disimpan di localStorage / config.js
  function compressImageFile(file, maxWidth = 1000, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const cx = c.getContext("2d");
          cx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL("image/jpeg", quality));
        };
        img.onerror = reject;
        img.src = ev.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function textField(label, path, isTextarea = false) {
    const val = getByPath(draft, path) ?? "";
    if (isTextarea) {
      return `
        <div class="ed-field">
          <label>${label}</label>
          <textarea data-path="${path}">${String(val).replace(/</g, "&lt;")}</textarea>
        </div>
      `;
    }
    return `
      <div class="ed-field">
        <label>${label}</label>
        <input type="text" data-path="${path}" value="${String(val).replace(/"/g, "&quot;")}" />
      </div>
    `;
  }

  function photoField(label, path, withNotes = true) {
    const item = getByPath(draft, path);
    const imgUrl = typeof item === "string" ? item : item.image;
    const imgPath = typeof item === "string" ? path : `${path}.image`;

    return `
      <div class="ed-photo-row">
        <img class="ed-thumb" src="${imgUrl}" alt="${label}" data-thumb="${imgPath}" />
        <div style="flex:1; min-width:0;">
          <div style="font-size:12px; font-weight:600; margin-bottom:4px;">${label}</div>
          <input type="text" data-path="${imgPath}" value="${String(imgUrl).replace(/"/g, "&quot;")}" placeholder="URL atau path gambar" style="width:100%; padding:5px 8px; border-radius:5px; border:1px solid rgba(255,255,255,0.2); background:rgba(0,0,0,0.35); color:#fff; font-size:11px;" />
          <label class="ed-upload-btn">
            📁 Ganti dari Perangkat
            <input type="file" accept="image/*" data-upload-path="${imgPath}" style="display:none;" />
          </label>
          ${
            withNotes && typeof item === "object"
              ? `
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:6px;">
                  <input type="text" data-path="${path}.caption" value="${String(item.caption || "").replace(/"/g, "&quot;")}" placeholder="Caption" style="padding:5px 7px; border-radius:5px; border:1px solid rgba(255,255,255,0.18); background:rgba(0,0,0,0.3); color:#fff; font-size:11px;" />
                  <input type="text" data-path="${path}.backNote" value="${String(item.backNote || "").replace(/"/g, "&quot;")}" placeholder="Catatan belakang" style="padding:5px 7px; border-radius:5px; border:1px solid rgba(255,255,255,0.18); background:rgba(0,0,0,0.3); color:#fff; font-size:11px;" />
                </div>
              `
              : ""
          }
        </div>
      </div>
    `;
  }

  function renderEditor() {
    draft = clone(window.NewYearApp.getConfig());

    const paragraphsText = (draft.letter.paragraphs || []).join("\n\n");
    const leftWishesText = (draft.wishes.leftWishes || []).join("\n");
    const rightWishesText = (draft.wishes.rightWishes || []).join("\n");

    editorBody.innerHTML = `
      <div class="ed-group">
        <h4>1. Umum &amp; Hitung Mundur</h4>
        ${textField("Judul Tab Browser", "meta.pageTitle")}
        ${textField("Tanggal Target (YYYY-MM-DDTHH:mm:ss)", "meta.targetDate")}
        <div class="ed-field" style="display:flex; align-items:center; gap:8px; margin-top:6px;">
          <input type="checkbox" id="ed-lock-cd" ${draft.meta.lockUntilCountdownEnds ? "checked" : ""} />
          <label for="ed-lock-cd" style="margin:0; cursor:pointer;">Kunci tombol sampai hitungan mundur habis</label>
        </div>
        ${textField("Nama Pasangan", "meta.partnerName")}
        ${textField("Nama Anda (Pengirim)", "meta.senderName")}
        ${textField("Teks Atas Countdown", "countdown.eyebrow")}
        ${textField("Subjudul Countdown", "countdown.subtitle")}
        ${textField("Teks Tombol Kejutan", "countdown.buttonText")}
      </div>

      <div class="ed-group">
        <h4>2. Halaman Pembuka (Hero)</h4>
        ${textField("Judul Besar (gunakan Enter untuk baris baru)", "hero.title", true)}
        ${photoField("Foto Latar Hero", "hero.image", false)}
      </div>

      <div class="ed-group">
        <h4>3. Amplop &amp; Surat Cinta</h4>
        ${photoField("Polaroid Atas 1", "letter.topPolaroids.0")}
        ${photoField("Polaroid Atas 2", "letter.topPolaroids.1")}
        ${textField("Teks Ajakan Buka Amplop", "letter.envelopePrompt")}
        ${textField("Judul Surat", "letter.heading")}
        <div class="ed-field">
          <label>Isi Surat (pisahkan paragraf dengan baris kosong)</label>
          <textarea id="ed-letter-paras" style="min-height:130px;">${paragraphsText.replace(/</g, "&lt;")}</textarea>
        </div>
      </div>

      <div class="ed-group">
        <h4>4. Galeri Momen 1 (3 Foto)</h4>
        ${textField("Judul Galeri 1", "gallery1.title")}
        ${textField("Subjudul Galeri 1", "gallery1.subtitle")}
        ${textField("Deskripsi Galeri 1", "gallery1.description", true)}
        ${photoField("Foto 1", "gallery1.photos.0")}
        ${photoField("Foto 2", "gallery1.photos.1")}
        ${photoField("Foto 3", "gallery1.photos.2")}
      </div>

      <div class="ed-group">
        <h4>5. Galeri Momen 2 (4 Foto)</h4>
        ${textField("Judul Galeri 2", "gallery2.title")}
        ${textField("Subjudul Galeri 2", "gallery2.subtitle")}
        ${textField("Deskripsi Galeri 2", "gallery2.description", true)}
        ${photoField("Foto 1", "gallery2.photos.0")}
        ${photoField("Foto 2", "gallery2.photos.1")}
        ${photoField("Foto 3", "gallery2.photos.2")}
        ${photoField("Foto 4", "gallery2.photos.3")}
      </div>

      <div class="ed-group">
        <h4>6. Harapan Tahun Baru</h4>
        ${textField("Judul Harapan", "wishes.title")}
        <div class="ed-field">
          <label>Harapan Sisi Kiri (1 baris = 1 kartu)</label>
          <textarea id="ed-left-wishes">${leftWishesText.replace(/</g, "&lt;")}</textarea>
        </div>
        <div class="ed-field">
          <label>Harapan Sisi Kanan (1 baris = 1 kartu)</label>
          <textarea id="ed-right-wishes">${rightWishesText.replace(/</g, "&lt;")}</textarea>
        </div>
      </div>

      <div class="ed-group">
        <h4>7. Lagu Kita (Spotify &amp; Musik Latar)</h4>
        ${textField("Judul Bagian", "song.title")}
        ${textField("Judul Lagu", "song.songTitle")}
        ${textField("Nama Penyanyi", "song.artistName")}
        ${textField("Link Spotify (Track / Playlist)", "song.spotifyUrl")}
        ${textField("Link MP3 Musik Latar (Kosong = Melodi Romantis Bawaan)", "song.audioUrl")}
        ${photoField("Foto Polaroid Lagu", "song.polaroidImage", false)}
        ${textField("Caption Polaroid Lagu", "song.polaroidCaption")}
      </div>

      <div class="ed-group">
        <h4>8. Janji Tahun Depan (Terkirim ke Anda)</h4>
        ${textField("Judul Janji", "promise.title")}
        ${textField("Subjudul Janji", "promise.subtitle", true)}
        ${textField("Pertanyaan Spesial (Pilihan Iya/Tidak)", "promise.specialQuestion", true)}
        ${textField("Nomor WhatsApp Anda (cth: 6281234567890)", "promise.whatsappNumber")}
        ${textField("Web3Forms Access Key (Auto-kirim ke Email)", "promise.web3formsAccessKey")}
        ${textField("Webhook Formspree/Kustom (Opsional)", "promise.webhookUrl")}
      </div>

      <div class="ed-group">
        <h4>9. Halaman Penutup</h4>
        ${photoField("Foto Penutup", "closing.image", false)}
        ${textField("Kalimat Penutup", "closing.caption")}
      </div>
    `;

    // Bind checkbox kunci countdown
    const lockCdEl = document.getElementById("ed-lock-cd");
    if (lockCdEl) {
      lockCdEl.addEventListener("change", () => {
        draft.meta.lockUntilCountdownEnds = lockCdEl.checked;
      });
    }

    // Bind input teks biasa
    editorBody.querySelectorAll("[data-path]").forEach((el) => {
      el.addEventListener("input", () => {
        setByPath(draft, el.dataset.path, el.value);
        const thumb = editorBody.querySelector(`[data-thumb="${el.dataset.path}"]`);
        if (thumb) thumb.src = el.value;
      });
    });

    // Bind upload foto lokal
    editorBody.querySelectorAll("input[type='file'][data-upload-path]").forEach((fileInput) => {
      fileInput.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          const dataUrl = await compressImageFile(file);
          const p = fileInput.dataset.uploadPath;
          setByPath(draft, p, dataUrl);
          const textInp = editorBody.querySelector(`input[type="text"][data-path="${p}"]`);
          if (textInp) textInp.value = dataUrl;
          const thumb = editorBody.querySelector(`[data-thumb="${p}"]`);
          if (thumb) thumb.src = dataUrl;
        } catch (err) {
          alert("Gagal memproses gambar. Coba gambar lain ya.");
        }
      });
    });
  }

  function syncSpecialTextareas() {
    const parasEl = document.getElementById("ed-letter-paras");
    if (parasEl) {
      draft.letter.paragraphs = parasEl.value
        .split(/\n\s*\n/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const leftEl = document.getElementById("ed-left-wishes");
    if (leftEl) {
      draft.wishes.leftWishes = leftEl.value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const rightEl = document.getElementById("ed-right-wishes");
    if (rightEl) {
      draft.wishes.rightWishes = rightEl.value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }

  toggleBtn.addEventListener("click", () => {
    renderEditor();
    drawer.classList.add("open");
  });

  closeBtn.addEventListener("click", () => {
    drawer.classList.remove("open");
  });

  saveBtn.addEventListener("click", () => {
    syncSpecialTextareas();
    window.NewYearApp.applyConfig(draft);
    drawer.classList.remove("open");
  });

  exportBtn.addEventListener("click", () => {
    syncSpecialTextareas();
    window.NewYearApp.applyConfig(draft);
    const content = `// File konfigurasi hasil edit visual\nwindow.NEW_YEAR_CONFIG = ${JSON.stringify(draft, null, 2)};\n`;
    const blob = new Blob([content], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "config.js";
    a.click();
    URL.revokeObjectURL(url);
  });

  resetBtn.addEventListener("click", () => {
    if (confirm("Kembalikan semua tulisan & gambar ke bawaan awal config.js?")) {
      window.NewYearApp.resetConfig();
      renderEditor();
    }
  });
})();
