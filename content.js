(() => {
  const CAT_ID = "chrome-cat-companion";

  if (document.getElementById(CAT_ID)) {
    return;
  }

  const CAT_WIDTH = 96;
  const CAT_HEIGHT = 82;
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
    <div class="chrome-cat__sprite chrome-cat__first-pose" aria-hidden="true">
      <div class="chrome-cat__head">
        <svg viewBox="0 0 76.4 61.2" focusable="false">
          <polygon class="chrome-cat__eyes" points="63.8,54.1 50.7,54.1 50.7,59.6 27.1,59.6 27.1,54.1 12.4,54.1 12.4,31.8 63.8,31.8" />
          <path d="M15.3,45.9h5.1V35.7h-5.1V45.9z M45.8,56.1V51H30.6v5.1H45.8z M61.1,35.7H56v10.2h5.1V35.7z M10.2,61.2v-5.1H5.1V51H0V25.5h5.1V15.3h5.1V5.1h5.1V0h5.1v5.1h5.1v5.1h5.1v5.1h15.2v-5.1h5.1V5.1H56V0h5.1v5.1h5.1v10.2h5.1v10.2h5.1V51h-5.1v5.1h-5.1v5.1H10.2z" />
        </svg>
      </div>
      <div class="chrome-cat__body">
        <svg viewBox="0 0 91.7 40.8" focusable="false">
          <path d="M91.7,40.8H0V10.2h5.1V5.1h5.1V0h66.2v5.1h10.2v5.1h5.1V40.8z" />
        </svg>
        <div class="chrome-cat__tail">
          <svg viewBox="0 0 25.5 61.1" focusable="false">
            <polygon points="10.2,56 10.2,50.9 5.1,50.9 5.1,40.7 0,40.7 0,20.4 5.1,20.4 5.1,10.2 10.2,10.2 10.2,5.1 15.3,5.1 15.3,0 25.5,0 25.5,10.2 20.4,10.2 20.4,15.3 15.3,15.3 15.3,20.4 10.2,20.4 10.2,40.7 15.3,40.7 15.3,45.8 20.4,45.8 20.4,50.9 25.5,50.9 25.5,61.1 15.3,61.1 15.3,56" />
          </svg>
        </div>
      </div>
      <div class="chrome-cat__front-legs">
        <div class="chrome-cat__leg chrome-cat__leg--one">
          <svg viewBox="0 0 15.3 30.5" focusable="false"><polygon points="15.3,30.5 5.1,30.5 5.1,25.4 0,25.4 0,0 15.3,0" /></svg>
        </div>
        <div class="chrome-cat__leg chrome-cat__leg--two">
          <svg viewBox="0 0 15.3 30.5" focusable="false"><polygon points="15.3,30.5 5.1,30.5 5.1,25.4 0,25.4 0,0 15.3,0" /></svg>
        </div>
      </div>
      <div class="chrome-cat__back-legs">
        <div class="chrome-cat__leg chrome-cat__leg--three">
          <svg viewBox="0 0 15.3 30.5" focusable="false"><polygon points="15.3,30.5 5.1,30.5 5.1,25.4 0,25.4 0,0 15.3,0" /></svg>
        </div>
        <div class="chrome-cat__leg chrome-cat__leg--four">
          <svg viewBox="0 0 15.3 30.5" focusable="false"><polygon points="15.3,30.5 5.1,30.5 5.1,25.4 0,25.4 0,0 15.3,0" /></svg>
        </div>
      </div>
    </div>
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
