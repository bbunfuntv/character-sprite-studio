import gsap from "gsap";

type SpriteMap = Map<string, any>;
const DEG = Math.PI / 180;

function sp(map: SpriteMap, id: string) { return map.get(id) ?? null; }

export const PRESET_LIST = [
  { id: "idle",    label: "Idle",    ko: "대기",      icon: "😌" },
  { id: "bounce",  label: "Bounce",  ko: "바운스",    icon: "🎾" },
  { id: "walk",    label: "Walk",    ko: "걷기",      icon: "🚶" },
  { id: "run",     label: "Run",     ko: "달리기",    icon: "🏃" },
  { id: "jump",    label: "Jump",    ko: "점프",      icon: "⬆️" },
  { id: "wave",    label: "Wave",    ko: "손 흔들기", icon: "👋" },
  { id: "sit",     label: "Sit",     ko: "앉기",      icon: "🪑" },
  { id: "punch",   label: "Punch",   ko: "펀치",      icon: "👊" },
  { id: "kick",    label: "Kick",    ko: "킥",        icon: "🦵" },
  { id: "victory", label: "Victory", ko: "승리",      icon: "🏆" },
  { id: "dance",   label: "Dance",   ko: "댄스",      icon: "💃" },
  { id: "stretch", label: "Stretch", ko: "기지개",    icon: "🙆" },
  { id: "clap",    label: "Clap",    ko: "박수",      icon: "👏" },
];

export function buildTimeline(
  presetId: string,
  sprites: SpriteMap,
  intensity = 1
): gsap.core.Timeline {
  switch (presetId) {
    case "idle":    return idleTL(sprites, intensity);
    case "bounce":  return bounceTL(sprites, intensity);
    case "walk":    return walkTL(sprites, intensity);
    case "run":     return runTL(sprites, intensity);
    case "jump":    return jumpTL(sprites, intensity);
    case "wave":    return waveTL(sprites, intensity);
    case "sit":     return sitTL(sprites, intensity);
    case "punch":   return punchTL(sprites, intensity);
    case "kick":    return kickTL(sprites, intensity);
    case "victory": return victoryTL(sprites, intensity);
    case "dance":   return danceTL(sprites, intensity);
    case "stretch": return stretchTL(sprites, intensity);
    case "clap":    return clapTL(sprites, intensity);
    default:        return gsap.timeline();
  }
}

// ─── IDLE ─────────────────────────────────────────────────────────────────────
function idleTL(sprites: SpriteMap, k: number) {
  const tl   = gsap.timeline({ repeat: -1 });
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");
  const armL = sp(sprites, "armL");
  const armR = sp(sprites, "armR");
  const legL = sp(sprites, "legL");
  const legR = sp(sprites, "legR");

  // All parts breathe together
  for (const p of [body, head, armL, armR, legL, legR].filter(Boolean)) {
    const py = p.y;
    tl.to(p, { y: py - 4 * k, duration: 1.0, ease: "sine.inOut" }, 0)
      .to(p,  { y: py,         duration: 1.0, ease: "sine.inOut" }, 1);
  }

  // Gentle arm sway
  if (armL) { const r = armL.rotation;
    tl.to(armL, { rotation: r - 0.07 * k, duration: 1.3, ease: "sine.inOut" }, 0.1)
      .to(armL,  { rotation: r,             duration: 1.3, ease: "sine.inOut" }, 1.4); }
  if (armR) { const r = armR.rotation;
    tl.to(armR, { rotation: r + 0.07 * k, duration: 1.3, ease: "sine.inOut" }, 0.1)
      .to(armR,  { rotation: r,             duration: 1.3, ease: "sine.inOut" }, 1.4); }

  return tl;
}

