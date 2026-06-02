(() => {
  const CAT_ID = "chrome-cat-companion";

  if (document.getElementById(CAT_ID)) {
    return;
  }

  const CAT_WIDTH = 74;
  const CAT_HEIGHT = 84;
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
    <svg class="chrome-cat__drawing" viewBox="0 0 96 108" aria-hidden="true">
      <g class="chrome-cat__tail">
        <path class="chrome-cat__tail-shape" d="M31 83 C17 82 9 71 10 55 C11 38 18 18 31 12 C39 8 48 12 47 21 C46 29 37 29 34 36 C30 45 30 58 37 64 C41 68 47 69 52 67 L52 81 C45 84 38 84 31 83 Z" />
        <path class="chrome-cat__tail-stripe" d="M17 58 C21 59 25 61 29 65" />
        <path class="chrome-cat__tail-stripe" d="M18 42 C23 43 28 45 32 49" />
        <path class="chrome-cat__tail-stripe" d="M24 25 C29 26 33 29 36 33" />
      </g>
      <g class="chrome-cat__body">
        <path class="chrome-cat__body-shape" d="M26 58 C28 43 40 35 54 36 C69 37 78 49 77 66 C76 85 66 98 50 99 L38 99 C28 98 23 82 26 58 Z" />
        <path class="chrome-cat__side-stripe chrome-cat__side-stripe--left" d="M33 58 C37 61 40 62 43 62" />
        <path class="chrome-cat__side-stripe chrome-cat__side-stripe--right" d="M65 58 C61 61 58 62 55 62" />
        <path class="chrome-cat__paw chrome-cat__paw--left" d="M35 80 L35 96 Q40 101 45 96 L45 80" />
        <path class="chrome-cat__paw chrome-cat__paw--right" d="M54 80 L54 96 Q59 101 64 96 L64 80" />
        <path class="chrome-cat__toe" d="M40 94 L40 99 M59 94 L59 99" />
      </g>
      <g class="chrome-cat__head">
        <path class="chrome-cat__ear chrome-cat__ear--left" d="M26 33 L31 11 L45 29 Z" />
        <path class="chrome-cat__ear chrome-cat__ear--right" d="M53 29 L68 11 L72 34 Z" />
        <path class="chrome-cat__face" d="M22 41 C20 24 32 17 48 18 C65 19 75 29 74 45 C73 62 62 72 47 72 C33 72 23 60 22 41 Z" />
        <path class="chrome-cat__forehead-stripe" d="M39 22 C40 28 39 33 36 38" />
        <path class="chrome-cat__forehead-stripe" d="M48 21 C48 28 47 34 45 39" />
        <path class="chrome-cat__forehead-stripe" d="M58 24 C55 29 53 34 50 38" />
        <circle class="chrome-cat__eye chrome-cat__eye--left" cx="38" cy="45" r="3.2" />
        <circle class="chrome-cat__eye chrome-cat__eye--right" cx="58" cy="45" r="3.2" />
        <path class="chrome-cat__sleep-eye chrome-cat__sleep-eye--left" d="M34 45 Q38 48 42 45" />
        <path class="chrome-cat__sleep-eye chrome-cat__sleep-eye--right" d="M54 45 Q58 48 62 45" />
        <path class="chrome-cat__nose" d="M46 53 L51 53 L48.5 56 Z" />
        <path class="chrome-cat__mouth" d="M48.5 56 C45 60 41 59 40 55 M48.5 56 C52 60 56 59 57 55" />
        <path class="chrome-cat__whisker" d="M36 54 L20 50 M36 58 L20 59 M61 54 L77 50 M61 58 L77 59" />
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
