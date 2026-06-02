(() => {
  const CAT_ID = "chrome-cat-companion";

  if (document.getElementById(CAT_ID)) {
    return;
  }

  const CAT_WIDTH = 78;
  const CAT_HEIGHT = 74;
  const WALK_SPEED = 0.052;
  const FOLLOW_SPEED = 0.072;
  const ARRIVAL_DISTANCE = 6;
  const DRAG_THRESHOLD = 5;
  const MESSAGES = {
    meow: ["meow!", "mrrp?", "mew ♡"],
    purr: ["purrr...", "prrrr ♡", "happy cat!"],
    sleep: ["zzz", "sleepy...", "cat nap"],
    wake: ["stretch!", "mew?", "awake!"]
  };

  const state = {
    x: Math.min(96, Math.max(12, window.innerWidth - CAT_WIDTH - 24)),
    y: Math.max(24, window.innerHeight - CAT_HEIGHT - 28),
    targetX: 96,
    targetY: Math.max(24, window.innerHeight - CAT_HEIGHT - 28),
    cursorX: null,
    cursorY: null,
    mode: "walk",
    facing: 1,
    lastTime: performance.now(),
    nextDecisionAt: performance.now() + 5000,
    messageTimer: 0,
    lastMeowAt: 0,
    napUntil: 0,
    dragging: false,
    dragMoved: false,
    dragPointerId: null,
    dragOffsetX: 0,
    dragOffsetY: 0,
    dragStartX: 0,
    dragStartY: 0,
    suppressNextClick: false
  };

  const cat = document.createElement("div");
  cat.id = CAT_ID;
  cat.setAttribute("role", "button");
  cat.setAttribute("aria-label", "Pet or drag the Chrome Cat");
  cat.title = "Click to pet. Drag to move me.";
  cat.tabIndex = 0;
  cat.innerHTML = `
    <div class="chrome-cat__bubble" aria-live="polite"></div>
    <div class="chrome-cat__heart" aria-hidden="true">♥</div>
    <svg class="chrome-cat__drawing" viewBox="0 0 78 74" aria-hidden="true">
      <g class="chrome-cat__tail">
        <path d="M21 44 C7 44 5 31 11 21 C15 14 20 11 25 13" />
        <path class="chrome-cat__stripe" d="M11 34 C14 34 17 35 19 38" />
        <path class="chrome-cat__stripe" d="M14 25 C18 26 20 28 21 31" />
      </g>
      <g class="chrome-cat__body">
        <path d="M19 38 C18 25 28 17 43 18 C57 19 65 29 64 43 C63 57 53 65 40 65 L29 65 C22 64 18 55 19 38 Z" />
        <path class="chrome-cat__belly" d="M34 45 C37 40 45 40 49 45 C54 52 50 61 42 61 C34 61 29 52 34 45 Z" />
        <path class="chrome-cat__mark" d="M30 24 C31 29 31 33 29 37" />
        <path class="chrome-cat__mark" d="M39 22 C38 28 37 32 35 36" />
        <path class="chrome-cat__mark" d="M50 25 C48 29 46 32 43 35" />
      </g>
      <g class="chrome-cat__leg chrome-cat__leg--back">
        <path d="M28 55 L28 65" />
        <path d="M24 65 Q28 69 33 65" />
      </g>
      <g class="chrome-cat__leg chrome-cat__leg--front">
        <path d="M50 55 L50 65" />
        <path d="M46 65 Q50 69 55 65" />
      </g>
      <g class="chrome-cat__head">
        <path class="chrome-cat__ear chrome-cat__ear--left" d="M24 21 L28 5 L39 18" />
        <path class="chrome-cat__ear chrome-cat__ear--right" d="M52 18 L63 6 L62 24" />
        <path d="M19 30 C17 16 28 10 40 12 C54 13 63 20 62 34 C61 48 51 56 39 55 C27 55 20 46 19 30 Z" />
        <path class="chrome-cat__fur-mark" d="M32 16 C33 21 32 25 30 29" />
        <path class="chrome-cat__fur-mark" d="M40 15 C40 21 39 25 37 29" />
        <path class="chrome-cat__fur-mark" d="M49 18 C47 22 45 25 42 29" />
        <circle class="chrome-cat__eye chrome-cat__eye--left" cx="32" cy="33" r="2.6" />
        <circle class="chrome-cat__eye chrome-cat__eye--right" cx="49" cy="33" r="2.6" />
        <path class="chrome-cat__sleep-eye chrome-cat__sleep-eye--left" d="M29 33 Q32 35 35 33" />
        <path class="chrome-cat__sleep-eye chrome-cat__sleep-eye--right" d="M46 33 Q49 35 52 33" />
        <path class="chrome-cat__nose" d="M39 39 L43 39 L41 42 Z" />
        <path class="chrome-cat__mouth" d="M41 42 C38 45 35 44 34 41 M41 42 C44 45 47 44 48 41" />
        <path class="chrome-cat__whisker" d="M28 39 L13 36 M28 43 L13 44 M54 39 L69 36 M54 43 L69 44" />
      </g>
    </svg>
  `;

  const bubble = cat.querySelector(".chrome-cat__bubble");
  const heart = cat.querySelector(".chrome-cat__heart");
  (document.body || document.documentElement).append(cat);

  const randomBetween = (min, max) => min + Math.random() * (max - min);
  const choose = (items) => items[Math.floor(Math.random() * items.length)];
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

  const maxX = () => Math.max(8, window.innerWidth - CAT_WIDTH - 8);
  const maxY = () => Math.max(8, window.innerHeight - CAT_HEIGHT - 8);

  const clampToViewport = () => {
    state.x = clamp(state.x, 8, maxX());
    state.y = clamp(state.y, 8, maxY());
    state.targetX = clamp(state.targetX, 8, maxX());
    state.targetY = clamp(state.targetY, 8, maxY());
  };

  const showMessage = (text, duration = 1500) => {
    bubble.textContent = text;
    bubble.classList.add("chrome-cat__bubble--show");
    window.clearTimeout(state.messageTimer);
    state.messageTimer = window.setTimeout(() => {
      bubble.classList.remove("chrome-cat__bubble--show");
    }, duration);
  };

  const setMode = (mode) => {
    state.mode = mode;
    cat.classList.toggle("chrome-cat--walking", mode === "walk" || mode === "follow");
    cat.classList.toggle("chrome-cat--following", mode === "follow");
    cat.classList.toggle("chrome-cat--sleeping", mode === "sleep");
  };

  const pickWanderTarget = () => {
    const maxStep = Math.min(260, Math.max(80, window.innerWidth * 0.32));
    const minX = clamp(state.x - maxStep, 8, maxX());
    const maxNextX = clamp(state.x + maxStep, 8, maxX());
    const preferredY = Math.max(24, window.innerHeight - CAT_HEIGHT - 28);
    state.targetX = randomBetween(minX, maxNextX);
    state.targetY = clamp(preferredY + randomBetween(-18, 6), 8, maxY());
  };

  const maybeMeow = (now) => {
    if (now - state.lastMeowAt > randomBetween(15000, 26000) && state.mode !== "sleep" && !state.dragging) {
      state.lastMeowAt = now;
      showMessage(choose(MESSAGES.meow));
    }
  };

  const chooseNextActivity = (now) => {
    if (state.dragging) {
      return;
    }

    const roll = Math.random();

    if (roll < 0.18) {
      setMode("sleep");
      state.napUntil = now + randomBetween(8000, 15000);
      state.nextDecisionAt = state.napUntil;
      showMessage(choose(MESSAGES.sleep), 1900);
      return;
    }

    if (roll < 0.42 && state.cursorX !== null) {
      setMode("follow");
      state.nextDecisionAt = now + randomBetween(4500, 8500);
      return;
    }

    setMode("walk");
    pickWanderTarget();
    state.nextDecisionAt = now + randomBetween(6000, 12000);
  };

  const petCat = () => {
    const wasSleeping = state.mode === "sleep";
    setMode(wasSleeping ? "walk" : "follow");
    state.nextDecisionAt = performance.now() + randomBetween(3500, 6500);
    showMessage(wasSleeping ? choose(MESSAGES.wake) : choose(MESSAGES.purr), 1700);
    cat.classList.add("chrome-cat--petting");
    heart.classList.remove("chrome-cat__heart--float");
    void heart.offsetWidth;
    heart.classList.add("chrome-cat__heart--float");
    window.setTimeout(() => cat.classList.remove("chrome-cat--petting"), 420);
  };

  const moveToward = (goalX, goalY, speed, elapsed) => {
    const dx = goalX - state.x;
    const dy = goalY - state.y;
    const distance = Math.hypot(dx, dy);

    if (Math.abs(dx) > 0.8) {
      state.facing = dx > 0 ? 1 : -1;
    }

    if (distance <= ARRIVAL_DISTANCE) {
      return true;
    }

    const step = speed * elapsed;
    state.x += (dx / distance) * Math.min(step, distance);
    state.y += (dy / distance) * Math.min(step, distance);
    return false;
  };

  const setPositionStyles = () => {
    cat.style.left = `${state.x}px`;
    cat.style.top = `${state.y}px`;
    cat.style.setProperty("--cat-facing", state.facing);
  };

  const animate = (now) => {
    const elapsed = Math.min(48, now - state.lastTime);
    state.lastTime = now;

    if (!state.dragging) {
      if (state.mode === "sleep") {
        if (now >= state.napUntil) {
          showMessage(choose(MESSAGES.wake), 1300);
          setMode("walk");
          pickWanderTarget();
          state.nextDecisionAt = now + randomBetween(6000, 10000);
        }
      } else if (state.mode === "follow" && state.cursorX !== null) {
        const followX = clamp(state.cursorX - CAT_WIDTH / 2, 8, maxX());
        const followY = clamp(state.cursorY + 18, 8, maxY());
        moveToward(followX, followY, FOLLOW_SPEED, elapsed);
      } else {
        const arrived = moveToward(state.targetX, state.targetY, WALK_SPEED, elapsed);
        if (arrived) {
          pickWanderTarget();
          state.nextDecisionAt = now + randomBetween(3500, 7500);
        }
      }

      if (now >= state.nextDecisionAt) {
        chooseNextActivity(now);
      }

      maybeMeow(now);
      clampToViewport();
    }

    setPositionStyles();
    requestAnimationFrame(animate);
  };

  const beginDrag = (event) => {
    if (event.button !== 0) {
      return;
    }

    state.dragging = true;
    state.dragMoved = false;
    state.dragPointerId = event.pointerId;
    state.dragOffsetX = event.clientX - state.x;
    state.dragOffsetY = event.clientY - state.y;
    state.dragStartX = event.clientX;
    state.dragStartY = event.clientY;
    cat.classList.add("chrome-cat--dragging");
    setMode("walk");
    cat.setPointerCapture(event.pointerId);
  };

  const drag = (event) => {
    if (!state.dragging || event.pointerId !== state.dragPointerId) {
      return;
    }

    const moved = Math.hypot(event.clientX - state.dragStartX, event.clientY - state.dragStartY);
    state.dragMoved = state.dragMoved || moved > DRAG_THRESHOLD;
    state.x = event.clientX - state.dragOffsetX;
    state.y = event.clientY - state.dragOffsetY;
    state.targetX = state.x;
    state.targetY = state.y;
    clampToViewport();
    setPositionStyles();
  };

  const endDrag = (event) => {
    if (!state.dragging || event.pointerId !== state.dragPointerId) {
      return;
    }

    state.dragging = false;
    state.dragPointerId = null;
    state.suppressNextClick = state.dragMoved;
    cat.classList.remove("chrome-cat--dragging");
    if (cat.hasPointerCapture(event.pointerId)) {
      cat.releasePointerCapture(event.pointerId);
    }
    state.nextDecisionAt = performance.now() + randomBetween(5000, 9000);
    pickWanderTarget();
  };

  window.addEventListener("pointermove", (event) => {
    state.cursorX = event.clientX;
    state.cursorY = event.clientY;
  }, { passive: true });

  window.addEventListener("resize", () => {
    clampToViewport();
    setPositionStyles();
  }, { passive: true });

  cat.addEventListener("pointerdown", beginDrag);
  cat.addEventListener("pointermove", drag);
  cat.addEventListener("pointerup", endDrag);
  cat.addEventListener("pointercancel", endDrag);
  cat.addEventListener("click", (event) => {
    if (state.suppressNextClick) {
      state.suppressNextClick = false;
      event.preventDefault();
      return;
    }

    petCat();
  });
  cat.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      petCat();
    }
  });

  setMode("walk");
  pickWanderTarget();
  showMessage("meow!", 1300);
  setPositionStyles();
  requestAnimationFrame(animate);
})();