// ─── BOUNCE ───────────────────────────────────────────────────────────────────
function bounceTL(sprites: SpriteMap, k: number) {
  const tl   = gsap.timeline({ repeat: -1, repeatDelay: 0.1 });
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");
  const armL = sp(sprites, "armL");
  const armR = sp(sprites, "armR");
  const legL = sp(sprites, "legL");
  const legR = sp(sprites, "legR");

  const riseY  = 48 * k;
  const rise   = 0.28;
  const fall   = 0.24;
  const landAt = rise + fall;

  // All parts rise and fall as one unit
  for (const p of [body, head, armL, armR, legL, legR].filter(Boolean)) {
    const py = p.y;
    tl.to(p, { y: py - riseY, duration: rise, ease: "power2.out" }, 0)
      .to(p,  { y: py,         duration: fall, ease: "power2.in"  }, rise);
  }

  // Body squash/stretch on landing
  if (body) {
    const bsx = body.scale.x, bsy = body.scale.y;
    tl.to(body.scale, { x: bsx * (1 + 0.22 * k), y: bsy * (1 - 0.22 * k), duration: 0.08 }, landAt)
      .to(body.scale,  { x: bsx, y: bsy, duration: 0.22, ease: "elastic.out(1.1,0.4)" }, landAt + 0.08);
  }

  // Legs tuck during jump
  if (legL) { const r = legL.rotation;
    tl.to(legL, { rotation: r - 0.18 * k, duration: rise, ease: "power2.out" }, 0)
      .to(legL,  { rotation: r,             duration: fall, ease: "power2.in"  }, rise); }
  if (legR) { const r = legR.rotation;
    tl.to(legR, { rotation: r + 0.18 * k, duration: rise, ease: "power2.out" }, 0)
      .to(legR,  { rotation: r,             duration: fall, ease: "power2.in"  }, rise); }

  // Arms flap outward during jump (Y handled by the all-parts loop above)
  if (armL) { const r = armL.rotation;
    tl.to(armL, { rotation: r + 0.65 * k, duration: rise, ease: "power2.out" }, 0)
      .to(armL,  { rotation: r,             duration: fall + 0.1, ease: "power2.in" }, rise); }
  if (armR) { const r = armR.rotation;
    tl.to(armR, { rotation: r - 0.65 * k, duration: rise, ease: "power2.out" }, 0)
      .to(armR,  { rotation: r,             duration: fall + 0.1, ease: "power2.in" }, rise); }

  return tl;
}

// ─── WALK ─────────────────────────────────────────────────────────────────────
function walkTL(sprites: SpriteMap, k: number) {
  const tl  = gsap.timeline({ repeat: -1 });
  const legL = sp(sprites, "legL");
  const legR = sp(sprites, "legR");
  const armL = sp(sprites, "armL");
  const armR = sp(sprites, "armR");
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");

  const step = 0.45;
  const ang  = 25 * k;
  const angA = 22 * k;  // arm swing angle — opposite phase to same-side leg
  const arcY = 10 * k;  // arms rise when forward, dip when back

  if (legL) tl.fromTo(legL, { rotation: legL.rotation + ang * DEG }, { rotation: legL.rotation - ang * DEG, duration: step, ease: "sine.inOut" }, 0)
               .to(legL, { rotation: legL.rotation + ang * DEG, duration: step, ease: "sine.inOut" }, step);
  if (legR) tl.fromTo(legR, { rotation: legR.rotation - ang * DEG }, { rotation: legR.rotation + ang * DEG, duration: step, ease: "sine.inOut" }, 0)
               .to(legR, { rotation: legR.rotation - ang * DEG, duration: step, ease: "sine.inOut" }, step);

  // power1.inOut = more linear mid-swing, no sticky slowdown at extremes
  if (armL) { const r = armL.rotation; const ay = armL.y;
    tl.fromTo(armL, { rotation: r - angA * DEG, y: ay + arcY },
                    { rotation: r + angA * DEG, y: ay - arcY, duration: step, ease: "power1.inOut" }, 0)
      .to(armL,     { rotation: r - angA * DEG, y: ay + arcY, duration: step, ease: "power1.inOut" }, step); }

  if (armR) { const r = armR.rotation; const ay = armR.y;
    tl.fromTo(armR, { rotation: r + angA * DEG, y: ay - arcY },
                    { rotation: r - angA * DEG, y: ay + arcY, duration: step, ease: "power1.inOut" }, 0)
      .to(armR,     { rotation: r + angA * DEG, y: ay - arcY, duration: step, ease: "power1.inOut" }, step); }

  for (const p of [body, head].filter(Boolean)) {
    const py = p.y; const h = step / 2;
    tl.to(p, { y: py - 3 * k, duration: h, ease: "sine.inOut" }, 0)
      .to(p,  { y: py,         duration: h, ease: "sine.inOut" }, h)
      .to(p,  { y: py - 3 * k, duration: h, ease: "sine.inOut" }, step)
      .to(p,  { y: py,         duration: h, ease: "sine.inOut" }, step + h);
  }

  return tl;
}

