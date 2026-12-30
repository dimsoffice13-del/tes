/**
 * Aplikasi Interaktif Kejutan Tahun Baru
 * Menangani navigasi layar, hitung mundur, kembang api interaktif,
 * amplop surat, polaroid 3D flip/zoom, pemutar musik, dan form janji.
 */

(function () {
  const STORAGE_KEY = "new_year_surprise_custom_config_v1";

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  // Jadwal kunci selalu diambil dari config.js, bukan dari data tersimpan di browser
  function enforceLock(c) {
    const file = (window.NEW_YEAR_CONFIG || {}).meta || {};
    c.meta = Object.assign({}, c.meta, {
      targetDate: file.targetDate,
      lockUntilCountdownEnds: file.lockUntilCountdownEnds
    });
    return c;
  }

  function loadActiveConfig() {
    const base = deepClone(window.NEW_YEAR_CONFIG || {});
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return enforceLock(Object.assign(base, parsed));
      }
    } catch (e) {
      console.warn("Gagal membaca config tersimpan:", e);
    }
    return base;
  }

  let cfg = loadActiveConfig();
  let currentScreen = 0;
  let countdownTimer = null;
  let isMusicPlaying = false;
  let selectedTags = new Set();
  let promiseChoice = ""; // "", "Iya", atau "Tidak"

  const stage = document.getElementById("app-stage");
  const dotNav = document.getElementById("dot-nav");
  const bgAudio = document.getElementById("bg-audio");
  const musicBtn = document.getElementById("music-toggle-btn");
  const musicLabel = document.getElementById("music-label");

  // =========================================================================
  // 1. PARTIKEL & KEMBANG API INTERAKTIF (CANVAS)
  // =========================================================================
  function initParticles() {
    const container = document.getElementById("floating-particles");
    container.innerHTML = "";
    for (let i = 0; i < 26; i++) {
      const dot = document.createElement("span");
      dot.className = "spark-dot";
      const size = Math.random() * 6 + 3;
      dot.style.width = `${size}px`;
      dot.style.height = `${size}px`;
      dot.style.left = `${Math.random() * 100}%`;
      dot.style.animationDuration = `${Math.random() * 10 + 9}s`;
      dot.style.animationDelay = `${Math.random() * 10}s`;
      container.appendChild(dot);
    }
  }

  const canvas = document.getElementById("fireworks-canvas");
  const ctx = canvas.getContext("2d");
  let particles = [];

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function launchFirework(x, y, count = 38) {
    const palette = ["#f5d08a", "#fff3d6", "#ff8fab", "#ffb3c6", "#ffffff", "#ffd166"];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = Math.random() * 4.5 + 1.8;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1,
        decay: Math.random() * 0.018 + 0.012,
        size: Math.random() * 2.6 + 1.2,
        color: palette[Math.floor(Math.random() * palette.length)]
      });
    }
  }

  function burstCelebration() {
    const positions = [
      [window.innerWidth * 0.25, window.innerHeight * 0.3],
      [window.innerWidth * 0.75, window.innerHeight * 0.28],
      [window.innerWidth * 0.5, window.innerHeight * 0.42]
    ];
    positions.forEach(([px, py], idx) => {
      setTimeout(() => launchFirework(px, py, 48), idx * 220);
    });
  }

  function animateFireworks() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles = particles.filter((p) => p.alpha > 0.02);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.045; // gravitasi lembut
      p.vx *= 0.985;
      p.alpha -= p.decay;

      ctx.save();
      ctx.globalAlpha = Math.max(p.alpha, 0);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    requestAnimationFrame(animateFireworks);
  }
  animateFireworks();

  // Klik di mana saja (selain tombol/input) memunculkan kembang api kecil
  document.addEventListener("click", (e) => {
    if (e.target.closest("button, input, textarea, aside, .polaroid-scene, .wish-note, iframe")) return;
    launchFirework(e.clientX, e.clientY, 26);
  });

  // =========================================================================
  // 2. PEMUTAR MUSIK LATAR (MP3 ATAU KOTAK MUSIK ROMANTIS BAWAAN)
  // =========================================================================
  let audioCtx = null;
  let musicBoxInterval = null;
  let melodyStep = 0;

  // Melodi lembut kotak musik romantis (progresi hangat C - G - Am - F)
  const ROMANTIC_NOTES = [
    523.25, 659.25, 783.99, 1046.5, 783.99, 659.25,
    392.00, 493.88, 587.33, 783.99, 587.33, 493.88,
    440.00, 523.25, 659.25, 880.00, 659.25, 523.25,
    349.23, 440.00, 523.25, 698.46, 523.25, 440.00
  ];

  function playSoftNote(freq) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.065, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 1.4);
  }

  function startMusicBox() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    if (musicBoxInterval) clearInterval(musicBoxInterval);
    playSoftNote(ROMANTIC_NOTES[melodyStep % ROMANTIC_NOTES.length]);
    melodyStep++;
    musicBoxInterval = setInterval(() => {
      playSoftNote(ROMANTIC_NOTES[melodyStep % ROMANTIC_NOTES.length]);
      melodyStep++;
    }, 520);
  }

  function stopMusicBox() {
    if (musicBoxInterval) {
      clearInterval(musicBoxInterval);
      musicBoxInterval = null;
    }
  }

  function setupAudio() {
    if (cfg.song && cfg.song.audioUrl) {
      bgAudio.src = cfg.song.audioUrl;
    } else {
      bgAudio.removeAttribute("src");
    }
    musicBtn.style.display = "inline-flex";
  }

  function tryPlayAudio() {
    if (cfg.song && cfg.song.audioUrl) {
      stopMusicBox();
      bgAudio
        .play()
        .then(() => {
          isMusicPlaying = true;
          musicBtn.classList.add("active");
          musicLabel.textContent = "Musik Aktif";
        })
        .catch(() => {});
    } else {
      bgAudio.pause();
      startMusicBox();
      isMusicPlaying = true;
      musicBtn.classList.add("active");
      musicLabel.textContent = "Musik Aktif";
    }
  }

  function pauseAllAudio() {
    bgAudio.pause();
    stopMusicBox();
    isMusicPlaying = false;
    musicBtn.classList.remove("active");
    musicLabel.textContent = "Musik Jeda";
  }

  musicBtn.addEventListener("click", () => {
    if (isMusicPlaying) {
      pauseAllAudio();
    } else {
      tryPlayAudio();
    }
  });

  // =========================================================================
  // 3. HELPER KOMPONEN HTML
  // =========================================================================
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildPolaroid(photo) {
    const img = escapeHtml(photo.image);
    const caption = escapeHtml(photo.caption || "");
    const backNote = escapeHtml(photo.backNote || "Kenangan manis bersamamu ♡");
    return `
      <div class="polaroid-scene" data-img="${img}" data-caption="${caption}">
        <button class="zoom-badge" type="button" title="Perbesar Foto" aria-label="Perbesar Foto">🔍</button>
        <div class="polaroid-card">
          <div class="polaroid-front">
            <img src="${img}" alt="${caption}" loading="lazy" />
            <div class="polaroid-caption">${caption}</div>
          </div>
          <div class="polaroid-back">
            <span class="polaroid-back-label">Catatan Kecil ♡</span>
            <p>"${backNote}"</p>
          </div>
        </div>
      </div>
    `;
  }

  function extractSpotifyEmbedUrl(url) {
    if (!url) return "";
    const match = url.match(/open\.spotify\.com\/(?:embed\/)?(track|playlist|album|episode)\/([A-Za-z0-9]+)/);
    if (match && match[1] && match[2]) {
      return `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0`;
    }
    return url;
  }

  function spawnFloatingHearts(x, y, count = 12) {
    const icons = ["♡", "♥", "💖", "✨", "🌷"];
    for (let i = 0; i < count; i++) {
      const el = document.createElement("span");
      el.className = "floating-heart";
      el.textContent = icons[Math.floor(Math.random() * icons.length)];
      el.style.left = `${x + (Math.random() - 0.5) * 140}px`;
      el.style.top = `${y + (Math.random() - 0.5) * 50}px`;
      el.style.animationDelay = `${Math.random() * 0.25}s`;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1800);
    }
  }

  function tulipBouquetSvg() {
    return `
      <svg width="190" height="240" viewBox="0 0 200 260" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Buket Tulip">
        <!-- Kertas Pembungkus -->
        <path d="M48 128 L100 245 L152 128 Z" fill="#efe2d3" stroke="#d9c4ad" stroke-width="2"/>
        <path d="M62 128 L100 245 L138 128 Z" fill="#f7eee4"/>
        <!-- Tangkai -->
        <path d="M100 130 L100 72" stroke="#3f7d44" stroke-width="5" stroke-linecap="round"/>
        <path d="M95 132 L72 80" stroke="#3f7d44" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M105 132 L128 80" stroke="#3f7d44" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M88 135 L58 98" stroke="#4d8f52" stroke-width="4" stroke-linecap="round"/>
        <path d="M112 135 L142 98" stroke="#4d8f52" stroke-width="4" stroke-linecap="round"/>
        <!-- Daun -->
        <ellipse cx="76" cy="118" rx="14" ry="6" transform="rotate(-35 76 118)" fill="#4d8f52"/>
        <ellipse cx="124" cy="118" rx="14" ry="6" transform="rotate(35 124 118)" fill="#4d8f52"/>
        <!-- Tulip Tengah -->
        <path d="M84 68 C84 42, 116 42, 116 68 C116 82, 84 82, 84 68 Z" fill="#d93848"/>
        <path d="M92 50 L100 62 L108 50" stroke="#ff9aa2" stroke-width="2" fill="none"/>
        <!-- Tulip Kiri -->
        <path d="M56 76 C52 52, 82 48, 86 74 C88 86, 58 90, 56 76 Z" fill="#e84a5f"/>
        <!-- Tulip Kanan -->
        <path d="M114 74 C118 48, 148 52, 144 76 C142 90, 112 86, 114 74 Z" fill="#e84a5f"/>
        <!-- Tulip Samping -->
        <path d="M44 96 C40 76, 66 74, 70 94 C72 104, 46 106, 44 96 Z" fill="#ff758f"/>
        <path d="M130 94 C134 74, 160 76, 156 96 C154 106, 128 104, 130 94 Z" fill="#ff758f"/>
        <!-- Pita -->
        <rect x="84" y="162" width="32" height="10" rx="5" fill="#b82535"/>
        <circle cx="100" cy="167" r="6" fill="#d93848"/>
      </svg>
    `;
  }

  // =========================================================================
  // 4. RENDER SEMUA LAYAR
  // =========================================================================
  function renderApp() {
    document.title = (cfg.meta && cfg.meta.pageTitle) || "Kejutan Tahun Baru ♡";
    setupAudio();

    const screensHtml = [
      // 0: COUNTDOWN
      `
      <section class="screen" data-screen="0">
        <div class="container-narrow">
          <p class="eyebrow-italic">${escapeHtml(cfg.countdown.eyebrow)}</p>
          <div class="countdown-grid" aria-live="polite">
            <div class="cd-unit"><span id="cd-days" class="cd-value">00</span><span class="cd-label">Hari</span></div>
            <span class="cd-colon">:</span>
            <div class="cd-unit"><span id="cd-hours" class="cd-value">00</span><span class="cd-label">Jam</span></div>
            <span class="cd-colon">:</span>
            <div class="cd-unit"><span id="cd-mins" class="cd-value">00</span><span class="cd-label">Menit</span></div>
            <span class="cd-colon">:</span>
            <div class="cd-unit"><span id="cd-secs" class="cd-value">00</span><span class="cd-label">Detik</span></div>
          </div>
          <p class="cd-subtitle">${escapeHtml(cfg.countdown.subtitle)}</p>
          <button id="open-surprise-btn" class="pill-btn">${escapeHtml(cfg.countdown.buttonText)}</button>
          <p id="cd-lock-msg" class="cd-lock-msg"></p>
        </div>
      </section>
      `,

      // 1: HERO COVER
      `
      <section class="screen screen-hero" data-screen="1">
        <div class="hero-bg" style="background-image: url('${escapeHtml(cfg.hero.image)}')"></div>
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <h1 class="script-title">${escapeHtml(cfg.hero.title)}</h1>
          <div class="nav-actions">
            <button class="pill-btn next-btn">${escapeHtml(cfg.hero.buttonText || "Lanjut")} →</button>
          </div>
        </div>
      </section>
      `,

      // 2: ENVELOPE & LETTER
      `
      <section class="screen" data-screen="2">
        <div class="container-narrow">
          <div class="letter-top-polaroids">
            ${buildPolaroid(cfg.letter.topPolaroids[0])}
            <span class="sticker-accent" aria-hidden="true">🥂</span>
            ${buildPolaroid(cfg.letter.topPolaroids[1])}
          </div>

          <div id="envelope-wrapper" class="envelope-wrapper">
            <button id="envelope-btn" class="envelope-btn" type="button" aria-label="Buka Amplop Surat">
              <div class="envelope-flap"></div>
              <div class="envelope-seal">♡</div>
            </button>
            <p class="envelope-prompt">${escapeHtml(cfg.letter.envelopePrompt)}</p>
          </div>

          <div id="letter-paper" class="letter-paper">
            <h2 class="letter-heading">${escapeHtml(cfg.letter.heading)}</h2>
            <div class="letter-body">
              ${(cfg.letter.paragraphs || [])
                .map((p, idx) => `<p style="animation-delay:${idx * 0.22}s">${escapeHtml(p)}</p>`)
                .join("")}
            </div>
            <div class="nav-actions">
              <button class="pill-btn back-btn prev-btn">← Kembali</button>
              <button class="pill-btn next-btn">${escapeHtml(cfg.letter.buttonText || "Lanjut")} →</button>
            </div>
          </div>
        </div>
      </section>
      `,

      // 3: GALLERY 1
      `
      <section class="screen" data-screen="3">
        <div class="container-wide">
          <h2 class="section-heading">${escapeHtml(cfg.gallery1.title)}</h2>
          <p class="section-subheading">${escapeHtml(cfg.gallery1.subtitle)}</p>
          <div class="gallery-row-3">
            ${(cfg.gallery1.photos || []).map(buildPolaroid).join("")}
          </div>
          <p class="gallery-hint">${escapeHtml(cfg.gallery1.hint)}</p>
          <p class="gallery-desc">${escapeHtml(cfg.gallery1.description)}</p>
          <div class="nav-actions">
            <button class="pill-btn back-btn prev-btn">← Kembali</button>
            <button class="pill-btn next-btn">${escapeHtml(cfg.gallery1.buttonText || "Lanjut")} →</button>
          </div>
        </div>
      </section>
      `,

      // 4: GALLERY 2
      `
      <section class="screen" data-screen="4">
        <div class="container-wide">
          <h2 class="section-heading">${escapeHtml(cfg.gallery2.title)}</h2>
          <p class="section-subheading">${escapeHtml(cfg.gallery2.subtitle)}</p>
          <div class="gallery-row-4">
            ${(cfg.gallery2.photos || []).map(buildPolaroid).join("")}
          </div>
          <p class="gallery-desc">${escapeHtml(cfg.gallery2.description)}</p>
          <div class="nav-actions">
            <button class="pill-btn back-btn prev-btn">← Kembali</button>
            <button class="pill-btn next-btn">${escapeHtml(cfg.gallery2.buttonText || "Lanjut")} →</button>
          </div>
        </div>
      </section>
      `,

      // 5: WISHES
      `
      <section class="screen" data-screen="5">
        <div class="container-wide">
          <h2 class="section-heading">${escapeHtml(cfg.wishes.title)}</h2>
          <div class="wishes-layout">
            <div class="wishes-col">
              ${(cfg.wishes.leftWishes || []).map((w) => `<div class="wish-note" title="Klik untuk tandai favorit">${escapeHtml(w)}</div>`).join("")}
            </div>
            <div class="bouquet-center">${tulipBouquetSvg()}</div>
            <div class="wishes-col">
              ${(cfg.wishes.rightWishes || []).map((w) => `<div class="wish-note" title="Klik untuk tandai favorit">${escapeHtml(w)}</div>`).join("")}
            </div>
          </div>
          <div class="nav-actions">
            <button class="pill-btn back-btn prev-btn">← Kembali</button>
            <button class="pill-btn next-btn">${escapeHtml(cfg.wishes.buttonText || "Lanjut")} →</button>
          </div>
        </div>
      </section>
      `,

      // 6: OUR SONG (SPOTIFY)
      `
      <section class="screen" data-screen="6">
        <div class="container-wide">
          <h2 class="script-title" style="font-size: clamp(46px, 7vw, 76px);">${escapeHtml(cfg.song.title)}</h2>
          <div class="song-stage">
            <div class="song-frame">
              <span class="ribbon-bow" aria-hidden="true">🎀</span>
              <div class="spotify-embed-box">
                <iframe
                  src="${escapeHtml(extractSpotifyEmbedUrl(cfg.song.spotifyUrl || cfg.song.youtubeUrl))}"
                  title="${escapeHtml(cfg.song.songTitle)}"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                ></iframe>
              </div>
              <div class="song-meta">
                <span><strong>${escapeHtml(cfg.song.songTitle)}</strong> — ${escapeHtml(cfg.song.artistName)}</span>
                <span>Spotify ♡</span>
              </div>
            </div>
            <div class="song-polaroid">
              ${buildPolaroid({
                image: cfg.song.polaroidImage,
                caption: cfg.song.polaroidCaption,
                backNote: "Putar lagu ini setiap kali kamu kangen aku ♡"
              })}
            </div>
          </div>
          <div class="nav-actions">
            <button class="pill-btn back-btn prev-btn">← Kembali</button>
            <button class="pill-btn next-btn">${escapeHtml(cfg.song.buttonText || "Lanjut")} →</button>
          </div>
        </div>
      </section>
      `,

      // 7: PROMISE FOR NEXT YEAR
      `
      <section class="screen" data-screen="7">
        <div class="container-narrow">
          <h2 class="section-heading">${escapeHtml(cfg.promise.title)}</h2>
          <p class="section-subheading">${escapeHtml(cfg.promise.subtitle)}</p>

          <div class="promise-card">
            <div class="special-question-box" id="special-question-box">
              <p class="special-question-quote">"${escapeHtml(cfg.promise.specialQuestion || "maukah kamu menjaga hatimu demi aku dan aku satu satunya dihatiku")}?"</p>
              <div class="yes-no-arena" id="yes-no-arena">
                <button type="button" id="btn-yes-heart" class="btn-yes-heart">${escapeHtml(cfg.promise.yesButtonText || "Iya, aku mau ♡")}</button>
                <button type="button" id="btn-no-dodge" class="btn-no-dodge">${escapeHtml(cfg.promise.noButtonText || "Tidak")}</button>
              </div>
              <p id="tease-msg" class="tease-msg"></p>
            </div>

            <div class="quick-tags" id="quick-tags">
              ${(cfg.promise.quickTags || [])
                .map((tag) => `<button type="button" class="tag-chip" data-tag="${escapeHtml(tag)}">+ ${escapeHtml(tag)}</button>`)
                .join("")}
            </div>
            <textarea id="promise-input" class="promise-textarea" placeholder="${escapeHtml(cfg.promise.placeholder)}"></textarea>
            <div style="display:flex; gap:10px; align-items:center; margin-top:16px; flex-wrap:wrap;">
              <button id="submit-promise-btn" type="button" class="pill-btn primary">${escapeHtml(cfg.promise.submitButtonText)}</button>
            </div>
            <div id="promise-result" class="promise-result"></div>
          </div>

          <div class="nav-actions">
            <button class="pill-btn back-btn prev-btn">← Kembali</button>
            <button class="pill-btn next-btn">${escapeHtml(cfg.promise.buttonText || "Lanjut")} →</button>
          </div>
        </div>
      </section>
      `,

      // 8: CLOSING
      `
      <section class="screen" data-screen="8">
        <div class="container-narrow">
          <div class="closing-stage">
            <div class="closing-polaroid">
              ${buildPolaroid({
                image: cfg.closing.image,
                caption: "forever us ♡",
                backNote: cfg.closing.caption
              })}
            </div>
            <span class="closing-sticker-left" aria-hidden="true">🌷</span>
            <span class="closing-sticker-right" aria-hidden="true">🧸</span>
          </div>
          <p class="eyebrow-italic" style="margin-top: 12px;">${escapeHtml(cfg.closing.caption)}</p>
          <div class="nav-actions">
            <button class="pill-btn back-btn prev-btn">← Kembali</button>
            <button id="replay-btn" class="pill-btn">${escapeHtml(cfg.closing.replayButtonText)}</button>
          </div>
        </div>
      </section>
      `
    ];

    stage.innerHTML = screensHtml.join("");
    renderDotNav(screensHtml.length);
    bindScreenEvents();
    goToScreen(currentScreen, false);
    startCountdown();
  }

  function isSurpriseLocked() {
    return Boolean(cfg.meta && cfg.meta.lockUntilCountdownEnds && !isCountdownFinished());
  }

  function renderDotNav(total) {
    dotNav.innerHTML = Array.from({ length: total })
      .map((_, i) => `<button type="button" data-goto="${i}" aria-label="Halaman ${i + 1}"></button>`)
      .join("");
    dotNav.style.display = isSurpriseLocked() ? "none" : "";
    dotNav.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (isSurpriseLocked()) return;
        goToScreen(Number(btn.dataset.goto));
      });
    });
  }

  function goToScreen(index, triggerFx = true) {
    const screens = stage.querySelectorAll(".screen");
    if (!screens.length) return;
    if (index > 0 && isSurpriseLocked()) {
      currentScreen = 0;
    } else {
      currentScreen = Math.max(0, Math.min(index, screens.length - 1));
    }

    screens.forEach((s, i) => {
      s.classList.toggle("active", i === currentScreen);
    });
    dotNav.style.display = isSurpriseLocked() ? "none" : "";
    dotNav.querySelectorAll("button").forEach((b, i) => {
      b.classList.toggle("active", i === currentScreen);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (triggerFx && (currentScreen === 1 || currentScreen === 4 || currentScreen === 8)) {
      burstCelebration();
    }
  }

  // =========================================================================
  // 5. HITUNG MUNDUR (COUNTDOWN)
  // =========================================================================
  function isCountdownFinished() {
    const target = new Date(cfg.meta.targetDate).getTime();
    return Number.isNaN(target) || Date.now() >= target;
  }

  function startCountdown() {
    if (countdownTimer) clearInterval(countdownTimer);

    function update() {
      const target = new Date(cfg.meta.targetDate).getTime();
      const diff = Math.max(0, target - Date.now());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);

      const dEl = document.getElementById("cd-days");
      const hEl = document.getElementById("cd-hours");
      const mEl = document.getElementById("cd-mins");
      const sEl = document.getElementById("cd-secs");
      if (dEl) dEl.textContent = String(days).padStart(2, "0");
      if (hEl) hEl.textContent = String(hours).padStart(2, "0");
      if (mEl) mEl.textContent = String(mins).padStart(2, "0");
      if (sEl) sEl.textContent = String(secs).padStart(2, "0");

      const openBtn = document.getElementById("open-surprise-btn");
      if (openBtn) {
        const locked = Boolean(cfg.meta.lockUntilCountdownEnds && diff > 0);
        openBtn.classList.toggle("locked", locked);
        openBtn.textContent = locked
          ? `🔒 ${cfg.countdown.buttonText}`
          : cfg.countdown.buttonText;
        dotNav.style.display = locked ? "none" : "";
      }
    }

    update();
    countdownTimer = setInterval(update, 1000);
  }

  // =========================================================================
  // 6. EVENT INTERAKTIF SETIAP HALAMAN
  // =========================================================================
  function bindScreenEvents() {
    // Tombol Buka Kejutan
    const openBtn = document.getElementById("open-surprise-btn");
    const lockMsg = document.getElementById("cd-lock-msg");
    if (openBtn) {
      openBtn.addEventListener("click", () => {
        if (cfg.meta.lockUntilCountdownEnds && !isCountdownFinished()) {
          lockMsg.textContent = cfg.countdown.lockedMessage || "Tunggu sampai waktu habis ya ♡";
          openBtn.classList.remove("shake-anim");
          void openBtn.offsetWidth;
          openBtn.classList.add("shake-anim");
          return;
        }
        tryPlayAudio();
        burstCelebration();
        goToScreen(1);
      });
    }

    // Next & Prev buttons
    stage.querySelectorAll(".next-btn").forEach((btn) => {
      btn.addEventListener("click", () => goToScreen(currentScreen + 1));
    });
    stage.querySelectorAll(".prev-btn").forEach((btn) => {
      btn.addEventListener("click", () => goToScreen(currentScreen - 1));
    });

    // Replay
    const replayBtn = document.getElementById("replay-btn");
    if (replayBtn) {
      replayBtn.addEventListener("click", () => goToScreen(0));
    }

    // Amplop Surat Interaktif
    const envBtn = document.getElementById("envelope-btn");
    const envWrap = document.getElementById("envelope-wrapper");
    const letterPaper = document.getElementById("letter-paper");
    if (envBtn && letterPaper) {
      envBtn.addEventListener("click", () => {
        envBtn.classList.add("opening");
        launchFirework(window.innerWidth / 2, window.innerHeight * 0.45, 36);
        setTimeout(() => {
          envWrap.style.display = "none";
          letterPaper.classList.add("open");
        }, 460);
      });
    }

    // Polaroid 3D Flip & Lightbox Zoom
    const lightbox = document.getElementById("lightbox");
    const lbImg = document.getElementById("lightbox-img");
    const lbCap = document.getElementById("lightbox-caption");

    stage.querySelectorAll(".polaroid-scene").forEach((scene) => {
      scene.addEventListener("click", (e) => {
        if (e.target.closest(".zoom-badge")) {
          lbImg.src = scene.dataset.img;
          lbCap.textContent = scene.dataset.caption;
          lightbox.classList.add("open");
          return;
        }
        scene.classList.toggle("flipped");
      });
    });

    // Wish notes klik untuk tandai hati
    stage.querySelectorAll(".wish-note").forEach((note) => {
      note.addEventListener("click", () => {
        note.classList.toggle("liked");
        if (note.classList.contains("liked")) {
          const rect = note.getBoundingClientRect();
          launchFirework(rect.left + rect.width / 2, rect.top + rect.height / 2, 18);
        }
      });
    });

    // Janji Tahun Depan (Pertanyaan Spesial Iya/Tidak + Kejahilan Kecil + Auto-Send)
    const tagChips = stage.querySelectorAll(".tag-chip");
    const promiseInput = document.getElementById("promise-input");
    const submitPromiseBtn = document.getElementById("submit-promise-btn");
    const promiseResult = document.getElementById("promise-result");

    const yesBtn = document.getElementById("btn-yes-heart");
    const noBtn = document.getElementById("btn-no-dodge");
    const arena = document.getElementById("yes-no-arena");
    const teaseMsg = document.getElementById("tease-msg");

    promiseChoice = "";
    let dodgeCount = 0;
    const MAX_DODGES = 3;
    const TEASE_LINES = [
      "Eits, nggak kena~ yakin nih mau pencet Tidak? 😜",
      "Tombolnya lagi lari-larian nih! Coba tangkap kalau bisa 🏃‍♂️💨",
      "Sekali lagi deh... masa tega nolak aku? 🥺"
    ];

    async function sendBackgroundNotification(subject, messageBody) {
      let sent = false;
      if (cfg.promise.web3formsAccessKey) {
        try {
          const res = await fetch("https://api.web3forms.com/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              access_key: cfg.promise.web3formsAccessKey,
              subject,
              from_name: cfg.meta.partnerName || "Pasanganmu",
              message: messageBody
            })
          });
          if (res.ok) sent = true;
        } catch (err) {
          console.warn("Web3Forms gagal:", err);
        }
      }
      if (cfg.promise.webhookUrl) {
        try {
          const res = await fetch(cfg.promise.webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              subject,
              partner: cfg.meta.partnerName,
              choice: promiseChoice,
              promise: messageBody,
              sentAt: new Date().toISOString()
            })
          });
          if (res.ok) sent = true;
        } catch (err) {
          console.warn("Webhook gagal:", err);
        }
      }
      return sent;
    }

    function acceptYesChoice(sourceBtn) {
      promiseChoice = "Iya";
      const rect = (sourceBtn || arena).getBoundingClientRect();
      spawnFloatingHearts(rect.left + rect.width / 2, rect.top, 16);
      burstCelebration();
      if (arena) {
        arena.innerHTML = `<div class="yes-confirmed-banner">💍 ${escapeHtml(cfg.promise.yesConfirmedText || "Yeay! Janji terkunci di hati selamanya ♡")}</div>`;
      }
      if (teaseMsg) teaseMsg.textContent = "";
      sendBackgroundNotification(
        `💍 ${cfg.meta.partnerName || "Dia"} menjawab IYA!`,
        `Pertanyaan: "${cfg.promise.specialQuestion}"\nJawaban: ✅ ${cfg.promise.yesButtonText || "Iya, aku mau ♡"}`
      );
    }

    function confirmNoChoice() {
      promiseChoice = "Tidak";
      if (arena) {
        arena.innerHTML = `<div class="yes-confirmed-banner" style="border-color: rgba(248,241,235,0.45); color: var(--cream);">${escapeHtml(cfg.promise.noConfirmedText || "Oke deh, jawabanmu dicatat 🥺♡")}</div>`;
      }
      if (teaseMsg) teaseMsg.textContent = "";
      sendBackgroundNotification(
        `💌 ${cfg.meta.partnerName || "Dia"} menjawab Tidak`,
        `Pertanyaan: "${cfg.promise.specialQuestion}"\nJawaban: ❌ ${cfg.promise.noButtonText || "Tidak"}`
      );
    }

    function showFinalNoConfirm() {
      if (!arena) return;
      if (teaseMsg) {
        teaseMsg.textContent = "Hmm... beneran yakin nih pilih Tidak? Hati aku nanti sedih loh 😢";
      }
      arena.innerHTML = `
        <button type="button" id="btn-yes-reconsider" class="btn-yes-heart" style="transform:scale(1.1);">Gajadi, Iya aja ♡</button>
        <button type="button" id="btn-no-final" class="btn-no-dodge" style="font-size:12px; opacity:0.8;">Tetap Pilih Tidak</button>
      `;
      document.getElementById("btn-yes-reconsider").addEventListener("click", (e) => acceptYesChoice(e.target));
      document.getElementById("btn-no-final").addEventListener("click", confirmNoChoice);
    }

    function handleNoPrank() {
      if (!noBtn || !arena) return;
      if (dodgeCount < MAX_DODGES) {
        dodgeCount++;
        noBtn.style.position = "absolute";
        noBtn.style.zIndex = "5";
        if (yesBtn) {
          const scale = Math.min(1.22, 1 + dodgeCount * 0.07);
          yesBtn.style.transform = `scale(${scale})`;
        }

        const arenaRect = arena.getBoundingClientRect();
        const yesRect = yesBtn ? yesBtn.getBoundingClientRect() : null;
        const btnW = noBtn.offsetWidth || 90;
        const btnH = noBtn.offsetHeight || 40;
        const maxX = Math.max(16, arenaRect.width - btnW - 8);
        const maxY = Math.max(8, arenaRect.height - btnH - 4);

        // Cari posisi acak yang tidak menumpuk di atas tombol Iya (setelah tombol Iya bergeser ke tengah)
        let chosenX = 0;
        let chosenY = 0;
        for (let attempt = 0; attempt < 20; attempt++) {
          const candX = Math.round(Math.random() * maxX);
          const candY = Math.round(Math.random() * maxY);
          chosenX = candX;
          chosenY = candY;
          if (!yesRect) break;
          const absX = arenaRect.left + candX;
          const absY = arenaRect.top + candY;
          const overlaps =
            absX < yesRect.right + 16 &&
            absX + btnW > yesRect.left - 16 &&
            absY < yesRect.bottom + 10 &&
            absY + btnH > yesRect.top - 10;
          if (!overlaps) break;
        }

        noBtn.style.left = `${chosenX}px`;
        noBtn.style.top = `${chosenY}px`;
        if (teaseMsg) {
          teaseMsg.textContent = TEASE_LINES[dodgeCount - 1] || TEASE_LINES[0];
        }
      } else {
        showFinalNoConfirm();
      }
    }

    if (noBtn) {
      noBtn.addEventListener("mouseenter", () => {
        if (dodgeCount < MAX_DODGES) handleNoPrank();
      });
      noBtn.addEventListener("click", (e) => {
        e.preventDefault();
        handleNoPrank();
      });
    }

    if (yesBtn) {
      yesBtn.addEventListener("click", (e) => acceptYesChoice(e.target));
    }

    selectedTags.clear();
    tagChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        const tag = chip.dataset.tag;
        if (selectedTags.has(tag)) {
          selectedTags.delete(tag);
          chip.classList.remove("selected");
        } else {
          selectedTags.add(tag);
          chip.classList.add("selected");
        }
      });
    });

    if (submitPromiseBtn) {
      submitPromiseBtn.addEventListener("click", async () => {
        const typed = (promiseInput.value || "").trim();
        const tagsList = Array.from(selectedTags);
        if (!promiseChoice && !typed && tagsList.length === 0) {
          promiseResult.innerHTML = "Jawab dulu pertanyaan di atas atau tulis janjimu ya sayang ♡";
          promiseResult.classList.add("show");
          return;
        }

        const choiceLine =
          promiseChoice === "Iya"
            ? `💍 Jawaban untuk "${cfg.promise.specialQuestion}":\n✅ ${cfg.promise.yesButtonText || "Iya, aku mau ♡"}`
            : promiseChoice === "Tidak"
              ? `💌 Jawaban untuk "${cfg.promise.specialQuestion}":\n❌ ${cfg.promise.noButtonText || "Tidak"}`
              : "";

        const fullPromise = [
          choiceLine,
          tagsList.length ? `✨ Pilihan janji:\n- ${tagsList.join("\n- ")}` : "",
          typed ? `💌 Pesan dariku:\n"${typed}"` : ""
        ]
          .filter(Boolean)
          .join("\n\n");

        burstCelebration();

        const autoSent = await sendBackgroundNotification(
          `💌 Janji Tahun Baru dari ${cfg.meta.partnerName || "Pasanganmu"}`,
          fullPromise
        );

        // Siapkan link WhatsApp
        const waNumber = String(cfg.promise.whatsappNumber || "").replace(/[^0-9]/g, "");
        const waText = encodeURIComponent(
          `Hai ${cfg.meta.senderName || "Sayang"}! Ini janjiku untuk tahun baru kita ♡:\n\n${fullPromise}`
        );
        const waUrl = waNumber ? `https://wa.me/${waNumber}?text=${waText}` : "";

        promiseResult.innerHTML = `
          <div><strong>Janji kita sudah tersimpan ♡</strong></div>
          <p style="margin:8px 0 12px; opacity:0.9;">${
            autoSent
              ? "Jawaban & janjimu sudah otomatis terkirim ke email aku! Kamu juga bisa kirim lewat WhatsApp di bawah:"
              : "Klik tombol di bawah untuk langsung mengirim jawaban & janjimu ke WhatsApp aku ya:"
          }</p>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${
              waUrl
                ? `<a href="${waUrl}" target="_blank" rel="noopener" class="pill-btn primary" style="text-decoration:none;">Kirim via WhatsApp 💬</a>`
                : ""
            }
            <button type="button" id="copy-promise-btn" class="pill-btn" style="font-size:13px; padding:8px 16px;">Salin Teks Janji 📋</button>
          </div>
        `;
        promiseResult.classList.add("show");

        const copyBtn = document.getElementById("copy-promise-btn");
        if (copyBtn) {
          copyBtn.addEventListener("click", () => {
            navigator.clipboard?.writeText(fullPromise);
            copyBtn.textContent = "Tersalin ✓";
          });
        }
      });
    }
  }

  // Lightbox Close
  const lightbox = document.getElementById("lightbox");
  document.getElementById("lightbox-close").addEventListener("click", () => lightbox.classList.remove("open"));
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) lightbox.classList.remove("open");
  });

  // Expose untuk Editor Visual
  window.NewYearApp = {
    getConfig: () => cfg,
    applyConfig: (newCfg) => {
      cfg = deepClone(newCfg);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      } catch (e) {
        alert("Foto terlalu besar untuk disimpan di browser, silakan pakai Download config.js ya!");
      }
      enforceLock(cfg);
      renderApp();
    },
    resetConfig: () => {
      localStorage.removeItem(STORAGE_KEY);
      cfg = deepClone(window.NEW_YEAR_CONFIG || {});
      renderApp();
    }
  };

  initParticles();
  renderApp();
})();
