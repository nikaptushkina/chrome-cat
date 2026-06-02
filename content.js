(() => {
  const CAT_ID = "chrome-cat-companion";

  if (document.getElementById(CAT_ID)) {
    return;
  }

  const CAT_WIDTH = 118;
  const CAT_HEIGHT = 92;
  const WALK_SPEED = 0.85;
  const FOLLOW_SPEED = 1.18;
  const ARRIVAL_DISTANCE = 16;
  const MESSAGES = {
    meow: ["meow!", "mrrp?", "nya!", "mew ♡"],
    purr: ["purrr...", "prrrr ♡", "happy cat!"],
    sleep: ["zzz", "sleepy...", "cat nap"],
    wake: ["stretch!", "mew?", "awake!"]
  };

  const state = {
    x: Math.min(80, Math.max(12, window.innerWidth - CAT_WIDTH - 24)),
    y: Math.max(24, window.innerHeight - CAT_HEIGHT - 32),
    targetX: 80,
    targetY: Math.max(24, window.innerHeight - CAT_HEIGHT - 32),
    cursorX: null,
    cursorY: null,
    mode: "walk",
    facing: 1,
    lastTime: performance.now(),
    nextDecisionAt: performance.now() + 2200,
    messageTimer: 0,
    lastMeowAt: 0,
    napUntil: 0
  };

  const cat = document.createElement("div");
  cat.id = CAT_ID;
  cat.setAttribute("role", "button");
  cat.setAttribute("aria-label", "Pet the Chrome Cat");
  cat.tabIndex = 0;
  cat.innerHTML = `
    <div class="chrome-cat__bubble" aria-live="polite"></div>
    <div class="chrome-cat__heart" aria-hidden="true">♥</div>
    <div class="chrome-cat__tail" aria-hidden="true"></div>
    <div class="chrome-cat__body" aria-hidden="true">
      <div class="chrome-cat__spot"></div>
      <div class="chrome-cat__belly"></div>
    </div>
    <div class="chrome-cat__paw chrome-cat__paw--rear" aria-hidden="true"></div>
    <div class="chrome-cat__paw chrome-cat__paw--front" aria-hidden="true"></div>
    <div class="chrome-cat__head" aria-hidden="true">
      <div class="chrome-cat__ear chrome-cat__ear--left"></div>
      <div class="chrome-cat__ear chrome-cat__ear--right"></div>
      <div class="chrome-cat__eye chrome-cat__eye--left"></div>
      <div class="chrome-cat__eye chrome-cat__eye--right"></div>
      <div class="chrome-cat__nose"></div>
      <div class="chrome-cat__mouth"></div>
      <div class="chrome-cat__whisker chrome-cat__whisker--left-1"></div>
      <div class="chrome-cat__whisker chrome-cat__whisker--left-2"></div>
      <div class="chrome-cat__whisker chrome-cat__whisker--right-1"></div>
      <div class="chrome-cat__whisker chrome-cat__whisker--right-2"></div>
    </div>
  `;

  const bubble = cat.querySelector(".chrome-cat__bubble");
  const heart = cat.querySelector(".chrome-cat__heart");
  document.documentElement.append(cat);

  const randomBetween = (min, max) => min + Math.random() * (max - min);
  const choose = (items) => items[Math.floor(Math.random() * items.length)];
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

  const clampToViewport = () => {
    state.x = clamp(state.x, 8, Math.max(8, window.innerWidth - CAT_WIDTH - 8));
    state.y = clamp(state.y, 8, Math.max(8, window.innerHeight - CAT_HEIGHT - 8));
    state.targetX = clamp(state.targetX, 8, Math.max(8, window.innerWidth - CAT_WIDTH - 8));
    state.targetY = clamp(state.targetY, 8, Math.max(8, window.innerHeight - CAT_HEIGHT - 8));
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
    state.targetX = randomBetween(8, Math.max(8, window.innerWidth - CAT_WIDTH - 8));
    state.targetY = randomBetween(32, Math.max(32, window.innerHeight - CAT_HEIGHT - 8));
  };

  const maybeMeow = (now) => {
    if (now - state.lastMeowAt > randomBetween(9000, 18000) && state.mode !== "sleep") {
      state.lastMeowAt = now;
      showMessage(choose(MESSAGES.meow));
    }
  };

  const chooseNextActivity = (now) => {
    const roll = Math.random();

    if (roll < 0.2) {
      setMode("sleep");
      state.napUntil = now + randomBetween(6000, 12000);
      state.nextDecisionAt = state.napUntil;
      showMessage(choose(MESSAGES.sleep), 1900);
      return;
    }

    if (roll < 0.5 && state.cursorX !== null) {
      setMode("follow");
      state.nextDecisionAt = now + randomBetween(3500, 7500);
      showMessage("following!", 1200);
      return;
    }

    setMode("walk");
    pickWanderTarget();
    state.nextDecisionAt = now + randomBetween(3000, 8000);
  };

  const petCat = () => {
    const wasSleeping = state.mode === "sleep";
    setMode(wasSleeping ? "walk" : "follow");
    state.nextDecisionAt = performance.now() + randomBetween(2500, 5600);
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

  const animate = (now) => {
    const elapsed = Math.min(40, now - state.lastTime);
    state.lastTime = now;

    if (state.mode === "sleep") {
      if (now >= state.napUntil) {
        showMessage(choose(MESSAGES.wake), 1300);
        setMode("walk");
        pickWanderTarget();
        state.nextDecisionAt = now + randomBetween(3000, 7000);
      }
    } else if (state.mode === "follow" && state.cursorX !== null) {
      moveToward(state.cursorX - CAT_WIDTH / 2, state.cursorY - CAT_HEIGHT / 2, FOLLOW_SPEED, elapsed);
    } else {
      const arrived = moveToward(state.targetX, state.targetY, WALK_SPEED, elapsed);
      if (arrived) {
        pickWanderTarget();
      }
    }

    if (now >= state.nextDecisionAt) {
      chooseNextActivity(now);
    }

    maybeMeow(now);
    clampToViewport();
    cat.style.left = `${state.x}px`;
    cat.style.top = `${state.y}px`;
    cat.style.setProperty("--cat-facing", state.facing);
    requestAnimationFrame(animate);
  };

  window.addEventListener("pointermove", (event) => {
    state.cursorX = event.clientX;
    state.cursorY = event.clientY;
  }, { passive: true });

  window.addEventListener("resize", clampToViewport, { passive: true });
  cat.addEventListener("click", petCat);
  cat.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      petCat();
    }
  });

  setMode("walk");
  pickWanderTarget();
  showMessage("meow!", 1300);
  requestAnimationFrame(animate);
})();