// ─── WAVE ─────────────────────────────────────────────────────────────────────
function waveTL(sprites: SpriteMap, k: number) {
  const tl   = gsap.timeline({ repeat: -1 });
  const armR = sp(sprites, "armR");
  const armL = sp(sprites, "armL");
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");
  const legL = sp(sprites, "legL");
  const legR = sp(sprites, "legR");

  if (armR) { const r = armR.rotation;
    tl.to(armR, { rotation: r - 65 * k * DEG, duration: 0.2, ease: "power2.out" }, 0)
      .to(armR,  { rotation: r - 45 * k * DEG, duration: 0.15, ease: "sine.inOut" })
      .to(armR,  { rotation: r - 65 * k * DEG, duration: 0.15, ease: "sine.inOut" })
      .to(armR,  { rotation: r - 45 * k * DEG, duration: 0.15, ease: "sine.inOut" })
      .to(armR,  { rotation: r - 65 * k * DEG, duration: 0.15, ease: "sine.inOut" })
      .to(armR,  { rotation: r - 45 * k * DEG, duration: 0.15, ease: "sine.inOut" })
      .to(armR,  { rotation: r,                 duration: 0.28, ease: "power2.in"  })
      .to(armR,  { rotation: r,                 duration: 0.35 }); }

  // Body + head slight shift up
  for (const p of [body, head].filter(Boolean)) {
    const py = p.y;
    tl.to(p, { y: py - 2 * k, duration: 0.6, ease: "sine.inOut" }, 0)
      .to(p,  { y: py,         duration: 0.6, ease: "sine.inOut" }); }

  // Opposite arm slight lean
  if (armL) { const r = armL.rotation;
    tl.to(armL, { rotation: r + 8 * k * DEG, duration: 0.6, ease: "sine.inOut" }, 0.1)
      .to(armL,  { rotation: r,               duration: 0.6, ease: "sine.inOut" }, 0.7); }

  for (const p of [legL, legR].filter(Boolean)) {
    const py = p.y;
    tl.to(p, { y: py - 2 * k, duration: 0.6, ease: "sine.inOut" }, 0)
      .to(p,  { y: py,         duration: 0.6, ease: "sine.inOut" }); }

  return tl;
}

// ─── RUN ──────────────────────────────────────────────────────────────────────
function runTL(sprites: SpriteMap, k: number) {
  const tl  = gsap.timeline({ repeat: -1 });
  const legL = sp(sprites, "legL");
  const legR = sp(sprites, "legR");
  const armL = sp(sprites, "armL");
  const armR = sp(sprites, "armR");
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");

  const step = 0.18;
  const ang  = 40 * k;
  const angA = 35 * k;
  const arcY = 18 * k;

  if (legL) tl.fromTo(legL, { rotation: legL.rotation + ang * DEG }, { rotation: legL.rotation - ang * DEG, duration: step, ease: "power2.inOut" }, 0)
               .to(legL, { rotation: legL.rotation + ang * DEG, duration: step, ease: "power2.inOut" }, step);
  if (legR) tl.fromTo(legR, { rotation: legR.rotation - ang * DEG }, { rotation: legR.rotation + ang * DEG, duration: step, ease: "power2.inOut" }, 0)
               .to(legR, { rotation: legR.rotation - ang * DEG, duration: step, ease: "power2.inOut" }, step);

  if (armL) { const r = armL.rotation; const ay = armL.y;
    tl.fromTo(armL, { rotation: r - angA * DEG, y: ay + arcY }, { rotation: r + angA * DEG, y: ay - arcY, duration: step, ease: "power1.inOut" }, 0)
      .to(armL,     { rotation: r - angA * DEG, y: ay + arcY, duration: step, ease: "power1.inOut" }, step); }
  if (armR) { const r = armR.rotation; const ay = armR.y;
    tl.fromTo(armR, { rotation: r + angA * DEG, y: ay - arcY }, { rotation: r - angA * DEG, y: ay + arcY, duration: step, ease: "power1.inOut" }, 0)
      .to(armR,     { rotation: r + angA * DEG, y: ay - arcY, duration: step, ease: "power1.inOut" }, step); }

  for (const p of [body, head].filter(Boolean)) {
    const py = p.y; const h = step / 2;
    tl.to(p, { y: py - 8 * k, duration: h, ease: "power2.out" }, 0)
      .to(p,  { y: py + 3 * k, duration: h, ease: "power2.in"  }, h)
      .to(p,  { y: py - 8 * k, duration: h, ease: "power2.out" }, step)
      .to(p,  { y: py + 3 * k, duration: h, ease: "power2.in"  }, step + h);
  }

  return tl;
}

