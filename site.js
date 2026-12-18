(() => {
  'use strict';

  const matrix = document.querySelector('#matrix');
  const figure = document.querySelector('#neco');
  const rain = matrix.getContext('2d', { alpha: false });
  const scene = figure.getContext('2d');
  const still = document.createElement('canvas').getContext('2d');
  const eyeInk = document.createElement('canvas').getContext('2d');
  const satellites = document.querySelectorAll('.satellite');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const art = window.necoArt;
  const font = '"Neco Kanji", "Yu Gothic", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", "MS Gothic", sans-serif';
  const cell = 18;
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/';
  const signature = 'g00fyjonathan';
  const rainGlyphs = '夢月猫雨銀花輝金神光流星闇夜影電恋魂桃空蝶花白鏡瞳雲紅雷桜愛幻楽無';
  const skyGlyphs = '一星光月空天流夜輪';

  let width, height, pixelRatio, artSide, artLeft, artTop, frame;
  let orbitX, orbitY, orbitWidth, orbitHeight;
  let streaks = [];
  const irisInk = document.createElement('canvas');
  let eyeTop;
  let pointer = null;
  let previous = 0;
  let rainElapsed = 0;
  let orbitTime = 0;
  let eyesX = 0;
  let eyesY = 0;

  const clamp = (number, min, max) => Math.min(max, Math.max(min, number));

  function setCanvas(canvas, context, w, h) {
    canvas.width = Math.max(1, Math.round(w * pixelRatio));
    canvas.height = Math.max(1, Math.round(h * pixelRatio));
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
  }

  const halos = [];
  const motes = '天羽猫星夢虹光雨炎晶金白神月火雪輪空紅風月花夜鏡雲光天星';
  const sprites = document.createElement('canvas');
  const glow = document.createElement('canvas');
  const tileSize = 72;
  const turn = 2 * Math.PI;
  let haloTime = 0;

  function prepareHalos() {
    // Cache the soft light and each luminous glyph once, after the font loads.
    glow.width = glow.height = 384;
    const haze = glow.getContext('2d');
    const light = haze.createRadialGradient(192, 192, 0, 192, 192, 192);
    light.addColorStop(0, '#e893310a');
    light.addColorStop(.23, '#ffbe5634');
    light.addColorStop(.34, '#ffce6259');
    light.addColorStop(.48, '#ffb73c3b');
    light.addColorStop(.69, '#f58b1518');
    light.addColorStop(1, '#e66f0000');
    haze.fillStyle = light;
    haze.fillRect(0, 0, 384, 384);

    sprites.width = tileSize * motes.length;
    sprites.height = tileSize;
    const ink = sprites.getContext('2d');
    ink.font = '800 29px ' + font;
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.shadowColor = '#ffb333bc';
    ink.shadowBlur = 9;
    for (let i = 0; i < motes.length; i++) {
      ink.fillStyle = ['#ffd374', '#fff1af', '#ffbd4d', '#fff9d6'][i % 4];
      ink.fillText(motes[i], (i + .5) * tileSize, tileSize / 2 + 1);
    }

    // Independent seed keeps the matrix and the halo patterns separate.
    let seed = 7121;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    document.querySelectorAll('.profiles a').forEach((link, index) => {
      const canvas = document.createElement('canvas');
      canvas.className = 'halo';
      canvas.setAttribute('aria-hidden', 'true');
      link.prepend(canvas);
      const main = link.classList.contains('ngplus');
      // Opposite glyphs share one trajectory and fade together to keep the light centered.
      const pairs = Array.from({ length: main ? 107 : 74 }, (_, i) => ({
        angle: i * Math.PI * (3 - Math.sqrt(5)) + random() * .32,
        phase: random(),
        lifetime: 2.2 + 2.6 * random(),
        drift: (random() - .5) * .85,
        start: .24 + .26 * random(),
        distance: .38 + .69 * random(),
        glyph: Math.floor(random() * motes.length),
        size: .127 + .078 * random(),
        strength: .53 + .47 * random()
      }));
      halos.push({ ink: canvas.getContext('2d'), main, pairs, phase: index * 2.18 });
    });
  }

  function resizeHalos() {
    const ratio = Math.min(3, devicePixelRatio || 1);
    const sizes = halos.map(({ ink }) => Math.round(ink.canvas.getBoundingClientRect().width * ratio));
    halos.forEach(({ ink }, i) => {
      const side = sizes[i];
      ink.canvas.width = ink.canvas.height = side;
      ink.setTransform(side / 3, 0, 0, side / 3, side / 2, side / 2);
    });
  }

  function paintHalos() {
    for (const { ink, main, pairs, phase } of halos) {
      const pulse = Math.sin(haloTime * (1.68 + .19 * Math.cos(phase)) + phase);
      const energy = main ? 1.49 + .29 * pulse : .84 + .19 * pulse;
      ink.clearRect(-1.5, -1.5, 3, 3);
      const radius = (main ? 1.42 : 1.28) + .075 * pulse;
      ink.globalAlpha = main ? .91 + .09 * pulse : energy * .72;
      ink.drawImage(glow, -radius, -radius, 2 * radius, 2 * radius);
      for (const p of pairs) {
        const age = (haloTime / p.lifetime + p.phase) % 1;
        const r = p.start + p.distance * age ** 1.34;
        const angle = p.angle + phase + p.drift * age + .12 * haloTime;
        const twinkle = .72 + .28 * Math.sin(haloTime * 4.3 + p.angle * .59 + p.phase * turn);
        const opacity = Math.sin(Math.PI * age) ** 1.6 * twinkle * energy * p.strength;
        if (opacity < .018) continue;
        const size = p.size * (1.1 - .24 * age);
        const x = r * Math.cos(angle);
        const y = r * Math.sin(angle);
        ink.globalAlpha = Math.min(1, opacity);
        ink.drawImage(sprites, p.glyph * tileSize, 0, tileSize, tileSize,
          x - size / 2, y - size / 2, size, size);
        ink.drawImage(sprites, p.glyph * tileSize, 0, tileSize, tileSize,
          -x - size / 2, -y - size / 2, size, size);
      }
    }
  }

  function makeRain() {
    const spacing = clamp(width / 58, 19, 32);
    const columns = Math.ceil(width / spacing);
    streaks = Array.from({ length: columns }, (_, i) => {
      const isName = i % 3 === 1;
      const size = Math.round(Math.min(spacing * .8, 21) * (.58 + Math.random() * .42));
      const length = 10 + Math.floor(Math.random() * 16);
      const text = isName ? signature : Array.from({ length }, () =>
        rainGlyphs[Math.floor(Math.random() * rainGlyphs.length)]
      ).join('');
      const step = size * 1.28;
      return {
        x: (i + .5) * width / columns,
        y: Math.random() * (height + text.length * step),
        font: isName ? `bold ${size + 2}px Consolas, monospace` : `800 ${size}px ${font}`,
        text, step,
        speed: 38 + Math.random() * 84,
        light: (isName ? .58 : .3) + Math.random() * .39,
      };
    });
  }

  function paintRain(delta) {
    rain.fillStyle = '#000';
    rain.fillRect(0, 0, width, height);

    for (const streak of streaks) {
      streak.y += streak.speed * delta;
      const length = streak.text.length;
      if (streak.y - streak.step * length > height) {
        streak.y = -Math.random() * height * .12;
      }

      rain.font = streak.font;
      for (let i = 0; i < length; i += 1) {
        const age = length - 1 - i;
        const y = streak.y - age * streak.step;
        if (y < -streak.step || y > height + streak.step) continue;
        const tail = 1 - age / length;
        rain.globalAlpha = streak.light * (streak.text === signature ? .22 + .78 * tail : tail ** 1.5);
        rain.fillStyle = age === 0 ? '#ffbcdf' : age < 3 ? '#ff5db1' : '#f42e91';
        rain.fillText(streak.text[i], streak.x, y);
      }
    }
    rain.globalAlpha = 1;
  }

  function cellColor(x, y) {
    return frame.palette[alphabet.indexOf(frame.colors[y][x])];
  }

  function preparePortrait() {
    const size = frame.rows.length;
    const eyeRows = frame.eyes.flat();
    eyeTop = Math.min(...eyeRows.map(([y]) => y));
    const eyeHeight = Math.max(...eyeRows.map(([y]) => y)) - eyeTop + 1;

    // Both layers use the same fixed glyph grid, even at fractional display scales.
    still.canvas.width = still.canvas.height = size * cell;
    eyeInk.canvas.width = size * cell;
    eyeInk.canvas.height = eyeHeight * cell;
    for (const layer of [still, eyeInk]) {
      layer.font = `800 ${cell}px ${font}`;
      layer.textAlign = 'center';
      layer.textBaseline = 'middle';
    }

    // Only the iris colours are sampled. The outlines stay on the portrait.
    irisInk.width = size;
    irisInk.height = eyeHeight;
    const iris = irisInk.getContext('2d');
    const eyeMask = new Uint8Array(size * size);
    for (const [y, left, right, start, end] of eyeRows) {
      eyeMask.fill(1, y * size + left, y * size + right + 1);
      if (start < 0) continue;
      for (let x = start; x <= end; x += 1) {
        iris.fillStyle = cellColor(x, y);
        iris.fillRect(x, y - eyeTop, 1, 1);
      }
    }

    for (const [y, row] of frame.rows.entries()) {
      still.globalAlpha = clamp((size - 1 - y) / (size * .055), 0, 1);
      still.fillStyle = '#000';
      for (const match of row.matchAll(/\S+/g)) {
        still.fillRect(match.index * cell, y * cell, match[0].length * cell, cell);
      }
      for (let x = 0; x < size; x += 1) {
        if (row[x] === ' ') continue;
        const inEye = eyeMask[y * size + x];
        const layer = inEye ? eyeInk : still;
        layer.fillStyle = inEye ? '#fff' : cellColor(x, y);
        const line = inEye ? y - eyeTop : y;
        layer.fillText(row[x], (x + .5) * cell, (line + .53) * cell);
      }
    }
    eyeInk.globalCompositeOperation = 'source-atop';
    updateGaze();
  }

  function updateGaze() {
    // Constrain diagonal offsets to the same ellipse as the cardinal directions.
    const length = Math.max(1, Math.hypot(eyesX, eyesY));
    const dx = eyesX / length * still.canvas.width * .041;
    const dy = eyesY / length * still.canvas.height * .015;
    const { width, height } = eyeInk.canvas;
    eyeInk.fillStyle = '#fff';
    eyeInk.fillRect(0, 0, width, height);
    eyeInk.drawImage(irisInk, dx, dy, width, height);
  }

  function pointOnOrbit(angle) {
    const x = Math.cos(angle) * orbitWidth;
    const y = Math.sin(angle) * orbitHeight;
    return { x: orbitX + x, y: orbitY + y - x * .035, depth: Math.sin(angle) };
  }

  function paintOrbit() {
    const count = Math.round(orbitWidth / 3);
    scene.font = `800 ${clamp(artSide / 95, 5, 11)}px ${font}`;
    for (let i = 0; i < count; i += 1) {
      const point = pointOnOrbit(i / count * Math.PI * 2);
      scene.globalAlpha = point.depth > 0 ? .52 : .28;
      scene.fillStyle = i % 8 ? '#ff689f' : '#ffced9';
      scene.fillText(skyGlyphs[i % skyGlyphs.length], point.x, point.y);
    }
    scene.globalAlpha = 1;
  }

  function positionSatellites() {
    satellites.forEach((icon, index) => {
      const angle = orbitTime + .23 + (index + 1) * Math.PI;
      const { x, y, depth } = pointOnOrbit(angle);
      icon.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${1 + depth * .085})`;
    });
  }

  function paintScene() {
    scene.clearRect(0, 0, width, height);
    paintOrbit();
    positionSatellites();
    scene.drawImage(still.canvas, artLeft, artTop, artSide, artSide);
    const tile = artSide / frame.rows.length;
    scene.drawImage(eyeInk.canvas, artLeft, artTop + tile * eyeTop, artSide, tile * irisInk.height);
  }

  function resize() {
    width = figure.clientWidth;
    height = figure.clientHeight;
    pixelRatio = Math.min(devicePixelRatio || 1, 2);
    const stacked = width <= height;
    artSide = stacked
      ? Math.round(Math.min(width * 1.02, height * .6))
      : Math.round(Math.min(width * .68, height * .88));
    artLeft = Math.round(width * .5 - artSide * .48);
    artTop = Math.round(height * (stacked ? .555 : .635) - artSide * .5);
    orbitX = width / 2;
    orbitY = stacked ? artTop - artSide * .082 : height * .148;
    orbitWidth = artSide * (stacked ? .38 : .25);
    orbitHeight = stacked ? artSide * .05 : height * .097;
    const iconSize = artSide * (stacked ? .132 : .092);
    satellites.forEach(icon => { icon.style.width = iconSize + 'px'; });

    setCanvas(matrix, rain, width, height);
    setCanvas(figure, scene, width, height);
    resizeHalos();
    paintHalos();
    scene.imageSmoothingQuality = 'high';
    const nextFrame = artSide < 540 ? art.small : art.large;
    if (frame !== nextFrame) {
      frame = nextFrame;
      preparePortrait();
    }
    makeRain();
    paintRain(0);
    paintScene();
  }

  function aimAt(event) {
    pointer = { x: event.clientX, y: event.clientY };
  }

  window.addEventListener('pointermove', aimAt, { passive: true });
  window.addEventListener('pointerdown', aimAt, { passive: true });
  document.documentElement.addEventListener('pointerleave', (event) => {
    // A tap ends with pointerleave, even though the target is still on screen.
    if (event.pointerType !== 'touch') pointer = null;
  });
  window.addEventListener('pointercancel', () => { pointer = null; });
  window.addEventListener('blur', () => { pointer = null; });

  function start() {
    prepareHalos();
    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(animate);
  }

  function animate(now) {
    const delta = previous ? Math.min(.05, (now - previous) / 1000) : 0;
    previous = now;
    const targetX = pointer ? clamp((pointer.x - width / 2) / (artSide * .36), -1, 1) : 0;
    const targetY = pointer ? clamp((pointer.y - artTop - artSide * .56) / (artSide * .4), -1, 1) : 0;
    const response = motion.matches ? 1 : 1 - Math.exp(-delta * 16);
    const change = Math.abs(eyesX - targetX) + Math.abs(eyesY - targetY);
    eyesX += (targetX - eyesX) * response;
    eyesY += (targetY - eyesY) * response;

    if (!motion.matches) {
      orbitTime = (orbitTime + delta * .44) % (Math.PI * 2);
      haloTime += delta;
      paintHalos();
      rainElapsed += delta;
      if (rainElapsed >= 1 / 30) {
        paintRain(rainElapsed);
        rainElapsed = 0;
      }
    }
    if (change > .001) updateGaze();
    if (!motion.matches || change > .001) paintScene();
    requestAnimationFrame(animate);
  }

  document.fonts.load('800 18px "Neco Kanji"', '猫').then(start, start);
})();
