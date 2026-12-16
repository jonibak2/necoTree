(() => {
  'use strict';

  const matrix = document.querySelector('#matrix');
  const figure = document.querySelector('#neco');
  const rain = matrix.getContext('2d', { alpha: false });
  const scene = figure.getContext('2d');
  const still = document.createElement('canvas').getContext('2d');
  const eyeInk = document.createElement('canvas').getContext('2d');
  const orbInk = document.createElement('canvas').getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const art = window.necoArt;
  const font = '"Neco Kanji", "Yu Gothic", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", "MS Gothic", sans-serif';
  const cell = 18;
  const orbRadiusCells = 10;
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/';
  const signature = 'g00fyjonathan';
  const rainGlyphs = '夢月猫雨銀花輝金神光流星闇夜影電恋魂桃空蝶花白鏡瞳雲紅雷桜愛幻楽無';
  const skyGlyphs = '一星光月空天流夜輪';
  const eyeGlyphs = '白目朱光星輪映晶瞳夢鏡';

  let width, height, pixelRatio, artSide, artLeft, artTop, frame;
  let orbitX, orbitY, orbitWidth, orbitHeight, orbRadius;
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
    return { x: orbitX + x, y: orbitY + y - x * .072, depth: Math.sin(angle) };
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

  function paintOrbitalEye(orb, kind) {
    const radius = orbRadius * (1 + orb.depth * .105);
    const cells = orbRadiusCells;
    const aimX = pointer ? clamp((pointer.x - orb.x) / (radius * 5), -1, 1) * .31 : .08;
    const aimY = pointer ? clamp((pointer.y - orb.y) / (radius * 5), -1, 1) * .32 : .19;
    const irisRadius = .395;
    orbInk.clearRect(0, 0, orbInk.canvas.width, orbInk.canvas.height);

    for (let y = -cells; y <= cells; y += 1) {
      for (let x = -cells; x <= cells; x += 1) {
        const px = x / cells;
        const py = y / cells;
        const edge = px * px + py * py;
        if (edge > 1) continue;

        const lx = px - aimX;
        const ly = py - aimY;
        const iris = Math.hypot(lx, ly);
        const gleam = Math.hypot(lx + .12, ly + .14);
        const slit = (lx / .10) ** 2 + (ly / .32) ** 2;
        const light = -px * .36 - py * .72 + Math.sqrt(1 - edge) * .67;
        const variation = Math.abs(x * 13 + y * 11) % eyeGlyphs.length;
        let color = light > .72 ? '#fff9ed' : light > .33 ? '#ffdbcf' : '#bd7b94';

        if (edge > .82) color = light > .07 ? '#f1aa68' : '#9f4569';
        if (iris < irisRadius) color = kind === 0 ? '#ff3d72' : '#ff345a';
        if (iris < irisRadius && iris > irisRadius * .86) color = '#a91e4d';
        if (slit < 1) color = '#2e081a';
        if (gleam < .11) color = '#fff1d4';

        const sx = (cells + x) * cell;
        const sy = (cells + y) * cell;
        orbInk.fillStyle = '#000';
        orbInk.fillRect(sx, sy, cell, cell);
        orbInk.fillStyle = color;
        orbInk.fillText(eyeGlyphs[variation], sx + cell * .5, sy + cell * .53);
      }
    }
    scene.drawImage(orbInk.canvas, orb.x - radius, orb.y - radius, radius * 2, radius * 2);
  }

  function paintScene() {
    scene.clearRect(0, 0, width, height);
    paintOrbit();
    const orbitalEyes = [pointOnOrbit(orbitTime + .23), pointOnOrbit(orbitTime + Math.PI + .23)];
    orbitalEyes.forEach((orb, index) => {
      if (orb.depth < 0) paintOrbitalEye(orb, index);
    });
    scene.drawImage(still.canvas, artLeft, artTop, artSide, artSide);
    const tile = artSide / frame.rows.length;
    scene.drawImage(eyeInk.canvas, artLeft, artTop + tile * eyeTop, artSide, tile * irisInk.height);
    orbitalEyes.forEach((orb, index) => {
      if (orb.depth >= 0) paintOrbitalEye(orb, index);
    });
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
    orbitWidth = artSide * .38;
    orbitHeight = stacked ? artSide * .05 : height * .098;
    orbRadius = artSide * (stacked ? .055 : .045);

    setCanvas(matrix, rain, width, height);
    setCanvas(figure, scene, width, height);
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
    orbInk.canvas.width = orbInk.canvas.height = (2 * orbRadiusCells + 1) * cell;
    orbInk.font = `800 ${cell}px ${font}`;
    orbInk.textAlign = 'center';
    orbInk.textBaseline = 'middle';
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