// ─── JUMP ─────────────────────────────────────────────────────────────────────
function jumpTL(sprites: SpriteMap, k: number) {
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.5 });
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");
  const armL = sp(sprites, "armL");
  const armR = sp(sprites, "armR");
  const legL = sp(sprites, "legL");
  const legR = sp(sprites, "legR");

  const squat  = 0.14;
  const rise   = 0.30;
  const air    = 0.20;
  const fall   = 0.26;
  const landAt = squat + rise + air + fall;
  const riseY  = 65 * k;
  const squatY = 12 * k;

  for (const p of [body, head, armL, armR, legL, legR].filter(Boolean)) {
    const py = p.y;
    tl.to(p, { y: py + squatY, duration: squat, ease: "power2.out" }, 0)
      .to(p, { y: py - riseY,  duration: rise,  ease: "power3.out" }, squat)
      .to(p, { y: py - riseY,  duration: air                        }, squat + rise)
      .to(p, { y: py,          duration: fall,  ease: "power4.in"   }, squat + rise + air);
  }

  if (body) {
    const bsx = body.scale.x, bsy = body.scale.y;
    tl.to(body.scale, { x: bsx * (1 + 0.28 * k), y: bsy * (1 - 0.28 * k), duration: 0.07 }, landAt)
      .to(body.scale, { x: bsx, y: bsy, duration: 0.28, ease: "elastic.out(1.2, 0.4)" }, landAt + 0.07);
  }

  if (armL) { const r = armL.rotation;
    tl.to(armL, { rotation: r + 22 * k * DEG, duration: squat,  ease: "power2.out"   }, 0)
      .to(armL, { rotation: r + 88 * k * DEG, duration: rise,   ease: "power2.out"   }, squat)
      .to(armL, { rotation: r,                duration: fall,   ease: "power2.inOut" }, squat + rise + air); }
  if (armR) { const r = armR.rotation;
    tl.to(armR, { rotation: r - 22 * k * DEG, duration: squat,  ease: "power2.out"   }, 0)
      .to(armR, { rotation: r - 88 * k * DEG, duration: rise,   ease: "power2.out"   }, squat)
      .to(armR, { rotation: r,                duration: fall,   ease: "power2.inOut" }, squat + rise + air); }

  // Legs spread slightly in air
  if (legL) { const r = legL.rotation;
    tl.to(legL, { rotation: r - 16 * k * DEG, duration: squat + rise, ease: "power2.out" }, 0)
      .to(legL, { rotation: r,                duration: fall,          ease: "power2.in"  }, squat + rise + air); }
  if (legR) { const r = legR.rotation;
    tl.to(legR, { rotation: r + 16 * k * DEG, duration: squat + rise, ease: "power2.out" }, 0)
      .to(legR, { rotation: r,                duration: fall,          ease: "power2.in"  }, squat + rise + air); }

  return tl;
}

