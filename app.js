(() => {
  const state = {
    view: "feed",
    filter: "all",
    search: "",
    likedIds: new Set(),
    savedIds: new Set(),
    selectedSizes: Object.fromEntries(window.PERFUMES.map((p) => [p.id, "50ml"])),
    slideIndex: Object.fromEntries(window.PERFUMES.map((p) => [p.id, 0])),
    comments: Object.fromEntries(window.PERFUMES.map((p) => [p.id, [...p.comments]])),
    bag: [],
    selectedSamples: new Set([window.FREE_SAMPLES[0]]),
    quizStep: 0,
    quizAnswers: {},
    storyIndex: 0,
    storyTimer: null,
  };

  const $ = (sel) => document.querySelector(sel);
  const feedView = $("#feedView");
  const gridView = $("#gridView");
  const savedView = $("#savedView");

  function showToast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.add("hidden"), 2400);
  }

  function updateCounters() {
    $("#savedCountPill").textContent = state.savedIds.size;
    const totalQty = state.bag.reduce((sum, item) => sum + item.qty, 0);
    $("#bagCountPill").textContent = totalQty;
    $("#mobileBagBadge").textContent = totalQty;
  }

  function getFilteredPerfumes() {
    const q = state.search.trim().toLowerCase();
    return window.PERFUMES.filter((p) => {
      if (state.filter !== "all" && p.mood !== state.filter) return false;
      if (!q) return true;
      const haystack = [
        p.name,
        p.family,
        p.caption,
        ...p.hashtags,
        ...p.notes.top,
        ...p.notes.heart,
        ...p.notes.base,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  /* Stories */
  function renderStories() {
    const tray = $("#storiesTray");
    tray.innerHTML = window.STORIES.map(
      (s, idx) => `
      <button class="story-item" data-story-idx="${idx}">
        <div class="story-ring ${s.ring}">
          <img src="${s.image}" alt="${s.label}" />
        </div>
        <span class="story-label">${s.label}</span>
      </button>
    `
    ).join("");

    tray.querySelectorAll(".story-item").forEach((btn) => {
      btn.addEventListener("click", () => openStory(Number(btn.dataset.storyIdx)));
    });
  }

  function openStory(idx) {
    state.storyIndex = idx;
    $("#storyModal").classList.remove("hidden");
    renderCurrentStory();
  }

  function renderCurrentStory() {
    clearTimeout(state.storyTimer);
    const stories = window.STORIES;
    const s = stories[state.storyIndex];
    $("#storyProgressRow").innerHTML = stories
      .map(
        (_, i) => `
      <div class="story-prog-seg">
        <div class="story-prog-fill" style="width:${i < state.storyIndex ? "100%" : i === state.storyIndex ? "100%" : "0%"}; transition:${i === state.storyIndex ? "width 4.5s linear" : "none"}"></div>
      </div>`
      )
      .join("");

    $("#storyTagText").textContent = s.tag;
    $("#storyImg").src = s.image;
    $("#storyTitle").textContent = s.title;
    $("#storySubtitle").textContent = s.subtitle;
    $("#storyCtaBtn").textContent = s.cta;
    $("#storyCtaBtn").onclick = () => {
      closeStory();
      if (s.action === "quiz") {
        openQuizModal();
      } else if (s.perfumeId) {
        setView("feed");
        const el = document.getElementById(`post-${s.perfumeId}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    };

    state.storyTimer = setTimeout(() => {
      if (state.storyIndex < stories.length - 1) {
        state.storyIndex++;
        renderCurrentStory();
      } else {
        closeStory();
      }
    }, 4500);
  }

  function closeStory() {
    clearTimeout(state.storyTimer);
    $("#storyModal").classList.add("hidden");
  }

  /* Post Card HTML */
  function buildPostCardHTML(p) {
    const liked = state.likedIds.has(p.id);
    const saved = state.savedIds.has(p.id);
    const size = state.selectedSizes[p.id];
    const price = p.prices[size];
    const slide = state.slideIndex[p.id] || 0;
    const comments = state.comments[p.id] || [];
    const likeCount = p.likes + (liked ? 1 : 0);

    return `
      <article class="post-card" id="post-${p.id}" data-id="${p.id}">
        <header class="post-head">
          <div class="post-author">
            <div class="post-avatar">
              <img src="${window.BRAND_DATA.logo}" alt="${window.BRAND_DATA.name}" />
            </div>
            <div class="post-author-meta">
              <div class="post-handle-row">
                <span>${window.BRAND_DATA.handle}</span>
                <span class="verified-badge" title="Verified House">✓</span>
              </div>
              <span class="post-sub">${p.location}</span>
            </div>
          </div>
          <span class="conc-pill">${p.subtitle} · ${size.toUpperCase()}</span>
        </header>

        <div class="post-media-stage" data-id="${p.id}">
          <span class="slide-counter">${slide + 1} / 4</span>
          <div class="carousel-track" style="transform: translateX(-${slide * 100}%)">
            <!-- Slide 1: Bottle Photo + Dynamic ML Label + IG Shopping Tag -->
            <div class="carousel-slide">
              <img src="${p.image}" alt="${p.name}" class="hero-bottle-img" />
              <span class="bottle-ml-overlay" style="top:${p.labelTop || "73%"}">${size.toUpperCase()}</span>
              <button class="shop-tag-pill" data-action="to-notes" data-id="${p.id}">
                <span class="tag-dot"></span>
                <span>No. ${p.number} ${p.name} · ₹${price} · View Notes</span>
              </button>
            </div>

            <!-- Slide 2: 30ml / 50ml / 100ml Bottle Size Lineup -->
            <div class="carousel-slide">
              <img src="${p.sizesImage}" alt="${p.name} 30ml, 50ml and 100ml bottles" class="sizes-lineup-img" />
              <button class="shop-tag-pill" data-action="to-notes" data-id="${p.id}">
                <span class="tag-dot"></span>
                <span>30ml ₹${p.prices["30ml"]} · 50ml ₹${p.prices["50ml"]} · 100ml ₹${p.prices["100ml"]}</span>
              </button>
            </div>

            <!-- Slide 3: Scent Pyramid & Intensity -->
            <div class="carousel-slide pyramid-slide">
              <div>
                <span class="slide-eyebrow">Olfactory Pyramid</span>
                <h3 class="pyramid-title">${p.name}</h3>
              </div>
              <div class="notes-tiers">
                <div class="tier-box">
                  <div class="tier-label">Top Notes · First 15 Mins</div>
                  <div class="tier-pills">${p.notes.top.map((n) => `<span class="note-pill">${n}</span>`).join("")}</div>
                </div>
                <div class="tier-box">
                  <div class="tier-label">Heart Notes · Core Aura</div>
                  <div class="tier-pills">${p.notes.heart.map((n) => `<span class="note-pill">${n}</span>`).join("")}</div>
                </div>
                <div class="tier-box">
                  <div class="tier-label">Base Notes · 10+ Hr Dry-Down</div>
                  <div class="tier-pills">${p.notes.base.map((n) => `<span class="note-pill">${n}</span>`).join("")}</div>
                </div>
              </div>
              <div class="stat-bars">
                <div class="stat-row"><span>Longevity</span><div class="stat-track"><div class="stat-fill" style="width:${p.stats.longevity}%"></div></div><span>${p.stats.longevity}%</span></div>
                <div class="stat-row"><span>Sillage</span><div class="stat-track"><div class="stat-fill" style="width:${p.stats.sillage}%"></div></div><span>${p.stats.sillage}%</span></div>
                <div class="stat-row"><span>Intensity</span><div class="stat-track"><div class="stat-fill" style="width:${p.stats.intensity}%"></div></div><span>${p.stats.intensity}%</span></div>
              </div>
            </div>

            <!-- Slide 3: Mood & Collector Quote -->
            <div class="carousel-slide vibe-slide">
              <div>
                <span class="slide-eyebrow">Wearability &amp; Mood</span>
                <h3 class="pyramid-title">${p.family}</h3>
              </div>
              <blockquote class="vibe-quote">${p.vibe.quote}</blockquote>
              <div>
                <p style="font-size:0.8rem;color:var(--gold);margin:0 0 14px;">— ${p.vibe.reviewer}</p>
                <div class="vibe-grid">
                  <div class="vibe-cell"><span>Best Season</span><strong>${p.vibe.season}</strong></div>
                  <div class="vibe-cell"><span>Occasion</span><strong>${p.vibe.occasion}</strong></div>
                </div>
              </div>
            </div>
          </div>

          <button class="carousel-arrow prev" data-action="prev-slide" data-id="${p.id}" aria-label="Previous slide">‹</button>
          <button class="carousel-arrow next" data-action="next-slide" data-id="${p.id}" aria-label="Next slide">›</button>
          <div class="carousel-dots">
            ${[0, 1, 2, 3].map((i) => `<span class="c-dot ${i === slide ? "active" : ""}"></span>`).join("")}
          </div>
          <div class="heart-burst">♥</div>
        </div>

        <div class="post-actions">
          <div class="action-left">
            <button class="icon-btn ${liked ? "liked" : ""}" data-action="like" data-id="${p.id}" title="Like">
              <svg viewBox="0 0 24 24" class="icon"><path d="M12 20.5s-7.5-4.7-9.2-9.2C1.6 8 3.8 4.8 7 4.8c1.9 0 3.6 1 5 2.6 1.4-1.6 3.1-2.6 5-2.6 3.2 0 5.4 3.2 4.2 6.5-1.7 4.5-9.2 9.2-9.2 9.2Z" /></svg>
            </button>
            <button class="icon-btn" data-action="focus-comment" data-id="${p.id}" title="Comment">
              <svg viewBox="0 0 24 24" class="icon"><path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L4 20l1.2-4.2A8.5 8.5 0 1 1 21 11.5Z" /></svg>
            </button>
            <button class="icon-btn" data-action="share" data-id="${p.id}" title="Share">
              <svg viewBox="0 0 24 24" class="icon"><path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4 20-7Z" /></svg>
            </button>
            <button class="icon-btn ${saved ? "saved" : ""}" data-action="save" data-id="${p.id}" title="Save">
              <svg viewBox="0 0 24 24" class="icon"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" /></svg>
            </button>
          </div>

          <div class="purchase-row">
            <div class="size-pills">
              ${["30ml", "50ml", "100ml"]
                .map(
                  (sz) =>
                    `<button class="size-pill ${sz === size ? "active" : ""}" data-action="size" data-id="${p.id}" data-size="${sz}">${sz}</button>`
                )
                .join("")}
            </div>
            <button class="add-bag-btn" data-action="add-bag" data-id="${p.id}">Add · ₹${price}</button>
          </div>
        </div>

        <div class="post-body">
          <div class="likes-line">${likeCount.toLocaleString()} likes</div>
          <p class="caption-line">
            <strong>${window.BRAND_DATA.handle}</strong>
            <span>${p.caption}</span>
          </p>
          <div class="hashtags-row">
            ${p.hashtags.map((h) => `<button class="hashtag-btn" data-tag="${h.replace("#", "")}">${h}</button>`).join("")}
          </div>
          <div class="comments-preview">
            ${comments.map((c) => `<div><strong>${c.user}</strong>${c.text}</div>`).join("")}
          </div>
          <form class="comment-form" data-id="${p.id}">
            <input type="text" placeholder="Add a scent review or note..." required />
            <button type="submit">Post</button>
          </form>
        </div>
      </article>
    `;
  }

  function bindPostEvents(container) {
    container.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const action = btn.dataset.action;
        if (action === "like") toggleLike(id);
        else if (action === "save") toggleSave(id);
        else if (action === "share") showToast("Copied perfume link to clipboard");
        else if (action === "prev-slide") changeSlide(id, -1);
        else if (action === "next-slide") changeSlide(id, 1);
        else if (action === "to-notes") {
          state.slideIndex[id] = 2;
          renderAll();
        } else if (action === "size") {
          state.selectedSizes[id] = btn.dataset.size;
          renderAll();
        } else if (action === "add-bag") addToBag(id);
        else if (action === "focus-comment") {
          const input = container.querySelector(`#post-${id} .comment-form input`);
          if (input) input.focus();
        }
      });
    });

    container.querySelectorAll(".hashtag-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.search = btn.dataset.tag;
        setView("feed");
      });
    });

    container.querySelectorAll(".comment-form").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const id = form.dataset.id;
        const input = form.querySelector("input");
        const val = input.value.trim();
        if (!val) return;
        state.comments[id].push({ user: "you", text: val });
        renderAll();
      });
    });

    // 3D parallax tilt + double-tap heart burst + mobile touch swipe
    container.querySelectorAll(".post-media-stage").forEach((stage) => {
      const id = stage.dataset.id;
      const img = stage.querySelector(".hero-bottle-img");
      let touchStartX = 0;
      let touchStartY = 0;
      let lastTap = 0;

      const triggerHeart = () => {
        if (!state.likedIds.has(id)) state.likedIds.add(id);
        const burst = stage.querySelector(".heart-burst");
        burst.classList.remove("animate");
        void burst.offsetWidth;
        burst.classList.add("animate");
        setTimeout(renderAll, 320);
      };

      stage.addEventListener("mousemove", (e) => {
        if ((state.slideIndex[id] || 0) !== 0 || !img) return;
        const rect = stage.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        img.style.transform = `scale(1.04) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
      });
      stage.addEventListener("mouseleave", () => {
        if (img) img.style.transform = "scale(1)";
      });
      stage.addEventListener("dblclick", triggerHeart);

      stage.addEventListener(
        "touchstart",
        (e) => {
          touchStartX = e.changedTouches[0].clientX;
          touchStartY = e.changedTouches[0].clientY;
        },
        { passive: true }
      );
      stage.addEventListener(
        "touchend",
        (e) => {
          const dx = e.changedTouches[0].clientX - touchStartX;
          const dy = e.changedTouches[0].clientY - touchStartY;
          if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
            changeSlide(id, dx < 0 ? 1 : -1);
            return;
          }
          const now = Date.now();
          if (now - lastTap < 280 && Math.abs(dx) < 12 && Math.abs(dy) < 12) {
            triggerHeart();
            lastTap = 0;
          } else {
            lastTap = now;
          }
        },
        { passive: true }
      );
    });
  }

  function toggleLike(id) {
    if (state.likedIds.has(id)) state.likedIds.delete(id);
    else state.likedIds.add(id);
    renderAll();
  }

  function toggleSave(id) {
    if (state.savedIds.has(id)) {
      state.savedIds.delete(id);
      showToast("Removed from Saved");
    } else {
      state.savedIds.add(id);
      showToast("Saved to your wishlist");
    }
    renderAll();
  }

  function changeSlide(id, delta) {
    const cur = state.slideIndex[id] || 0;
    state.slideIndex[id] = (cur + delta + 4) % 4;
    renderAll();
  }

  /* Views */
  function renderFeed() {
    const items = getFilteredPerfumes();
    const filterBanner = state.search
      ? `<div class="post-card" style="padding:10px 14px;display:flex;justify-content:space-between;align-items:center;font-size:0.82rem;">
          <span>Filtered by <strong>#${state.search}</strong></span>
          <button class="text-action" id="clearSearchBtn">Show all 5</button>
        </div>`
      : "";
    if (!items.length) {
      feedView.innerHTML = `<div class="post-card" style="padding:36px;text-align:center;color:var(--muted);">No perfumes match "${state.search}". <button class="text-action" id="clearSearchBtn">Show all 5</button></div>`;
      const clr = $("#clearSearchBtn");
      if (clr) {
        clr.onclick = () => {
          state.search = "";
          state.filter = "all";
          renderAll();
        };
      }
      return;
    }
    feedView.innerHTML = filterBanner + items.map(buildPostCardHTML).join("");
    const clr = $("#clearSearchBtn");
    if (clr) {
      clr.onclick = () => {
        state.search = "";
        state.filter = "all";
        renderAll();
      };
    }
    bindPostEvents(feedView);
  }

  function renderGrid() {
    const b = window.BRAND_DATA;
    gridView.innerHTML = `
      <div class="profile-header-card">
        <div class="profile-big-avatar">
          <img src="${b.logo}" alt="${b.name}" />
        </div>
        <div>
          <div class="profile-top-row">
            <h2>${b.handle}</h2>
            <span class="verified-badge">✓</span>
            <button class="add-bag-btn" id="gridQuizBtn">Take Scent Quiz</button>
          </div>
          <div class="profile-stats">
            <span><strong>5</strong> Extraits</span>
            <span><strong>${b.followers}</strong> Collectors</span>
            <span><strong>${b.concentration}</strong></span>
          </div>
          <p class="profile-bio">${b.bio}</p>
        </div>
      </div>
      <div class="ig-grid">
        ${window.PERFUMES.map(
          (p) => `
          <div class="grid-tile" data-id="${p.id}">
            <img src="${p.image}" alt="${p.name}" />
            <div class="grid-overlay">
              <strong>${p.name}</strong>
              <span>₹${p.prices["50ml"]} · 50ml</span>
              <span style="color:#fff;font-size:0.74rem;">♥ ${p.likes.toLocaleString()}</span>
            </div>
          </div>
        `
        ).join("")}
      </div>
    `;

    $("#gridQuizBtn").onclick = openQuizModal;
    gridView.querySelectorAll(".grid-tile").forEach((tile) => {
      tile.addEventListener("click", () => openPostModal(tile.dataset.id));
    });
  }

  function renderSaved() {
    const items = window.PERFUMES.filter((p) => state.savedIds.has(p.id));
    if (!items.length) {
      savedView.innerHTML = `<div class="post-card" style="padding:40px;text-align:center;color:var(--muted);">No saved scents yet. Tap the bookmark icon on any bottle to save it here.</div>`;
      return;
    }
    savedView.innerHTML = items.map(buildPostCardHTML).join("");
    bindPostEvents(savedView);
  }

  function openPostModal(id) {
    const p = window.PERFUMES.find((x) => x.id === id);
    if (!p) return;
    $("#postModalContent").innerHTML = buildPostCardHTML(p);
    bindPostEvents($("#postModalContent"));
    $("#postModal").classList.remove("hidden");
  }

  function setView(viewName) {
    state.view = viewName;
    document.querySelectorAll("[data-view]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
    feedView.classList.toggle("hidden", viewName !== "feed");
    gridView.classList.toggle("hidden", viewName !== "grid");
    savedView.classList.toggle("hidden", viewName !== "saved");
    renderAll();
  }

  /* Shopping Bag */
  function addToBag(id) {
    const p = window.PERFUMES.find((x) => x.id === id);
    const size = state.selectedSizes[id];
    const existing = state.bag.find((i) => i.id === id && i.size === size);
    if (existing) existing.qty += 1;
    else state.bag.push({ id, name: p.name, image: p.image, size, price: p.prices[size], qty: 1 });
    updateCounters();
    renderBag();
    showToast(`Added ${p.name} (${size}) to bag`);
  }

  function renderBag() {
    const itemsEl = $("#bagItems");
    if (!state.bag.length) {
      itemsEl.innerHTML = `<p style="color:var(--muted);text-align:center;margin-top:40px;">Your scent bag is empty. Add any extrait from the feed to begin.</p>`;
    } else {
      itemsEl.innerHTML = state.bag
        .map(
          (item, idx) => `
        <div class="bag-item">
          <img src="${item.image}" alt="${item.name}" />
          <div>
            <strong style="font-size:0.9rem;">${item.name}</strong>
            <div style="font-size:0.75rem;color:var(--muted);">${item.size} · ₹${item.price}</div>
            <div class="qty-ctrl">
              <button data-bag-dec="${idx}">−</button>
              <span>${item.qty}</span>
              <button data-bag-inc="${idx}">+</button>
            </div>
          </div>
          <strong style="font-size:0.9rem;">₹${item.price * item.qty}</strong>
        </div>
      `
        )
        .join("");

      itemsEl.querySelectorAll("[data-bag-dec]").forEach((b) => {
        b.onclick = () => {
          const idx = Number(b.dataset.bagDec);
          state.bag[idx].qty -= 1;
          if (state.bag[idx].qty <= 0) state.bag.splice(idx, 1);
          updateCounters();
          renderBag();
        };
      });
      itemsEl.querySelectorAll("[data-bag-inc]").forEach((b) => {
        b.onclick = () => {
          state.bag[Number(b.dataset.bagInc)].qty += 1;
          updateCounters();
          renderBag();
        };
      });
    }

    $("#bagSamples").innerHTML = `
      <div style="font-size:0.76rem;color:var(--gold);font-weight:600;">Complimentary 2ml Vials (Pick up to 2)</div>
      <div class="sample-chips">
        ${window.FREE_SAMPLES.map(
          (s) => `<button class="sample-chip ${state.selectedSamples.has(s) ? "selected" : ""}" data-sample="${s}">${s}</button>`
        ).join("")}
      </div>
    `;
    $("#bagSamples").querySelectorAll(".sample-chip").forEach((btn) => {
      btn.onclick = () => {
        const s = btn.dataset.sample;
        if (state.selectedSamples.has(s)) state.selectedSamples.delete(s);
        else if (state.selectedSamples.size < 2) state.selectedSamples.add(s);
        else showToast("You can select up to 2 complimentary vials");
        renderBag();
      };
    });

    const subtotal = state.bag.reduce((s, i) => s + i.price * i.qty, 0);
    $("#bagFooter").innerHTML = `
      <div class="subtotal-row"><span>Subtotal</span><strong>₹${subtotal}</strong></div>
      <div style="font-size:0.74rem;color:var(--muted);">Includes ${state.selectedSamples.size} free 2ml discovery vial(s)</div>
      <button class="checkout-btn" id="checkoutBtn">${subtotal ? "Checkout Now" : "Add a Bottle to Checkout"}</button>
    `;
    $("#checkoutBtn").onclick = () => {
      if (!state.bag.length) return;
      state.bag = [];
      updateCounters();
      renderBag();
      $("#bagDrawer").classList.add("hidden");
      showToast("Order placed! Your signature extraits & vials are on the way.");
    };
  }

  /* 3-Tap Scent Finder Quiz (used in Sidebar + Modal) */
  function renderQuizInto(containerEl, isModal = false) {
    if (state.quizStep === 0) {
      containerEl.innerHTML = `
        <p class="quiz-question">1/2 · What scent mood pulls you in?</p>
        <div class="quiz-options">
          <button class="quiz-opt-btn" data-mood="fresh">🌊 Crisp ocean mist, bergamot &amp; blue cedar</button>
          <button class="quiz-opt-btn" data-mood="floral">🌸 White jasmine, peony &amp; soft musk</button>
          <button class="quiz-opt-btn" data-mood="bold">🔥 Spiced amber, saffron, vanilla &amp; oud</button>
          <button class="quiz-opt-btn" data-mood="vibrant">✨ Green neroli, pear &amp; glowing white amber</button>
        </div>`;
      containerEl.querySelectorAll("[data-mood]").forEach((b) => {
        b.onclick = () => {
          state.quizAnswers.mood = b.dataset.mood;
          state.quizStep = 1;
          renderQuizViews();
        };
      });
    } else if (state.quizStep === 1) {
      containerEl.innerHTML = `
        <p class="quiz-question">2/2 · When will you wear it most?</p>
        <div class="quiz-options">
          <button class="quiz-opt-btn" data-time="day">Morning &amp; Daytime</button>
          <button class="quiz-opt-btn" data-time="night">After Dark &amp; Evenings</button>
          <button class="quiz-opt-btn" data-time="all">All-Day Signature</button>
        </div>`;
      containerEl.querySelectorAll("[data-time]").forEach((b) => {
        b.onclick = () => {
          state.quizAnswers.time = b.dataset.time;
          state.quizStep = 2;
          renderQuizViews();
        };
      });
    } else {
      const match =
        window.PERFUMES.find(
          (p) => p.mood === state.quizAnswers.mood && (p.timeOfDay === state.quizAnswers.time || p.timeOfDay === "all")
        ) ||
        window.PERFUMES.find((p) => p.mood === state.quizAnswers.mood) ||
        window.PERFUMES[0];

      containerEl.innerHTML = `
        <div class="quiz-result-box">
          <span class="eyebrow">Your Match</span>
          <div class="quiz-result-card">
            <img src="${match.image}" alt="${match.name}" />
            <div>
              <strong style="display:block;">${match.name}</strong>
              <span style="font-size:0.75rem;color:var(--muted);">${match.family} · ₹${match.prices["50ml"]}</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="add-bag-btn" style="flex:1;" id="quizAddBtn_${isModal}">Add 50ml</button>
            <button class="chip" id="quizViewBtn_${isModal}">View Post</button>
          </div>
        </div>`;
      $(`#quizAddBtn_${isModal}`).onclick = () => addToBag(match.id);
      $(`#quizViewBtn_${isModal}`).onclick = () => {
        $("#quizModal").classList.add("hidden");
        setView("feed");
        const el = document.getElementById(`post-${match.id}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      };
    }
  }

  function renderQuizViews() {
    renderQuizInto($("#sidebarQuizBody"), false);
    if (!$("#quizModal").classList.contains("hidden")) {
      renderQuizInto($("#quizModalBody"), true);
    }
  }

  function openQuizModal() {
    $("#quizModal").classList.remove("hidden");
    renderQuizInto($("#quizModalBody"), true);
  }

  function renderSuggestedNotes() {
    const notes = ["Bergamot", "White Jasmine", "Golden Leather", "Green Neroli", "Golden Saffron"];
    $("#suggestedNotesList").innerHTML = notes
      .map(
        (n) => `
      <div class="suggested-row">
        <span>#${n.replace(" ", "")}</span>
        <button class="text-action" data-note-filter="${n}">Filter</button>
      </div>`
      )
      .join("");
    $("#suggestedNotesList")
      .querySelectorAll("[data-note-filter]")
      .forEach((b) => {
        b.onclick = () => {
          state.search = b.dataset.noteFilter;
          setView("feed");
        };
      });
  }

  function renderAll() {
    updateCounters();
    if (state.view === "feed") renderFeed();
    if (state.view === "grid") renderGrid();
    if (state.view === "saved") renderSaved();
    if (!$("#postModal").classList.contains("hidden")) {
      const openArticle = $("#postModalContent").querySelector("article");
      if (openArticle) {
        const p = window.PERFUMES.find((x) => x.id === openArticle.dataset.id);
        if (p) {
          $("#postModalContent").innerHTML = buildPostCardHTML(p);
          bindPostEvents($("#postModalContent"));
        }
      }
    }
  }

  /* Event Wiring */
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });
  $("#brandHomeBtn").onclick = () => setView("feed");
  $("#mobileBrandBtn").onclick = () => setView("feed");
  $("#switchToGridBtn").onclick = () => setView(state.view === "grid" ? "feed" : "grid");

  $("#openBagBtn").onclick = () => {
    renderBag();
    $("#bagDrawer").classList.remove("hidden");
  };
  $("#mobileBagBtn").onclick = $("#openBagBtn").onclick;
  $("#closeBagBtn").onclick = () => $("#bagDrawer").classList.add("hidden");
  $("#bagDrawer").addEventListener("click", (e) => {
    if (e.target === $("#bagDrawer")) $("#bagDrawer").classList.add("hidden");
  });

  $("#openQuizBtn").onclick = openQuizModal;
  $("#mobileQuizBtn").onclick = openQuizModal;
  $("#mobQuizNavBtn").onclick = openQuizModal;
  $("#closeQuizModalBtn").onclick = () => $("#quizModal").classList.add("hidden");
  $("#resetQuizBtn").onclick = () => {
    state.quizStep = 0;
    state.quizAnswers = {};
    renderQuizViews();
  };

  $("#closeStoryBtn").onclick = closeStory;
  $("#storyPrevTap").onclick = () => {
    if (state.storyIndex > 0) {
      state.storyIndex--;
      renderCurrentStory();
    }
  };
  $("#storyNextTap").onclick = () => {
    if (state.storyIndex < window.STORIES.length - 1) {
      state.storyIndex++;
      renderCurrentStory();
    } else closeStory();
  };

  $("#closePostModalBtn").onclick = () => $("#postModal").classList.add("hidden");
  $("#postModal").addEventListener("click", (e) => {
    if (e.target === $("#postModal")) $("#postModal").classList.add("hidden");
  });

  /* Live Purchase Notifications (Left Rail Bottom) */
  function startPurchaseNotifications() {
    const el = $("#purchasePopup");
    if (!el || !window.RECENT_PURCHASES || !window.RECENT_PURCHASES.length) return;
    let idx = 0;

    const showNext = () => {
      const item = window.RECENT_PURCHASES[idx % window.RECENT_PURCHASES.length];
      const perfume = window.PERFUMES.find((p) => p.id === item.perfumeId) || window.PERFUMES[0];
      el.innerHTML = `
        <img src="${perfume.image}" alt="${perfume.name}" />
        <div class="purchase-popup-text">
          <div><strong>${item.name}</strong> in <strong>${item.city}</strong> bought <strong>${perfume.name}</strong> (${item.size})</div>
          <div class="purchase-popup-meta"><span class="dot-live"></span><span>Verified order · ${item.time}</span></div>
        </div>
      `;
      el.onclick = () => {
        setView("feed");
        const post = document.getElementById(`post-${perfume.id}`);
        if (post) post.scrollIntoView({ behavior: "smooth", block: "center" });
      };
      el.classList.remove("hidden");
      requestAnimationFrame(() => el.classList.add("visible"));

      setTimeout(() => {
        el.classList.remove("visible");
      }, 4200);

      idx++;
    };

    setTimeout(() => {
      showNext();
      setInterval(showNext, 5400);
    }, 1200);
  }

  /* Init */
  renderStories();
  renderSuggestedNotes();
  renderQuizViews();
  renderBag();
  renderAll();
  startPurchaseNotifications();
})();