// ─── PUNCH ────────────────────────────────────────────────────────────────────
function punchTL(sprites: SpriteMap, k: number) {
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.35 });
  const armR = sp(sprites, "armR");
  const armL = sp(sprites, "armL");
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");

  const windup  = 0.12;
  const extend  = 0.07;
  const hold    = 0.05;
  const retract = 0.22;

  if (armR) { const r = armR.rotation; const ax = armR.x;
    tl.to(armR, { rotation: r + 18 * k * DEG, x: ax - 6 * k,  duration: windup,  ease: "power2.out"   }, 0)
      .to(armR,  { rotation: r - 60 * k * DEG, x: ax + 12 * k, duration: extend,  ease: "power3.out"   }, windup)
      .to(armR,  { rotation: r - 60 * k * DEG, x: ax + 12 * k, duration: hold                          }, windup + extend)
      .to(armR,  { rotation: r, x: ax,          duration: retract, ease: "power2.inOut" }, windup + extend + hold); }

  // Body lean into punch
  for (const p of [body, head].filter(Boolean)) { const px = p.x;
    tl.to(p, { x: px + 7 * k, duration: windup + extend, ease: "power2.out"   }, 0)
      .to(p,  { x: px,        duration: retract * 1.4,   ease: "power2.inOut" }, windup + extend + hold); }

  // Left arm pulls back as counterbalance
  if (armL) { const r = armL.rotation;
    tl.to(armL, { rotation: r - 14 * k * DEG, duration: windup,  ease: "power2.out"   }, 0)
      .to(armL,  { rotation: r + 10 * k * DEG, duration: extend,  ease: "power3.out"  }, windup)
      .to(armL,  { rotation: r,                duration: retract, ease: "power2.inOut" }, windup + extend + hold); }

  return tl;
}

// ─── KICK ─────────────────────────────────────────────────────────────────────
function kickTL(sprites: SpriteMap, k: number) {
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.45 });
  const legR = sp(sprites, "legR");
  const legL = sp(sprites, "legL");
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");
  const armL = sp(sprites, "armL");
  const armR = sp(sprites, "armR");

  const windup  = 0.14;
  const extend  = 0.09;
  const hold    = 0.06;
  const retract = 0.28;

  if (legR) { const r = legR.rotation;
    tl.to(legR, { rotation: r + 22 * k * DEG, duration: windup,  ease: "power2.out"  }, 0)
      .to(legR,  { rotation: r - 78 * k * DEG, duration: extend,  ease: "power3.out"  }, windup)
      .to(legR,  { rotation: r - 78 * k * DEG, duration: hold                          }, windup + extend)
      .to(legR,  { rotation: r,                duration: retract, ease: "power2.inOut" }, windup + extend + hold); }

  // Planted leg: slight scale compress (weight bearing)
  if (legL) { const psy = legL.scale.y;
    tl.to(legL.scale, { y: psy * (1 - 0.08 * k), duration: windup + extend,  ease: "power2.out"   }, 0)
      .to(legL.scale,  { y: psy,                   duration: retract,          ease: "power2.inOut" }, windup + extend + hold); }

  // Body and head: slight rise (weight shifts to support leg)
  for (const p of [body, head].filter(Boolean)) { const py = p.y;
    tl.to(p, { y: py - 5 * k, duration: windup + extend, ease: "power2.out"   }, 0)
      .to(p,  { y: py,        duration: retract + 0.18,  ease: "power2.inOut" }, windup + extend + hold); }

  // Arms spread for balance
  if (armL) { const r = armL.rotation;
    tl.to(armL, { rotation: r - 32 * k * DEG, duration: windup + extend, ease: "power2.out"   }, 0)
      .to(armL,  { rotation: r,                duration: retract,         ease: "power2.inOut" }, windup + extend + hold); }
  if (armR) { const r = armR.rotation;
    tl.to(armR, { rotation: r + 32 * k * DEG, duration: windup + extend, ease: "power2.out"   }, 0)
      .to(armR,  { rotation: r,                duration: retract,         ease: "power2.inOut" }, windup + extend + hold); }

  return tl;
}

// ─── VICTORY ──────────────────────────────────────────────────────────────────
function victoryTL(sprites: SpriteMap, k: number) {
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.3 });
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");
  const armL = sp(sprites, "armL");
  const armR = sp(sprites, "armR");
  const legL = sp(sprites, "legL");
  const legR = sp(sprites, "legR");

  const squat  = 0.12;
  const rise   = 0.28;
  const air    = 0.30;
  const fall   = 0.24;
  const landAt = squat + rise + air + fall;
  const riseY  = 55 * k;
  const squatY = 10 * k;

  for (const p of [body, head, armL, armR, legL, legR].filter(Boolean)) {
    const py = p.y;
    tl.to(p, { y: py + squatY, duration: squat, ease: "power2.out" }, 0)
      .to(p, { y: py - riseY,  duration: rise,  ease: "power3.out" }, squat)
      .to(p, { y: py - riseY,  duration: air                        }, squat + rise)
      .to(p, { y: py,          duration: fall,  ease: "power4.in"   }, squat + rise + air);
  }

  if (body) {
    const bsx = body.scale.x, bsy = body.scale.y;
    tl.to(body.scale, { x: bsx * (1 + 0.22 * k), y: bsy * (1 - 0.22 * k), duration: 0.07 }, landAt)
      .to(body.scale, { x: bsx, y: bsy, duration: 0.24, ease: "elastic.out(1.1, 0.4)" }, landAt + 0.07);
  }

  // Both arms shoot overhead during air
  if (armL) { const r = armL.rotation;
    tl.to(armL, { rotation: r + 22 * k * DEG,  duration: squat,  ease: "power2.out"   }, 0)
      .to(armL,  { rotation: r + 120 * k * DEG, duration: rise,   ease: "power2.out"   }, squat)
      // Slight wave at peak
      .to(armL,  { rotation: r + 105 * k * DEG, duration: air * 0.4, ease: "sine.inOut" }, squat + rise)
      .to(armL,  { rotation: r + 120 * k * DEG, duration: air * 0.6, ease: "sine.inOut" }, squat + rise + air * 0.4)
      .to(armL,  { rotation: r,                 duration: fall + 0.1, ease: "power2.inOut" }, squat + rise + air); }
  if (armR) { const r = armR.rotation;
    tl.to(armR, { rotation: r - 22 * k * DEG,  duration: squat,  ease: "power2.out"   }, 0)
      .to(armR,  { rotation: r - 120 * k * DEG, duration: rise,   ease: "power2.out"   }, squat)
      .to(armR,  { rotation: r - 105 * k * DEG, duration: air * 0.4, ease: "sine.inOut" }, squat + rise)
      .to(armR,  { rotation: r - 120 * k * DEG, duration: air * 0.6, ease: "sine.inOut" }, squat + rise + air * 0.4)
      .to(armR,  { rotation: r,                 duration: fall + 0.1, ease: "power2.inOut" }, squat + rise + air); }

  return tl;
}

// ─── DANCE ────────────────────────────────────────────────────────────────────
function danceTL(sprites: SpriteMap, k: number) {
  const tl = gsap.timeline({ repeat: -1 });
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");
  const armL = sp(sprites, "armL");
  const armR = sp(sprites, "armR");
  const legL = sp(sprites, "legL");
  const legR = sp(sprites, "legR");

  const beat   = 0.28;
  const swayX  = 13 * k;
  const armDeg = 58 * k;

  // Body & head: sway left → right → left → right (4 beats = 1 loop)
  for (const p of [body, head].filter(Boolean)) {
    const px = p.x;
    tl.to(p, { x: px + swayX, duration: beat, ease: "sine.inOut" }, 0)
      .to(p,  { x: px,        duration: beat, ease: "sine.inOut" }, beat)
      .to(p,  { x: px - swayX, duration: beat, ease: "sine.inOut" }, beat * 2)
      .to(p,  { x: px,        duration: beat, ease: "sine.inOut" }, beat * 3);
  }

  // Arms alternate: beat1 armL up / beat2 armR up / beat3 armL half / beat4 armR half
  if (armL) { const r = armL.rotation;
    tl.to(armL, { rotation: r + armDeg * DEG,       duration: beat, ease: "power2.out" }, 0)
      .to(armL,  { rotation: r,                      duration: beat, ease: "power2.in"  }, beat)
      .to(armL,  { rotation: r + armDeg * 0.5 * DEG, duration: beat, ease: "power2.out" }, beat * 2)
      .to(armL,  { rotation: r,                      duration: beat, ease: "power2.in"  }, beat * 3); }
  if (armR) { const r = armR.rotation;
    tl.to(armR, { rotation: r,                      duration: beat, ease: "power2.in"  }, 0)
      .to(armR,  { rotation: r - armDeg * DEG,       duration: beat, ease: "power2.out" }, beat)
      .to(armR,  { rotation: r,                      duration: beat, ease: "power2.in"  }, beat * 2)
      .to(armR,  { rotation: r - armDeg * 0.5 * DEG, duration: beat, ease: "power2.out" }, beat * 3); }

  // Legs: alternating stamp (offset by 2 beats)
  if (legL) { const py = legL.y;
    tl.to(legL, { y: py + 6 * k, duration: beat * 0.45, ease: "power2.in"  }, 0)
      .to(legL,  { y: py,        duration: beat * 0.55, ease: "power2.out" }, beat * 0.45)
      .to(legL,  { y: py + 6 * k, duration: beat * 0.45, ease: "power2.in"  }, beat * 2)
      .to(legL,  { y: py,        duration: beat * 0.55, ease: "power2.out" }, beat * 2.45); }
  if (legR) { const py = legR.y;
    tl.to(legR, { y: py + 6 * k, duration: beat * 0.45, ease: "power2.in"  }, beat)
      .to(legR,  { y: py,        duration: beat * 0.55, ease: "power2.out" }, beat * 1.45)
      .to(legR,  { y: py + 6 * k, duration: beat * 0.45, ease: "power2.in"  }, beat * 3)
      .to(legR,  { y: py,        duration: beat * 0.55, ease: "power2.out" }, beat * 3.45); }

  return tl;
}

// ─── STRETCH ──────────────────────────────────────────────────────────────────
function stretchTL(sprites: SpriteMap, k: number) {
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.6 });
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");
  const armL = sp(sprites, "armL");
  const armR = sp(sprites, "armR");
  const legL = sp(sprites, "legL");
  const legR = sp(sprites, "legR");

  const riseT  = 1.4;
  const holdT  = 0.9;
  const returnT = 1.1;
  const liftY  = 8 * k;

  // Arms slowly raise overhead, then return
  if (armL) { const r = armL.rotation;
    tl.to(armL, { rotation: r + 135 * k * DEG, duration: riseT, ease: "power1.inOut"  }, 0)
      .to(armL,  { rotation: r + 128 * k * DEG, duration: holdT, ease: "sine.inOut"    }, riseT)
      .to(armL,  { rotation: r + 135 * k * DEG, duration: holdT, ease: "sine.inOut"    }, riseT + holdT * 0.5)
      .to(armL,  { rotation: r,                 duration: returnT, ease: "power2.inOut" }, riseT + holdT); }
  if (armR) { const r = armR.rotation;
    tl.to(armR, { rotation: r - 135 * k * DEG, duration: riseT, ease: "power1.inOut"  }, 0)
      .to(armR,  { rotation: r - 128 * k * DEG, duration: holdT, ease: "sine.inOut"    }, riseT)
      .to(armR,  { rotation: r - 135 * k * DEG, duration: holdT, ease: "sine.inOut"    }, riseT + holdT * 0.5)
      .to(armR,  { rotation: r,                 duration: returnT, ease: "power2.inOut" }, riseT + holdT); }

  // Body & head lean back slightly, then forward as arms lower
  for (const p of [body, head].filter(Boolean)) { const py = p.y;
    tl.to(p, { y: py - liftY, duration: riseT,   ease: "power1.inOut"  }, 0)
      .to(p,  { y: py - liftY, duration: holdT,   ease: "sine.inOut"    }, riseT)
      .to(p,  { y: py,         duration: returnT, ease: "power2.inOut"  }, riseT + holdT); }

  // Legs: tiny rise on tip-toes during stretch
  for (const p of [legL, legR].filter(Boolean)) { const py = p.y;
    tl.to(p, { y: py - 4 * k, duration: riseT,   ease: "power1.inOut" }, 0)
      .to(p,  { y: py - 4 * k, duration: holdT                         }, riseT)
      .to(p,  { y: py,         duration: returnT, ease: "power2.inOut" }, riseT + holdT); }

  return tl;
}

// ─── CLAP ─────────────────────────────────────────────────────────────────────
function clapTL(sprites: SpriteMap, k: number) {
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.5 });
  const armL = sp(sprites, "armL");
  const armR = sp(sprites, "armR");
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");

  const fwd  = 0.08;  // time to clap forward
  const back = 0.12;  // time to pull back
  const rest = 0.22;  // rest between bursts
  const deg  = 50 * k;

  // 3 rapid claps then rest
  for (let i = 0; i < 3; i++) {
    const t = i * (fwd + back);
    if (armL) { const r = armL.rotation;
      tl.to(armL, { rotation: r + deg * DEG, duration: fwd,  ease: "power3.out" }, t)
        .to(armL,  { rotation: r,            duration: back, ease: "power2.in"  }, t + fwd); }
    if (armR) { const r = armR.rotation;
      tl.to(armR, { rotation: r - deg * DEG, duration: fwd,  ease: "power3.out" }, t)
        .to(armR,  { rotation: r,            duration: back, ease: "power2.in"  }, t + fwd); }
  }

  const burstEnd = 3 * (fwd + back);

  // Body bobs with each clap
  for (const p of [body, head].filter(Boolean)) { const py = p.y;
    for (let i = 0; i < 3; i++) {
      const t = i * (fwd + back);
      tl.to(p, { y: py - 4 * k, duration: fwd,  ease: "power2.out" }, t)
        .to(p,  { y: py,        duration: back, ease: "power2.in"  }, t + fwd);
    }
    tl.to(p, { y: py, duration: rest }, burstEnd);
  }

  return tl;
}

// ─── SIT ──────────────────────────────────────────────────────────────────────
function sitTL(sprites: SpriteMap, k: number) {
  const tl   = gsap.timeline({ repeat: -1 });
  const body = sp(sprites, "body");
  const head = sp(sprites, "head");
  const armL = sp(sprites, "armL");
  const armR = sp(sprites, "armR");
  const legL = sp(sprites, "legL");
  const legR = sp(sprites, "legR");

  const hold   = 2.0;
  const armDeg = 38 * k;
  const dropY  = 28 * k;
  const breath = 2 * k;

  // Body + head drop together
  for (const p of [body, head].filter(Boolean)) {
    const py = p.y;
    tl.to(p, { y: py + dropY,          duration: 0.4, ease: "power2.out" }, 0)
      .to(p,  { y: py + dropY - breath, duration: hold / 2, ease: "sine.inOut" })
      .to(p,  { y: py + dropY,          duration: hold / 2, ease: "sine.inOut" })
      .to(p,  { y: py, duration: 0.4, ease: "power2.in" });
  }

  // Arms: follow body drop + rotate forward clearly
  if (armL) { const r = armL.rotation; const ay = armL.y;
    tl.to(armL, { rotation: r + armDeg * DEG, y: ay + dropY * 0.75, duration: 0.4, ease: "power2.out" }, 0)
      .to(armL,  { rotation: r + armDeg * DEG, y: ay + dropY * 0.75, duration: hold })
      .to(armL,  { rotation: r, y: ay, duration: 0.4, ease: "power2.in" }); }
  if (armR) { const r = armR.rotation; const ay = armR.y;
    tl.to(armR, { rotation: r - armDeg * DEG, y: ay + dropY * 0.75, duration: 0.4, ease: "power2.out" }, 0)
      .to(armR,  { rotation: r - armDeg * DEG, y: ay + dropY * 0.75, duration: hold })
      .to(armR,  { rotation: r, y: ay, duration: 0.4, ease: "power2.in" }); }

  // Legs: slight rise + mild vertical compression → squat look, feet stay visible
  for (const p of [legL, legR].filter(Boolean)) {
    const py  = p.y;
    const psy = p.scale.y;
    tl.to(p,       { y: py - dropY * 0.10, duration: 0.4, ease: "power2.out" }, 0)
      .to(p.scale,  { y: psy * 0.88,        duration: 0.4, ease: "power2.out" }, 0)
      .to(p,        { y: py - dropY * 0.10, duration: hold })
      .to(p.scale,  { y: psy * 0.88,        duration: hold }, "<")
      .to(p,        { y: py, duration: 0.4, ease: "power2.in" })
      .to(p.scale,  { y: psy, duration: 0.4, ease: "power2.in" }, "<");
  }

  return tl;
}
