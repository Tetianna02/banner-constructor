(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('banner-canvas'),
    ctx = canvas.getContext('2d');
  const formats = {
    post: { width: 1080, height: 1080, label: 'Допис' },
    story: { width: 1080, height: 1920, label: 'Історія' },
    banner: { width: 1200, height: 628, label: 'Банер' }
  };
  const templateNames = {
    sale: 'Акція',
    new: 'Новинка',
    discount: 'Знижка',
    opening: 'Відкриття'
  };
  const shapeNames = {
    rect: 'Прямокутник',
    'round-rect': 'Заокруглений блок',
    square: 'Квадрат',
    circle: 'Коло',
    ellipse: 'Овал',
    triangle: 'Трикутник',
    diamond: 'Ромб',
    star: 'Зірка',
    hexagon: 'Шестикутник',
    heart: 'Серце',
    arrow: 'Стрілка',
    line: 'Лінія'
  };
  const palettes = {
    orange: {
      bg: '#ff6900',
      accent: '#fff0db',
      primary: '#ff6900',
      highlight: '#ffc900',
      ink: '#302016',
      light: '#ffffff',
      muted: '#656565'
    },
    berry: {
      bg: '#bf2f5c',
      accent: '#fff0f5',
      primary: '#bf2f5c',
      highlight: '#f8b5cd',
      ink: '#43172c',
      light: '#ffffff',
      muted: '#725b66'
    },
    forest: {
      bg: '#2f6848',
      accent: '#eef7e8',
      primary: '#2f6848',
      highlight: '#b4dc91',
      ink: '#1d382a',
      light: '#ffffff',
      muted: '#526a5a'
    },
    night: {
      bg: '#1c2740',
      accent: '#f1f4fb',
      primary: '#1c2740',
      highlight: '#f6c453',
      ink: '#1c2740',
      light: '#ffffff',
      muted: '#586478'
    }
  };
  const autosaveKey = 'rukavychka-banner-autosave-v2';
  const isShape = item => item && Object.hasOwn(shapeNames, item.type);
  const templateImages = window.VP_TEMPLATE_IMAGES || {};
  templateImages['official-logo'] = 'assets/rukavychka-logo-banner.png';
  let assets = {},
    imageCache = {},
    model,
    selectedId = null,
    selectedIds = new Set(),
    cropMode = false,
    history = [],
    historyIndex = -1,
    gesture = null,
    activeEditor = null,
    zoom = 1,
    serial = 1,
    guideLines = [],
    validationIds = new Set(),
    autosaveTimer = null,
    autosaveUnavailable = false;
  let customPresets = [],
    presetSelection = new Set(),
    presetsReady = false,
    presetsLoaded = Promise.resolve(),
    presetSaveQueue = Promise.resolve();
  const uid = () => 'e' + Date.now().toString(36) + (serial++).toString(36);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const element = (name, type, x, y, width, height, other = {}) => ({
    id: uid(),
    name,
    type,
    x,
    y,
    width,
    height,
    visible: true,
    opacity: 1,
    color: '#302016',
    fontFamily: 'Arial',
    fontSize: 44,
    bold: false,
    italic: false,
    align: 'left',
    ...other
  });
  const text = (
    name,
    value,
    x,
    y,
    width,
    height,
    size,
    color = '#302016',
    other = {}
  ) =>
    element(name, 'text', x, y, width, height, {
      text: value,
      fontSize: size,
      color,
      ...other
    });
  const money = value =>
    new Intl.NumberFormat('uk-UA', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value) + ' грн';
  const discount = () =>
    model.oldPrice > 0 &&
    model.newPrice >= 0 &&
    model.newPrice <= model.oldPrice
      ? Math.round(((model.oldPrice - model.newPrice) / model.oldPrice) * 100)
      : null;
  function boundText(item) {
    if (item.role === 'old-price') return money(model.oldPrice);
    if (item.role === 'new-price') return money(model.newPrice);
    if (item.role === 'discount')
      return discount() === null ? '—' : '−' + discount() + '%';
    if (item.role === 'period') return model.period;
    return item.brand || item.name === 'Логотип'
      ? (item.text || '').replace(/^\s*♧\s*/, '')
      : item.text || '';
  }
  function makeTemplate(key) {
    const m = {
      format: 'post',
      template: key,
      bg: '#ff6900',
      accent: '#fff0db',
      backgroundVisible: true,
      oldPrice: 199,
      newPrice: 149,
      period: '23–29 листопада',
      elements: []
    };
    const e = m.elements;
    if (key === 'sale') {
      e.push(
        element('Фото кави', 'image', 0, 280, 585, 735, { imageKey: 'coffee' })
      );
      e.push(
        text('Напис на пакеті', 'КАВА', 150, 560, 290, 85, 70, '#ffffff', {
          bold: true,
          align: 'center'
        })
      );
      e.push(
        text('Логотип', 'Рукавичка', 58, 38, 480, 80, 57, '#ffffff', {
          bold: true,
          brand: true
        })
      );
      e.push(
        text('Заголовок', 'АКЦІЯ ТИЖНЯ', 84, 142, 900, 120, 111, '#ffffff', {
          bold: true
        })
      );
      e.push(
        element('Значок знижки', 'circle', 345, 276, 220, 220, {
          color: '#ffc900'
        })
      );
      e.push(
        text('Знижка', '', 374, 328, 170, 110, 72, '#18120b', {
          bold: true,
          align: 'center',
          role: 'discount'
        })
      );
      e.push(
        text('Назва товару', 'Кава мелена', 560, 468, 475, 90, 64, '#302016', {
          bold: true
        })
      );
      e.push(text('Вага', '250 г', 564, 560, 300, 60, 48, '#302016'));
      e.push(
        text('Стара ціна', '', 565, 635, 375, 70, 49, '#656565', {
          role: 'old-price',
          strike: true
        })
      );
      e.push(
        element('Плашка ціни', 'rect', 510, 746, 540, 150, {
          color: '#ff6900',
          radius: 42
        })
      );
      e.push(
        text('Нова ціна', '', 535, 771, 510, 98, 82, '#ffffff', {
          bold: true,
          role: 'new-price',
          align: 'center'
        })
      );
      e.push(
        text('Період', '', 564, 958, 475, 64, 47, '#ffffff', {
          bold: true,
          role: 'period'
        })
      );
    } else if (key === 'new') {
      m.bg = '#e9f5df';
      m.accent = '#ffffff';
      e.push(
        element('Фото яблук', 'image', 470, 400, 570, 553, {
          imageKey: 'apple'
        })
      );
      e.push(
        element('Плашка', 'rect', 58, 120, 610, 150, {
          color: '#3f6b31',
          radius: 80
        })
      );
      e.push(
        text('Заголовок', 'НОВИНКА', 90, 155, 560, 100, 91, '#ffffff', {
          bold: true
        })
      );
      e.push(
        text('Назва товару', 'Свіжі яблука', 70, 440, 390, 185, 80, '#254222', {
          bold: true
        })
      );
      e.push(
        text('Опис', 'Смак, який надихає', 72, 645, 390, 105, 44, '#254222')
      );
      e.push(
        text('Ціна', '', 72, 785, 390, 90, 72, '#e44d17', {
          bold: true,
          role: 'new-price'
        })
      );
    } else if (key === 'discount') {
      m.bg = '#ffda1a';
      m.accent = '#fff4ca';
      e.push(
        element('Фото сиру', 'image', 400, 345, 630, 516, {
          imageKey: 'cheese'
        })
      );
      e.push(
        element('Плашка', 'rect', 60, 80, 720, 240, {
          color: '#ffffff',
          radius: 50
        })
      );
      e.push(
        text('Заголовок', 'ЗНИЖКА', 100, 105, 650, 120, 110, '#191919', {
          bold: true
        })
      );
      e.push(
        text('Знижка', '', 92, 212, 410, 108, 102, '#e53026', {
          bold: true,
          role: 'discount'
        })
      );
      e.push(
        text(
          'Назва товару',
          'Сир для всієї родини',
          70,
          880,
          940,
          72,
          60,
          '#191919',
          { bold: true }
        )
      );
      e.push(
        text('Нова ціна', '', 70, 958, 850, 80, 66, '#e53026', {
          bold: true,
          role: 'new-price'
        })
      );
    } else {
      m.bg = '#fff0da';
      m.accent = '#ffffff';
      e.push(
        element('Фото магазину', 'image', 175, 360, 790, 665, {
          imageKey: 'store'
        })
      );
      e.push(
        element('Плашка', 'rect', 55, 88, 965, 245, {
          color: '#ff6900',
          radius: 55
        })
      );
      e.push(
        text(
          'Заголовок',
          'ВІДКРИТТЯ\nМАГАЗИНУ!',
          85,
          105,
          905,
          220,
          95,
          '#ffffff',
          { bold: true }
        )
      );
      e.push(
        text('Період', '', 175, 965, 750, 75, 52, '#302016', {
          bold: true,
          align: 'center',
          role: 'period'
        })
      );
    }
    return m;
  }
  function snapshot() {
    const s = JSON.stringify(model);
    if (history[historyIndex] === s) return;
    validationIds.clear();
    history = history.slice(0, historyIndex + 1);
    history.push(s);
    if (history.length > 60) history.shift();
    historyIndex = history.length - 1;
    historyButtons();
    $('save-status').textContent = 'Незбережені зміни';
    queueAutosave();
  }
  function historyButtons() {
    $('undo').disabled = historyIndex <= 0;
    $('redo').disabled = historyIndex >= history.length - 1;
  }
  function restore(index) {
    if (index < 0 || index >= history.length) return;
    const previous = selectedId;
    historyIndex = index;
    model = JSON.parse(history[index]);
    selectedId = model.elements.some(e => e.id === previous)
      ? previous
      : model.elements.at(-1)?.id || null;
    selectedIds = new Set(selectionFor(current()).map(item => item.id));
    cropMode = false;
    validationIds.clear();
    refresh();
    historyButtons();
    $('save-status').textContent = 'Змінено';
    queueAutosave();
  }
  function openAutosaveDatabase() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(Error('Сховище недоступне'));
        return;
      }
      const request = indexedDB.open('rukavychka-banner-editor', 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore('projects');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function storedProject(key = 'current') {
    const db = await openAutosaveDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const request = db
          .transaction('projects', 'readonly')
          .objectStore('projects')
          .get(key);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  }
  async function saveInBrowser(payload, key = 'current') {
    const db = await openAutosaveDatabase();
    try {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('projects', 'readwrite');
        transaction.objectStore('projects').put(payload, key);
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      db.close();
    }
  }
  function queueAutosave() {
    if (autosaveUnavailable) return;
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(async () => {
      const used = new Set(
        model.elements.filter(e => e.type === 'image').map(e => e.imageKey)
      );
      const savedAssets = Object.fromEntries(
        Object.entries(assets).filter(([key]) => used.has(key))
      );
      const payload = {
        version: 1,
        model: JSON.parse(JSON.stringify(model)),
        assets: savedAssets
      };
      try {
        await saveInBrowser(payload);
        try {
          localStorage.removeItem(autosaveKey);
        } catch (error) {}
        $('save-status').textContent = 'Автоматично збережено';
      } catch (error) {
        try {
          localStorage.setItem(autosaveKey, JSON.stringify(payload));
          $('save-status').textContent = 'Автоматично збережено';
        } catch (fallbackError) {
          autosaveUnavailable = true;
          setStatus('Автозбереження недоступне. Збережіть проєкт у JSON.');
        }
      }
    }, 700);
  }
  function imageFor(key) {
    const src = assets[key] || templateImages[key];
    if (!src) return null;
    if (imageCache[key]?.src === src) return imageCache[key].image;
    const img = new Image();
    imageCache[key] = { image: img, src };
    img.onload = () => render();
    img.onerror = () => setStatus('Не вдалося завантажити фото.');
    img.src = src;
    return img;
  }
  function roundedRect(x, y, w, h, r) {
    const q = clamp(r || 0, 0, Math.min(w, h) / 2);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, q);
  }
  function drawBackground(w, h) {
    ctx.fillStyle = model.backgroundVisible ? model.bg : '#ffffff';
    ctx.fillRect(0, 0, w, h);
    if (!model.backgroundVisible) return;
    const sx = w / 1080,
      sy = h / 1080;
    if (model.template === 'sale') {
      ctx.fillStyle = model.accent;
      ctx.beginPath();
      ctx.moveTo(0, 405 * sy);
      ctx.bezierCurveTo(220 * sx, 255 * sy, 545 * sx, 325 * sy, w, 270 * sy);
      ctx.lineTo(w, 880 * sy);
      ctx.bezierCurveTo(640 * sx, 1040 * sy, 260 * sx, 850 * sy, 0, 1030 * sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = model.highlight || '#ffd122';
      ctx.lineWidth = 16 * Math.min(sx, sy);
      ctx.lineCap = 'round';
      for (const [x1, y1, x2, y2] of [
        [915, 40, 900, 100],
        [965, 62, 925, 124],
        [1005, 105, 955, 150]
      ]) {
        ctx.beginPath();
        ctx.moveTo(x1 * sx, y1 * sy);
        ctx.lineTo(x2 * sx, y2 * sy);
        ctx.stroke();
      }
    } else if (model.template === 'new') {
      ctx.fillStyle = model.accent;
      ctx.beginPath();
      ctx.ellipse(810 * sx, 690 * sy, 550 * sx, 490 * sy, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (model.template === 'opening') {
      ctx.fillStyle = model.accent;
      ctx.fillRect(0, 600 * sy, w, 480 * sy);
    }
  }
  function brandLogoLayout(item) {
    const pad = Math.min(8, item.height * 0.12, item.width * 0.06);
    const height = Math.max(
      1,
      Math.min(item.height - 2 * pad, ((item.width - 2 * pad) * 26) / 110)
    );
    const width = (height * 110) / 26;
    return {
      x: item.x + pad,
      y: item.y + (item.height - height) / 2,
      width,
      height,
      pillWidth: Math.min(item.width, width + 2 * pad)
    };
  }
  function drawText(item) {
    const value = boundText(item),
      size = clamp(item.fontSize || 44, 12, 300);
    const brand = item.brand || item.name === 'Логотип';
    ctx.save();
    ctx.beginPath();
    ctx.rect(item.x, item.y, item.width, item.height);
    ctx.clip();
    if (brand && value.trim() === 'Рукавичка') {
      const logo = imageFor('official-logo');
      if (logo?.complete && logo.naturalWidth) {
        const box = brandLogoLayout(item);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#0000002b';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        roundedRect(
          item.x,
          item.y,
          box.pillWidth,
          item.height,
          Math.min(16, item.height * 0.2)
        );
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.drawImage(logo, box.x, box.y, box.width, box.height);
        ctx.restore();
        return;
      }
    }
    const textWidth = Math.max(1, item.width);
    ctx.fillStyle = item.color || '#302016';
    ctx.font =
      (item.italic ? 'italic ' : '') +
      (item.bold ? 'bold ' : '') +
      size +
      'px "' +
      (item.fontFamily || 'Arial').replaceAll('"', '') +
      '"';
    ctx.textBaseline = 'top';
    ctx.textAlign = item.align || 'left';
    const x =
      item.align === 'center'
        ? item.x + textWidth / 2
        : item.align === 'right'
          ? item.x + item.width
          : item.x;
    const lines = [];
    for (const paragraph of value.split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > textWidth) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    lines.forEach((line, i) =>
      ctx.fillText(line, x, item.y + i * size * 1.12, textWidth)
    );
    if (item.strike) {
      ctx.strokeStyle = '#e73335';
      ctx.lineWidth = 5;
      const y = item.y + size * 0.55;
      ctx.beginPath();
      ctx.moveTo(item.x, y + 15);
      ctx.lineTo(
        item.x + Math.min(item.width, ctx.measureText(value).width),
        y - 18
      );
      ctx.stroke();
    }
    ctx.restore();
  }
  function shapePath(item) {
    const { x, y, width: w, height: h, type } = item,
      midX = x + w / 2,
      midY = y + h / 2;
    ctx.beginPath();
    if (type === 'rect' || type === 'round-rect') {
      roundedRect(
        x,
        y,
        w,
        h,
        type === 'round-rect' ? Math.min(w, h) * 0.2 : item.radius || 0
      );
      return;
    }
    if (type === 'square') {
      const side = Math.min(w, h);
      roundedRect(
        midX - side / 2,
        midY - side / 2,
        side,
        side,
        item.radius || 0
      );
      return;
    }
    if (type === 'circle' || type === 'ellipse') {
      const rx = type === 'circle' ? Math.min(w, h) / 2 : w / 2,
        ry = type === 'circle' ? rx : h / 2;
      ctx.ellipse(midX, midY, rx, ry, 0, 0, Math.PI * 2);
      return;
    }
    if (type === 'triangle') {
      ctx.moveTo(midX, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
    }
    if (type === 'diamond') {
      ctx.moveTo(midX, y);
      ctx.lineTo(x + w, midY);
      ctx.lineTo(midX, y + h);
      ctx.lineTo(x, midY);
    }
    if (type === 'hexagon') {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const px = midX + (Math.cos(a) * w) / 2,
          py = midY + (Math.sin(a) * h) / 2;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
    }
    if (type === 'star') {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (Math.PI / 5) * i,
          r = i % 2 ? 0.42 : 1;
        const px = midX + ((Math.cos(a) * w) / 2) * r,
          py = midY + ((Math.sin(a) * h) / 2) * r;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
    }
    if (type === 'heart') {
      ctx.moveTo(midX, y + h * 0.92);
      ctx.bezierCurveTo(
        x - w * 0.12,
        y + h * 0.53,
        x + w * 0.02,
        y - h * 0.1,
        midX,
        y + h * 0.23
      );
      ctx.bezierCurveTo(
        x + w * 0.98,
        y - h * 0.1,
        x + w * 1.12,
        y + h * 0.53,
        midX,
        y + h * 0.92
      );
    }
    if (type === 'arrow') {
      ctx.moveTo(x, y + h * 0.29);
      ctx.lineTo(x + w * 0.58, y + h * 0.29);
      ctx.lineTo(x + w * 0.58, y);
      ctx.lineTo(x + w, y + h * 0.5);
      ctx.lineTo(x + w * 0.58, y + h);
      ctx.lineTo(x + w * 0.58, y + h * 0.71);
      ctx.lineTo(x, y + h * 0.71);
    }
    if (type === 'line') {
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + w, y + h / 2);
      return;
    }
    ctx.closePath();
  }
  function drawItem(item) {
    if (!item.visible) return;
    if (item.type === 'text') return drawText(item);
    if (isShape(item)) {
      ctx.fillStyle = item.color || '#ff6900';
      shapePath(item);
      if (item.type === 'line') {
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = Math.max(8, item.height * 0.08);
        ctx.lineCap = 'round';
        ctx.stroke();
      } else ctx.fill();
      return;
    }
    if (item.type === 'image') {
      const img = imageFor(item.imageKey);
      if (!img || !img.complete || !img.naturalWidth) return;
      const fit = item.imageFit === 'cover' ? Math.max : Math.min;
      const scale =
        fit(item.width / img.naturalWidth, item.height / img.naturalHeight) *
        clamp(Number(item.imageZoom ?? 1), 1, 3);
      const iw = img.naturalWidth * scale,
        ih = img.naturalHeight * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(item.x, item.y, item.width, item.height);
      ctx.clip();
      ctx.translate(item.x + item.width / 2, item.y + item.height / 2);
      ctx.rotate(
        (clamp(Number(item.imageRotation ?? 0), -180, 180) * Math.PI) / 180
      );
      ctx.drawImage(
        img,
        -iw / 2 +
          (clamp(Number(item.imageOffsetX ?? 0), -100, 100) * item.width) / 200,
        -ih / 2 +
          (clamp(Number(item.imageOffsetY ?? 0), -100, 100) * item.height) /
            200,
        iw,
        ih
      );
      ctx.restore();
    }
  }
  function selectionBox(item, showHandles = true) {
    if (!item || !item.visible) return;
    const scale = canvas.width / canvas.getBoundingClientRect().width,
      unit = clamp(scale * 2, 2, 10),
      handle = clamp(scale * 6, 7, 22);
    ctx.save();
    ctx.strokeStyle = '#1689f2';
    ctx.lineWidth = unit;
    ctx.strokeRect(item.x, item.y, item.width, item.height);
    if (showHandles)
      for (const [x, y] of handles(item)) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - handle / 2, y - handle / 2, handle, handle);
        ctx.strokeRect(x - handle / 2, y - handle / 2, handle, handle);
      }
    ctx.restore();
  }
  const handles = item => [
    [item.x, item.y],
    [item.x + item.width, item.y],
    [item.x, item.y + item.height],
    [item.x + item.width, item.y + item.height]
  ];
  function render(showSelection = true) {
    const f = formats[model.format];
    if (canvas.width !== f.width || canvas.height !== f.height) {
      canvas.width = f.width;
      canvas.height = f.height;
    }
    ctx.clearRect(0, 0, f.width, f.height);
    drawBackground(f.width, f.height);
    model.elements.forEach(item => {
      ctx.save();
      ctx.globalAlpha = clamp(Number(item.opacity ?? 1), 0, 1);
      drawItem(item);
      ctx.restore();
    });
    if (showSelection) {
      drawValidationHighlights();
      for (const item of model.elements)
        if (selectedIds.has(item.id))
          selectionBox(item, selectedIds.size === 1);
      drawGuides();
    }
  }
  function drawValidationHighlights() {
    if (!validationIds.size) return;
    ctx.save();
    ctx.strokeStyle = '#e73335';
    ctx.lineWidth = Math.max(
      3,
      (canvas.width / canvas.getBoundingClientRect().width) * 3
    );
    ctx.setLineDash([12, 8]);
    for (const item of model.elements)
      if (validationIds.has(item.id) && item.visible)
        ctx.strokeRect(item.x, item.y, item.width, item.height);
    ctx.restore();
  }
  function drawGuides() {
    if (!guideLines.length) return;
    ctx.save();
    ctx.strokeStyle = '#ff6900';
    ctx.lineWidth = Math.max(
      2,
      canvas.width / canvas.getBoundingClientRect().width
    );
    ctx.setLineDash([12, 8]);
    for (const guide of guideLines) {
      ctx.beginPath();
      if (guide.axis === 'x') {
        ctx.moveTo(guide.value, 0);
        ctx.lineTo(guide.value, canvas.height);
      } else {
        ctx.moveTo(0, guide.value);
        ctx.lineTo(canvas.width, guide.value);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function measureTextOnBanner(item) {
    const value = String(boundText(item) ?? ''),
      size = clamp(item.fontSize || 44, 12, 300),
      lineHeight = size * 1.12;
    if (
      (item.brand || item.name === 'Логотип') &&
      value.trim() === 'Рукавичка'
    ) {
      const box = brandLogoLayout(item);
      return {
        value,
        size,
        boxes: [
          { x: item.x, y: item.y, width: box.pillWidth, height: item.height }
        ],
        squeezed: false,
        clipped: false
      };
    }
    const iconWidth = 0,
      textWidth = Math.max(1, item.width);
    ctx.save();
    ctx.font =
      (item.italic ? 'italic ' : '') +
      (item.bold ? 'bold ' : '') +
      size +
      'px "' +
      (item.fontFamily || 'Arial').replaceAll('"', '') +
      '"';
    const lines = [];
    let squeezed = false;
    for (const paragraph of value.split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > textWidth) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    const boxes = [];
    lines.forEach((line, index) => {
      const measured = ctx.measureText(line).width;
      if (measured > textWidth * 1.18) squeezed = true;
      const width = Math.min(measured, textWidth),
        y = item.y + index * lineHeight;
      const height = Math.min(size * 0.95, item.y + item.height - y);
      const x =
        item.align === 'center'
          ? item.x + iconWidth + (textWidth - width) / 2
          : item.align === 'right'
            ? item.x + item.width - width
            : item.x + iconWidth;
      if (width > 0 && height > 0) boxes.push({ x, y, width, height });
    });
    ctx.restore();
    return {
      value,
      size,
      boxes,
      squeezed,
      clipped:
        item.y + (lines.length - 1) * lineHeight + size * 0.95 >
        item.y + item.height + 3
    };
  }
  function collectValidationIssues() {
    const issues = [],
      visible = model.elements.filter(
        item => item.visible && (item.opacity ?? 1) > 0.01
      ),
      texts = [];
    for (const item of visible) {
      const bleed =
        item.type === 'image'
          ? Math.min(canvas.width, canvas.height) * 0.03
          : 0;
      if (
        item.x < 0 - bleed ||
        item.y < 0 - bleed ||
        item.x + item.width > canvas.width + bleed ||
        item.y + item.height > canvas.height + bleed
      )
        issues.push({
          message: '«' + item.name + '» виходить за межі банера.',
          ids: [item.id]
        });
      if (item.type === 'image') {
        const image = imageFor(item.imageKey);
        if (!image || (image.complete && !image.naturalWidth))
          issues.push({
            message: 'Не вдалося показати фото «' + item.name + '».',
            ids: [item.id]
          });
        else if (!image.complete)
          issues.push({
            message: 'Фото «' + item.name + '» ще завантажується.',
            ids: [item.id]
          });
      }
      if (item.type !== 'text') continue;
      const measured = measureTextOnBanner(item);
      texts.push({ item, boxes: measured.boxes });
      if (!measured.value.trim())
        issues.push({
          message: 'Текстовий шар «' + item.name + '» порожній.',
          ids: [item.id]
        });
      if (measured.clipped)
        issues.push({
          message:
            'Текст «' +
            item.name +
            '» обрізається рамкою. Збільште її висоту або зменште шрифт.',
          ids: [item.id]
        });
      if (measured.squeezed)
        issues.push({
          message:
            'Текст «' +
            item.name +
            '» стискається по ширині. Розширте рамку або зменште шрифт.',
          ids: [item.id]
        });
      if (measured.size < 22)
        issues.push({
          message:
            'Текст «' + item.name + '» може бути занадто дрібним для читання.',
          ids: [item.id]
        });
      if (measured.boxes.length) {
        const margin = Math.min(canvas.width, canvas.height) * 0.02;
        if (
          measured.boxes.some(
            box =>
              box.x < margin ||
              box.y < margin ||
              box.x + box.width > canvas.width - margin ||
              box.y + box.height > canvas.height - margin
          )
        )
          issues.push({
            message: 'Текст «' + item.name + '» дуже близько до краю банера.',
            ids: [item.id]
          });
      }
    }
    for (let a = 0; a < texts.length; a++)
      for (let b = a + 1; b < texts.length; b++) {
        const first = texts[a],
          second = texts[b];
        let overlap = false;
        for (const x of first.boxes) {
          for (const y of second.boxes) {
            const width =
              Math.min(x.x + x.width, y.x + y.width) - Math.max(x.x, y.x);
            const height =
              Math.min(x.y + x.height, y.y + y.height) - Math.max(x.y, y.y);
            if (
              width > 6 &&
              height > 6 &&
              width * height >
                Math.min(x.width * x.height, y.width * y.height) * 0.12
            ) {
              overlap = true;
              break;
            }
          }
          if (overlap) break;
        }
        if (overlap)
          issues.push({
            message:
              'Написи «' +
              first.item.name +
              '» і «' +
              second.item.name +
              '» накладаються.',
            ids: [first.item.id, second.item.id]
          });
      }
    if (discount() === null)
      issues.push({
        message: 'Перевірте ціни: нова ціна має бути від 0 до старої ціни.',
        ids: []
      });
    return issues;
  }
  function fitCanvas() {
    const f = formats[model.format],
      stage = $('canvas-stage');
    const maxW = Math.max(180, stage.clientWidth - 16),
      maxH = Math.max(200, stage.clientHeight - 16);
    const ratio = Math.min(maxW / f.width, maxH / f.height, 0.72) * zoom;
    canvas.style.width = Math.round(f.width * ratio) + 'px';
    canvas.style.height = Math.round(f.height * ratio) + 'px';
    $('zoom-value').textContent = Math.round(ratio * 100) + '%';
    render();
    positionTextEditor();
  }
  function current() {
    return model.elements.find(e => e.id === selectedId) || null;
  }
  function positionTextEditor() {
    if (!activeEditor) return;
    const { item, field } = activeEditor,
      r = canvas.getBoundingClientRect(),
      stage = $('canvas-stage').getBoundingClientRect(),
      scale = r.width / canvas.width;
    const iconWidth = 0;
    field.style.left =
      Math.round(r.left - stage.left + (item.x + iconWidth) * scale) + 'px';
    field.style.top = Math.round(r.top - stage.top + item.y * scale) + 'px';
    field.style.width =
      Math.max(95, Math.round((item.width - iconWidth) * scale)) + 'px';
    field.style.height = Math.max(40, Math.round(item.height * scale)) + 'px';
    field.style.fontSize =
      Math.max(12, Math.round(item.fontSize * scale)) + 'px';
    field.style.fontFamily = item.fontFamily || 'Arial';
    field.style.fontWeight = item.bold ? '700' : '400';
    field.style.fontStyle = item.italic ? 'italic' : 'normal';
    field.style.textAlign = item.align || 'left';
    field.style.color = item.color;
  }
  function finishTextEdit(commit) {
    if (!activeEditor) return;
    const { item, field, original } = activeEditor;
    activeEditor = null;
    if (!commit) item.text = original;
    else {
      item.text = field.value;
      item.name = item.text.split('\n')[0].slice(0, 25) || 'Текст';
    }
    field.remove();
    if (commit && item.text !== original) snapshot();
    updateLayers();
    updateProperties();
    render();
  }
  function startTextEdit(item, selectAll = false) {
    if (!item || item.type !== 'text') return;
    if (item.role) {
      const target = {
        discount: 'old-price',
        'old-price': 'old-price',
        'new-price': 'new-price',
        period: 'period'
      }[item.role];
      $(target)?.focus();
      $(target)?.select();
      setStatus('Цей текст змінюється в полі «Дані акції».');
      return;
    }
    if (activeEditor) finishTextEdit(true);
    select(item.id);
    const field = document.createElement('textarea');
    field.className = 'canvas-text-editor';
    field.value = item.text || '';
    field.setAttribute('aria-label', 'Редагування тексту на банері');
    $('canvas-stage').append(field);
    activeEditor = { item, field, original: item.text || '' };
    positionTextEditor();
    field.focus();
    if (selectAll) field.select();
    field.addEventListener('input', () => {
      item.text = field.value;
      render();
    });
    field.addEventListener('blur', () => finishTextEdit(true), { once: true });
    field.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finishTextEdit(false);
        canvas.focus();
      }
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        finishTextEdit(true);
        canvas.focus();
      }
    });
  }
  function setStatus(message) {
    $('save-status').textContent = message;
    $('footer-status').textContent = message;
  }
  function syncBound() {
    for (const item of model.elements)
      if (item.role) item.text = boundText(item);
  }
  function refresh() {
    syncBound();
    $('format-select').value = model.format;
    for (const button of document.querySelectorAll('[data-template]')) {
      const active = button.dataset.template === model.template;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    $('footer-status').textContent =
      'Шаблон: ' +
      templateNames[model.template] +
      ' · ' +
      formats[model.format].width +
      ' × ' +
      formats[model.format].height;
    updateLayers();
    updateProperties();
    fitCanvas();
  }
  function validCustomPreset(preset) {
    if (
      !preset ||
      typeof preset.id !== 'string' ||
      typeof preset.name !== 'string' ||
      !preset.name.trim() ||
      preset.name.length > 40
    )
      return false;
    if (
      ![
        preset.sourceWidth,
        preset.sourceHeight,
        preset.width,
        preset.height
      ].every(n => Number.isFinite(n) && n > 0 && n <= 10000)
    )
      return false;
    if (
      !Array.isArray(preset.elements) ||
      !preset.elements.length ||
      preset.elements.length > 100
    )
      return false;
    return preset.elements.every(
      item =>
        item &&
        ['text', 'image', ...Object.keys(shapeNames)].includes(item.type) &&
        ['x', 'y', 'width', 'height'].every(
          key =>
            Number.isFinite(item[key]) && item[key] >= 0 && item[key] <= 10000
        ) &&
        (item.type !== 'image' ||
          item.imageKey in templateImages ||
          typeof preset.assets?.[item.imageKey] === 'string')
    );
  }
  function renderCustomPresets() {
    const list = $('custom-presets');
    list.replaceChildren();
    if (!customPresets.length) {
      const empty = document.createElement('p');
      empty.className = 'custom-empty';
      empty.textContent =
        'Позначте шари нижче, щоб створити свій перший набір.';
      list.append(empty);
      return;
    }
    for (const preset of customPresets) {
      const card = document.createElement('div');
      card.className = 'custom-preset';
      card.style.setProperty('--preset-color', preset.color || '#ff6900');
      const apply = document.createElement('button');
      apply.type = 'button';
      apply.className = 'custom-preset-apply';
      apply.title = 'Додати набір «' + preset.name + '» на банер';
      const title = document.createElement('strong');
      title.textContent = preset.name;
      const count = document.createElement('span');
      count.textContent =
        preset.elements.length +
        ' ' +
        (preset.elements.length === 1 ? 'шар' : 'шарів');
      apply.append(title, count);
      apply.addEventListener('click', () => applyCustomPreset(preset));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'custom-preset-delete';
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'Видалити набір «' + preset.name + '»');
      let armed = false;
      remove.addEventListener('click', () => {
        if (!armed) {
          armed = true;
          remove.textContent = '?';
          remove.title = 'Натисніть ще раз, щоб видалити';
          setTimeout(() => {
            armed = false;
            remove.textContent = '×';
            remove.title = '';
          }, 3500);
          return;
        }
        customPresets = customPresets.filter(entry => entry.id !== preset.id);
        renderCustomPresets();
        persistCustomPresets();
      });
      card.append(apply, remove);
      list.append(card);
    }
  }
  function persistCustomPresets() {
    const payload = {
      version: 1,
      items: JSON.parse(JSON.stringify(customPresets))
    };
    presetSaveQueue = presetSaveQueue
      .catch(() => {})
      .then(async () => {
        try {
          await saveInBrowser(payload, 'presets');
          try {
            localStorage.removeItem('rukavychka-custom-presets-v1');
          } catch (error) {}
          $('save-status').textContent = 'Мої набори збережено';
        } catch (error) {
          try {
            localStorage.setItem(
              'rukavychka-custom-presets-v1',
              JSON.stringify(payload)
            );
            $('save-status').textContent = 'Мої набори збережено';
          } catch (fallbackError) {
            setStatus(
              'Не вдалося зберегти набори в браузері. Збережіть проєкт у JSON.'
            );
          }
        }
      });
    return presetSaveQueue;
  }
  async function loadCustomPresets() {
    let saved = null;
    try {
      saved = await storedProject('presets');
    } catch (error) {}
    if (!saved)
      try {
        saved = JSON.parse(
          localStorage.getItem('rukavychka-custom-presets-v1') || 'null'
        );
      } catch (error) {}
    if (saved?.version === 1 && Array.isArray(saved.items))
      customPresets = saved.items.filter(validCustomPreset).slice(0, 50);
    presetsReady = true;
    renderCustomPresets();
    updateLayers();
  }
  function applyCustomPreset(preset) {
    const scale = Math.min(
      canvas.width / preset.sourceWidth,
      canvas.height / preset.sourceHeight
    );
    const originX = Math.round((canvas.width - preset.width * scale) / 2),
      originY = Math.round((canvas.height - preset.height * scale) / 2);
    const imageKeys = new Map(),
      added = preset.elements.map(source => {
        const item = JSON.parse(JSON.stringify(source));
        item.id = uid();
        item.x = Math.round(
          clamp(originX + source.x * scale, 0, canvas.width - 30)
        );
        item.y = Math.round(
          clamp(originY + source.y * scale, 0, canvas.height - 30)
        );
        item.width = Math.round(
          clamp(source.width * scale, 30, canvas.width - item.x)
        );
        item.height = Math.round(
          clamp(source.height * scale, 30, canvas.height - item.y)
        );
        if (item.type === 'text')
          item.fontSize = Math.round(clamp(source.fontSize * scale, 12, 300));
        if (item.type === 'image' && preset.assets?.[source.imageKey]) {
          if (!imageKeys.has(source.imageKey)) {
            const key = 'preset-' + uid();
            assets[key] = preset.assets[source.imageKey];
            imageKeys.set(source.imageKey, key);
          }
          item.imageKey = imageKeys.get(source.imageKey);
        }
        return item;
      });
    model.elements.push(...added);
    selectedId = added.at(-1).id;
    selectedIds = new Set([selectedId]);
    presetSelection.clear();
    snapshot();
    refresh();
  }
  function updateLayers() {
    const list = $('layer-list');
    list.replaceChildren();
    const existing = new Set(model.elements.map(item => item.id));
    presetSelection = new Set(
      [...presetSelection].filter(id => existing.has(id))
    );
    $('save-custom-preset').disabled =
      !presetsReady || presetSelection.size === 0;
    model.elements
      .slice()
      .reverse()
      .forEach(item => {
        const row = document.createElement('li');
        row.className =
          'layer-row' + (selectedIds.has(item.id) ? ' is-selected' : '');
        const icon = document.createElement('span');
        icon.className = 'layer-icon';
        icon.textContent =
          item.type === 'text'
            ? 'T'
            : item.type === 'image'
              ? '▧'
              : item.type === 'circle' || item.type === 'ellipse'
                ? '◯'
                : item.type === 'star'
                  ? '★'
                  : item.type === 'heart'
                    ? '♥'
                    : '▢';
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.className = 'layer-preset-check';
        check.checked = presetSelection.has(item.id);
        check.setAttribute('aria-label', 'Додати до набору: ' + item.name);
        check.addEventListener('change', () => {
          if (check.checked) presetSelection.add(item.id);
          else presetSelection.delete(item.id);
          $('save-custom-preset').disabled =
            !presetsReady || presetSelection.size === 0;
        });
        const name = document.createElement('button');
        name.type = 'button';
        name.className = 'layer-name';
        name.textContent = item.name;
        name.title = item.name;
        name.addEventListener('click', event =>
          select(item.id, event.shiftKey)
        );
        name.addEventListener('dblclick', () => startTextEdit(item));
        const action = (label, title, fn) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'layer-action';
          b.textContent = label;
          b.title = title;
          b.setAttribute('aria-label', title + ' — ' + item.name);
          b.addEventListener('click', fn);
          return b;
        };
        const up = action('↑', 'Перемістити вперед', () =>
            moveLayer(item.id, 1)
          ),
          down = action('↓', 'Перемістити назад', () => moveLayer(item.id, -1));
        const index = model.elements.findIndex(e => e.id === item.id);
        up.disabled = index === model.elements.length - 1;
        down.disabled = index === 0;
        row.append(
          icon,
          check,
          name,
          up,
          down,
          action(
            item.visible ? '◉' : '○',
            item.visible ? 'Приховати' : 'Показати',
            () => {
              item.visible = !item.visible;
              if (!item.visible) {
                selectedIds.delete(item.id);
                if (selectedId === item.id)
                  selectedId = [...selectedIds][0] || null;
              }
              snapshot();
              refresh();
            }
          ),
          action('×', 'Видалити', () => remove(item.id))
        );
        list.append(row);
      });
    const bg = document.createElement('li');
    bg.className = 'layer-row';
    const name = document.createElement('span');
    name.className = 'layer-name';
    name.textContent = '▧  Фон';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'layer-action';
    toggle.textContent = model.backgroundVisible ? '◉' : '○';
    toggle.setAttribute('aria-label', 'Показати або приховати фон');
    toggle.addEventListener('click', () => {
      model.backgroundVisible = !model.backgroundVisible;
      snapshot();
      refresh();
    });
    bg.append(name, toggle);
    list.append(bg);
  }
  function moveLayer(id, direction) {
    const i = model.elements.findIndex(e => e.id === id),
      j = i + direction;
    if (i < 0 || j < 0 || j >= model.elements.length) return;
    [model.elements[i], model.elements[j]] = [
      model.elements[j],
      model.elements[i]
    ];
    snapshot();
    refresh();
  }
  function updateProperties() {
    const multiple = selectedIds.size > 1,
      item = multiple ? null : current();
    $('selected-summary').textContent = multiple
      ? 'Вибрано елементів: ' + selectedIds.size
      : item
        ? item.name +
          ' · ' +
          (item.type === 'text'
            ? 'Текст'
            : item.type === 'image'
              ? 'Фото'
              : shapeNames[item.type] || 'Елемент')
        : 'Виберіть елемент на банері або у списку шарів';
    $('duplicate-element').disabled = !selectedIds.size;
    $('delete-element').disabled = !selectedIds.size;
    $('text-properties').hidden = !item || item.type !== 'text';
    $('shape-properties').hidden = !isShape(item);
    $('image-properties').hidden = !item || item.type !== 'image';
    $('layout-properties').hidden = !item;
    $('selection-tools').hidden = !selectedIds.size;
    $('group-elements').disabled = selectedIds.size < 2;
    $('ungroup-elements').disabled = ![...selectedIds].some(
      id => model.elements.find(e => e.id === id)?.groupId
    );
    $('crop-photo').setAttribute(
      'aria-pressed',
      String(cropMode && item?.type === 'image')
    );
    $('crop-photo').textContent =
      cropMode && item?.type === 'image'
        ? 'Завершити пересування фото'
        : 'Пересунути фото в рамці';
    if (item?.type === 'text') {
      $('text-content').value = boundText(item);
      $('text-content').disabled = Boolean(item.role);
      $('bound-text-help').hidden = !item.role;
      $('font-family').value = item.fontFamily || 'Arial';
      $('font-size').value = item.fontSize;
      $('font-bold').setAttribute('aria-pressed', String(Boolean(item.bold)));
      $('font-italic').setAttribute(
        'aria-pressed',
        String(Boolean(item.italic))
      );
      document
        .querySelectorAll('[data-align]')
        .forEach(b =>
          b.setAttribute(
            'aria-pressed',
            String(b.dataset.align === (item.align || 'left'))
          )
        );
      $('text-color').value = item.color;
      $('text-color-value').textContent = item.color;
    }
    if (isShape(item)) {
      $('shape-color').value = item.color;
      $('shape-color-value').textContent = item.color;
    }
    if (item?.type === 'image') {
      $('image-fit').value = item.imageFit || 'contain';
      $('image-zoom').value = Math.round((item.imageZoom ?? 1) * 100);
      $('image-zoom-value').textContent = $('image-zoom').value + '%';
      $('image-offset-x').value = item.imageOffsetX ?? 0;
      $('image-offset-y').value = item.imageOffsetY ?? 0;
      $('image-rotation').value = item.imageRotation ?? 0;
      $('image-rotation-value').textContent = $('image-rotation').value + '°';
    }
    if (item) {
      for (const key of ['x', 'y', 'width', 'height'])
        $('element-' + key).value = Math.round(item[key]);
      const opacity = Math.round((item.opacity ?? 1) * 100);
      $('element-opacity').value = opacity;
      $('opacity-value').textContent = opacity + '%';
    }
    $('background-color').value = model.bg;
    document
      .querySelectorAll('[data-bg]')
      .forEach(b =>
        b.setAttribute('aria-pressed', String(b.dataset.bg === model.bg))
      );
    document
      .querySelectorAll('[data-palette]')
      .forEach(b =>
        b.setAttribute(
          'aria-pressed',
          String(b.dataset.palette === model.palette)
        )
      );
    $('old-price').value = model.oldPrice;
    $('new-price').value = model.newPrice;
    $('period').value = model.period;
    const d = discount();
    $('discount-result').textContent =
      d === null
        ? 'Вкажіть коректні ціни: стара має бути більшою за нову.'
        : 'Знижка: ' + d + '% · розраховано автоматично';
  }
  function selectionFor(item) {
    return item?.groupId
      ? model.elements.filter(e => e.groupId === item.groupId && e.visible)
      : item
        ? [item]
        : [];
  }
  function select(id, toggle = false, preserve = false) {
    const item = model.elements.find(e => e.id === id),
      members = selectionFor(item),
      ids = members.map(e => e.id);
    if (toggle) {
      if (ids.every(key => selectedIds.has(key)))
        ids.forEach(key => selectedIds.delete(key));
      else ids.forEach(key => selectedIds.add(key));
    } else if (!preserve || !item || !selectedIds.has(id))
      selectedIds = new Set(ids);
    selectedId = selectedIds.has(id) ? id : [...selectedIds][0] || null;
    if (
      !selectedIds.size ||
      model.elements.find(e => e.id === selectedId)?.type !== 'image'
    )
      cropMode = false;
    updateLayers();
    updateProperties();
    render();
  }
  function add(item) {
    model.elements.push(item);
    selectedId = item.id;
    selectedIds = new Set([item.id]);
    cropMode = false;
    snapshot();
    refresh();
  }
  function remove(id) {
    const i = model.elements.findIndex(e => e.id === id);
    if (i < 0) return;
    model.elements.splice(i, 1);
    selectedIds.delete(id);
    if (selectedId === id) selectedId = [...selectedIds][0] || null;
    cropMode = false;
    snapshot();
    refresh();
  }
  function removeSelected() {
    if (!selectedIds.size) return;
    model.elements = model.elements.filter(item => !selectedIds.has(item.id));
    selectedIds.clear();
    selectedId = null;
    cropMode = false;
    snapshot();
    refresh();
  }
  function duplicate() {
    const chosen = model.elements.filter(item => selectedIds.has(item.id));
    if (!chosen.length) return;
    const groups = new Map(),
      copies = chosen.map(item => {
        const copy = {
          ...item,
          id: uid(),
          name: item.name + ' (копія)',
          x: clamp(item.x + 32, 0, canvas.width - item.width),
          y: clamp(item.y + 32, 0, canvas.height - item.height)
        };
        if (item.groupId) {
          if (!groups.has(item.groupId)) groups.set(item.groupId, uid());
          copy.groupId = groups.get(item.groupId);
        }
        return copy;
      });
    model.elements.push(...copies);
    selectedIds = new Set(copies.map(item => item.id));
    selectedId = copies.at(-1).id;
    cropMode = false;
    snapshot();
    refresh();
  }
  $('group-elements').addEventListener('click', () => {
    if (selectedIds.size < 2) return;
    const groupId = uid();
    for (const item of model.elements)
      if (selectedIds.has(item.id)) item.groupId = groupId;
    snapshot();
    refresh();
    setStatus('Елементи згруповано. Їх можна рухати разом.');
  });
  $('ungroup-elements').addEventListener('click', () => {
    let changed = false;
    for (const item of model.elements)
      if (selectedIds.has(item.id) && item.groupId) {
        delete item.groupId;
        changed = true;
      }
    if (changed) {
      snapshot();
      refresh();
      setStatus('Групу роз’єднано.');
    }
  });
  document.querySelectorAll('[data-align-selection]').forEach(button =>
    button.addEventListener('click', () => {
      const items = model.elements.filter(item => selectedIds.has(item.id));
      if (!items.length) return;
      const axis = ['left', 'center', 'right'].includes(
        button.dataset.alignSelection
      )
        ? 'x'
        : 'y';
      const low = Math.min(...items.map(item => item[axis])),
        high = Math.max(
          ...items.map(
            item => item[axis] + item[axis === 'x' ? 'width' : 'height']
          )
        );
      const grouped =
        items.length > 1 &&
        items.every(item => item.groupId && item.groupId === items[0].groupId);
      const limit = axis === 'x' ? canvas.width : canvas.height;
      for (const item of items) {
        const size = item[axis === 'x' ? 'width' : 'height'],
          kind = button.dataset.alignSelection;
        const target = grouped
          ? (kind === 'left' || kind === 'top'
              ? 0
              : kind === 'right' || kind === 'bottom'
                ? limit - (high - low)
                : (limit - (high - low)) / 2) +
            (item[axis] - low)
          : kind === 'left' || kind === 'top'
            ? items.length === 1
              ? 0
              : low
            : kind === 'right' || kind === 'bottom'
              ? items.length === 1
                ? limit - size
                : high - size
              : (items.length === 1 ? limit - size : low + high - size) / 2;
        item[axis] = Math.round(clamp(target, 0, limit - size));
      }
      snapshot();
      refresh();
    })
  );
  function point(event) {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) * canvas.width) / box.width,
      y: ((event.clientY - box.top) * canvas.height) / box.height
    };
  }
  function hit(point) {
    for (let i = model.elements.length - 1; i >= 0; i--) {
      const e = model.elements[i];
      if (
        e.visible &&
        point.x >= e.x &&
        point.x <= e.x + e.width &&
        point.y >= e.y &&
        point.y <= e.y + e.height
      )
        return e;
    }
    return null;
  }
  function handleAt(point, item) {
    if (!item || !item.visible || selectedIds.size !== 1 || cropMode) return -1;
    const unit = clamp(
      (canvas.width / canvas.getBoundingClientRect().width) * 12,
      12,
      40
    );
    return handles(item).findIndex(
      ([x, y]) => Math.abs(point.x - x) <= unit && Math.abs(point.y - y) <= unit
    );
  }
  function snapPosition(item, x, y, excluded = new Set()) {
    const threshold = clamp(
      (canvas.width / canvas.getBoundingClientRect().width) * 6,
      8,
      24
    );
    const axes = [
      ['x', x, item.width, canvas.width],
      ['y', y, item.height, canvas.height]
    ];
    guideLines = [];
    const snapped = { x, y };
    for (const [axis, position, size, limit] of axes) {
      const targets = [0, limit / 2, limit];
      for (const other of model.elements) {
        if (other === item || excluded.has(other.id) || !other.visible)
          continue;
        const p = axis === 'x' ? other.x : other.y,
          s = axis === 'x' ? other.width : other.height;
        targets.push(p, p + s / 2, p + s);
      }
      let best = null;
      for (const anchor of [0, size / 2, size])
        for (const target of targets) {
          const delta = target - (position + anchor);
          if (
            Math.abs(delta) <= threshold &&
            (!best || Math.abs(delta) < Math.abs(best.delta))
          )
            best = { delta, target };
        }
      if (best) {
        snapped[axis] = clamp(
          Math.round(position + best.delta),
          0,
          limit - size
        );
        guideLines.push({ axis, value: best.target });
      }
    }
    return snapped;
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const p = point(event),
      old = current(),
      handle = handleAt(p, old);
    let item = old,
      mode = 'resize';
    if (handle < 0) {
      item = hit(p);
      mode = 'move';
      select(item?.id || null, event.shiftKey, true);
      if (event.shiftKey) return;
    }
    if (!item) return;
    if (cropMode && item.type === 'image') mode = 'crop';
    const members = model.elements.filter(e => selectedIds.has(e.id));
    const bounds = {
      x: Math.min(...members.map(e => e.x)),
      y: Math.min(...members.map(e => e.y))
    };
    bounds.width = Math.max(...members.map(e => e.x + e.width)) - bounds.x;
    bounds.height = Math.max(...members.map(e => e.y + e.height)) - bounds.y;
    canvas.setPointerCapture(event.pointerId);
    gesture = {
      id: item.id,
      mode,
      handle,
      start: p,
      bounds,
      members: members.map(e => ({ id: e.id, x: e.x, y: e.y })),
      original: {
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
        fontSize: item.fontSize,
        imageOffsetX: item.imageOffsetX ?? 0,
        imageOffsetY: item.imageOffsetY ?? 0
      },
      changed: false
    };
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', event => {
    const p = point(event);
    if (!gesture) {
      canvas.style.cursor =
        handleAt(p, current()) >= 0
          ? 'nwse-resize'
          : cropMode && hit(p)?.type === 'image'
            ? 'grab'
            : hit(p)
              ? 'move'
              : 'default';
      return;
    }
    const item = model.elements.find(e => e.id === gesture.id);
    if (!item) return;
    const dx = p.x - gesture.start.x,
      dy = p.y - gesture.start.y,
      o = gesture.original;
    if (gesture.mode === 'move') {
      const b = gesture.bounds,
        excluded = new Set(gesture.members.map(e => e.id));
      const targetX = clamp(b.x + dx, 0, canvas.width - b.width),
        targetY = clamp(b.y + dy, 0, canvas.height - b.height);
      const position = event.altKey
        ? ((guideLines = []), { x: targetX, y: targetY })
        : snapPosition(
            { x: b.x, y: b.y, width: b.width, height: b.height },
            targetX,
            targetY,
            excluded
          );
      for (const original of gesture.members) {
        const member = model.elements.find(e => e.id === original.id);
        if (member) {
          member.x = Math.round(original.x + position.x - b.x);
          member.y = Math.round(original.y + position.y - b.y);
        }
      }
    } else if (gesture.mode === 'crop') {
      guideLines = [];
      item.imageOffsetX = Math.round(
        clamp(o.imageOffsetX + (dx * 200) / item.width, -100, 100)
      );
      item.imageOffsetY = Math.round(
        clamp(o.imageOffsetY + (dy * 200) / item.height, -100, 100)
      );
    } else {
      guideLines = [];
      let x = o.x,
        y = o.y,
        w = o.width,
        h = o.height;
      if (gesture.handle === 0 || gesture.handle === 2) {
        x += dx;
        w -= dx;
      } else w += dx;
      if (gesture.handle === 0 || gesture.handle === 1) {
        y += dy;
        h -= dy;
      } else h += dy;
      w = Math.max(30, w);
      h = Math.max(30, h);
      x = clamp(x, 0, canvas.width - w);
      y = clamp(y, 0, canvas.height - h);
      const ratio = Math.min(w / o.width, h / o.height);
      if (
        item.type === 'image' ||
        ['circle', 'square', 'star', 'hexagon', 'heart'].includes(item.type)
      ) {
        w = Math.max(30, o.width * ratio);
        h = Math.max(30, o.height * ratio);
      }
      item.x = Math.round(x);
      item.y = Math.round(y);
      item.width = Math.round(Math.min(w, canvas.width - x));
      item.height = Math.round(Math.min(h, canvas.height - y));
      if (item.type === 'text')
        item.fontSize = Math.round(clamp(o.fontSize * ratio, 12, 300));
    }
    gesture.changed =
      gesture.changed ||
      gesture.members.some(original => {
        const member = model.elements.find(e => e.id === original.id);
        return member && (member.x !== original.x || member.y !== original.y);
      }) ||
      item.width !== o.width ||
      item.height !== o.height ||
      item.imageOffsetX !== o.imageOffsetX ||
      item.imageOffsetY !== o.imageOffsetY;
    render();
    event.preventDefault();
  });
  function finishGesture() {
    if (!gesture) return;
    if (gesture.changed) {
      snapshot();
      updateProperties();
    }
    gesture = null;
    guideLines = [];
    render();
  }
  canvas.addEventListener('pointerup', finishGesture);
  canvas.addEventListener('pointercancel', finishGesture);
  canvas.addEventListener('dblclick', event =>
    startTextEdit(hit(point(event)))
  );
  document.querySelectorAll('[data-template]').forEach(button =>
    button.addEventListener('click', () => {
      const key = button.dataset.template;
      if (!templateNames[key] || key === model.template) return;
      const f = model.format;
      model = makeTemplate(key);
      model.format = f;
      if (f !== 'post') {
        scaleFormat('post', f);
        reflowTemplate(f);
      }
      selectedId = null;
      selectedIds.clear();
      cropMode = false;
      snapshot();
      refresh();
    })
  );
  document.querySelectorAll('[data-preset]').forEach(button =>
    button.addEventListener('click', () => {
      const kind = button.dataset.preset,
        w = canvas.width,
        h = canvas.height,
        cx = Math.round(w * 0.53),
        cy = Math.round(h * 0.46);
      const primary = palettes[model.palette]?.primary || '#ff6900',
        highlight = palettes[model.palette]?.highlight || '#ffc900';
      let added = [];
      if (kind === 'discount') {
        added = [
          element('Значок знижки', 'circle', cx, cy, 225, 225, {
            color: highlight
          }),
          text('Знижка', '', cx + 20, cy + 69, 185, 90, 70, '#18120b', {
            bold: true,
            align: 'center',
            role: 'discount'
          })
        ];
      } else if (kind === 'new') {
        added = [
          element('Плашка новинки', 'round-rect', cx, cy, 330, 120, {
            color: primary
          }),
          text(
            'Напис новинки',
            'НОВИНКА',
            cx + 20,
            cy + 25,
            290,
            75,
            63,
            '#ffffff',
            { bold: true, align: 'center' }
          )
        ];
      } else if (kind === 'cta') {
        added = [
          element('Кнопка купити', 'round-rect', cx, cy, 330, 120, {
            color: primary
          }),
          text(
            'Напис кнопки',
            'КУПИТИ',
            cx + 20,
            cy + 26,
            290,
            75,
            64,
            '#ffffff',
            { bold: true, align: 'center' }
          )
        ];
      } else if (kind === 'delivery') {
        added = [
          element('Плашка доставки', 'round-rect', cx, cy, 445, 115, {
            color: primary
          }),
          text(
            'Доставка',
            'ДОСТАВКА 0 ₴',
            cx + 18,
            cy + 28,
            410,
            70,
            49,
            '#ffffff',
            { bold: true, align: 'center' }
          )
        ];
      }
      if (!added.length) return;
      for (const item of added) {
        item.x = clamp(item.x, 0, w - item.width);
        item.y = clamp(item.y, 0, h - item.height);
      }
      model.elements.push(...added);
      selectedId = added.at(-1).id;
      selectedIds = new Set([selectedId]);
      cropMode = false;
      snapshot();
      refresh();
    })
  );
  const presetDialog = $('preset-dialog');
  $('save-custom-preset').addEventListener('click', () => {
    if (!presetsReady || !presetSelection.size) return;
    $('preset-name').value = '';
    presetDialog.showModal();
    $('preset-name').focus();
  });
  $('preset-cancel').addEventListener('click', () => presetDialog.close());
  presetDialog.addEventListener('click', event => {
    if (event.target === presetDialog) presetDialog.close();
  });
  $('preset-form').addEventListener('submit', event => {
    event.preventDefault();
    const name = $('preset-name').value.trim();
    if (!name) return;
    const chosen = model.elements.filter(item => presetSelection.has(item.id));
    if (!chosen.length || chosen.length > 100 || customPresets.length >= 50) {
      setStatus(
        'Набір не збережено: виберіть до 100 шарів; максимум 50 наборів.'
      );
      return;
    }
    const minX = Math.min(...chosen.map(item => item.x)),
      minY = Math.min(...chosen.map(item => item.y));
    const maxX = Math.max(...chosen.map(item => item.x + item.width)),
      maxY = Math.max(...chosen.map(item => item.y + item.height));
    const presetAssets = {};
    for (const item of chosen)
      if (item.type === 'image' && assets[item.imageKey])
        presetAssets[item.imageKey] = assets[item.imageKey];
    const preset = {
      id: uid(),
      name: name.slice(0, 40),
      sourceWidth: canvas.width,
      sourceHeight: canvas.height,
      width: maxX - minX,
      height: maxY - minY,
      color: chosen.find(item => isShape(item))?.color || model.bg,
      elements: chosen.map(item => ({
        ...JSON.parse(JSON.stringify(item)),
        x: item.x - minX,
        y: item.y - minY
      })),
      assets: presetAssets
    };
    if (!validCustomPreset(preset)) {
      setStatus('Не вдалося зберегти цей набір.');
      return;
    }
    customPresets.push(preset);
    presetSelection.clear();
    presetDialog.close();
    renderCustomPresets();
    updateLayers();
    persistCustomPresets();
  });
  const quickDialog = $('quick-fill-dialog');
  $('quick-fill').addEventListener('click', () => {
    $('quick-template').value = ['sale', 'new', 'discount'].includes(
      model.template
    )
      ? model.template
      : 'sale';
    $('quick-name').value =
      model.elements.find(item => item.name === 'Назва товару')?.text || '';
    $('quick-old-price').value = model.oldPrice;
    $('quick-new-price').value = model.newPrice;
    $('quick-period').value = model.period;
    $('quick-photo').value = '';
    $('quick-fill-error').hidden = true;
    quickDialog.showModal();
    $('quick-name').focus();
  });
  $('quick-fill-cancel').addEventListener('click', () => quickDialog.close());
  quickDialog.addEventListener('click', event => {
    if (event.target === quickDialog) quickDialog.close();
  });
  $('quick-fill-form').addEventListener('submit', async event => {
    event.preventDefault();
    const error = $('quick-fill-error'),
      fail = message => {
        error.textContent = message;
        error.hidden = false;
      };
    error.hidden = true;
    const key = $('quick-template').value,
      name = $('quick-name').value.trim(),
      old = Number($('quick-old-price').value),
      next = Number($('quick-new-price').value),
      period = $('quick-period').value.trim(),
      file = $('quick-photo').files?.[0];
    if (
      !['sale', 'new', 'discount'].includes(key) ||
      !name ||
      !period ||
      !Number.isFinite(old) ||
      !Number.isFinite(next) ||
      old <= 0 ||
      next < 0 ||
      next > old
    ) {
      fail(
        'Заповніть назву, період і коректні ціни: нова ціна не більша за стару.'
      );
      return;
    }
    if (
      file &&
      (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(
        file.type
      ) ||
        file.size > 15 * 1024 * 1024)
    ) {
      fail('Фото має бути PNG, JPEG, WebP або GIF до 15 МБ.');
      return;
    }
    const previous = model,
      format = model.format,
      created = makeTemplate(key);
    model = created;
    model.oldPrice = old;
    model.newPrice = next;
    model.period = period.slice(0, 60);
    const title = model.elements.find(item => item.name === 'Назва товару');
    if (title) {
      title.text = name;
      while (title.fontSize > 22) {
        const measured = measureTextOnBanner(title);
        if (!measured.clipped && !measured.squeezed) break;
        title.fontSize -= 2;
      }
      const measured = measureTextOnBanner(title);
      if (measured.clipped || measured.squeezed) {
        model = previous;
        fail(
          'Назва надто довга для цього шаблону. Скоротіть її або відредагуйте банер вручну.'
        );
        return;
      }
    }
    if (file) {
      try {
        const source = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(Error('Не вдалося прочитати фото.'));
          reader.readAsDataURL(file);
        });
        const image = model.elements.find(item => item.type === 'image');
        if (image) {
          const imageKey = 'quick-' + uid();
          assets[imageKey] = source;
          image.imageKey = imageKey;
          model.elements = model.elements.filter(
            item => item.name !== 'Напис на пакеті'
          );
        }
      } catch (readError) {
        model = previous;
        fail(readError.message);
        return;
      }
    }
    if (format !== 'post') {
      model.format = format;
      scaleFormat('post', format);
      reflowTemplate(format);
    }
    if (title) {
      while (title.fontSize > 22) {
        const measured = measureTextOnBanner(title);
        if (!measured.clipped && !measured.squeezed) break;
        title.fontSize -= 2;
      }
      const measured = measureTextOnBanner(title);
      if (measured.clipped || measured.squeezed) {
        model = previous;
        fail(
          'Назва не вміщується в обраний формат. Скоротіть її або відредагуйте банер вручну.'
        );
        return;
      }
    }
    selectedId = title?.id || null;
    selectedIds = new Set(selectedId ? [selectedId] : []);
    cropMode = false;
    quickDialog.close();
    snapshot();
    refresh();
    setStatus('Банер створено. За потреби відредагуйте його елементи.');
  });
  $('add-text').addEventListener('click', () => {
    const item = text(
      'Новий текст',
      'Введіть текст',
      300,
      460,
      500,
      110,
      64,
      '#302016',
      { bold: true }
    );
    add(item);
    startTextEdit(item, true);
  });
  $('add-shape').addEventListener('click', () => {
    const type = $('shape-type').value;
    if (!shapeNames[type]) return;
    add(
      element(
        shapeNames[type],
        type,
        370,
        420,
        ['circle', 'square', 'star', 'hexagon', 'heart'].includes(type)
          ? 280
          : 300,
        ['circle', 'square', 'star', 'hexagon', 'heart'].includes(type)
          ? 280
          : 260,
        { color: '#ff6900' }
      )
    );
  });
  $('add-photo').addEventListener('click', () => $('photo-input').click());
  $('photo-input').addEventListener('change', async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (
      !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(
        file.type
      )
    )
      return setStatus('Оберіть фото PNG, JPEG, WebP або GIF.');
    if (file.size > 15 * 1024 * 1024)
      return setStatus('Фото завелике: максимум 15 МБ.');
    const reader = new FileReader();
    reader.onload = () => {
      const key = 'upload-' + uid();
      assets[key] = reader.result;
      add(element(file.name, 'image', 260, 350, 560, 560, { imageKey: key }));
    };
    reader.onerror = () => setStatus('Не вдалося відкрити фото.');
    reader.readAsDataURL(file);
  });
  $('duplicate-element').addEventListener('click', duplicate);
  $('delete-element').addEventListener('click', removeSelected);
  $('undo').addEventListener('click', () => restore(historyIndex - 1));
  $('redo').addEventListener('click', () => restore(historyIndex + 1));
  function scaleFormat(from, to) {
    const a = formats[from],
      b = formats[to],
      sx = b.width / a.width,
      sy = b.height / a.height;
    for (const item of model.elements) {
      item.x = Math.round(item.x * sx);
      item.y = Math.round(item.y * sy);
      item.width = Math.round(item.width * sx);
      item.height = Math.round(item.height * sy);
      if (item.type === 'text')
        item.height = Math.max(item.height, Math.ceil(item.fontSize * 1.15));
      item.x = clamp(item.x, 0, b.width - item.width);
      item.y = clamp(item.y, 0, b.height - item.height);
    }
  }
  function reflowSale(format) {
    const layouts = {
      story: {
        'Фото кави': [40, 610, 560, 700],
        'Напис на пакеті': [184, 877, 278, 81, 67],
        Логотип: [70, 70, 650, 120, 75],
        Заголовок: [70, 215, 940, 340, 150],
        'Значок знижки': [690, 640, 280, 280],
        Знижка: [718, 712, 224, 130, 92],
        'Назва товару': [640, 960, 420, 80, 64],
        Вага: [644, 1050, 300, 65, 50],
        'Стара ціна': [644, 1125, 400, 70, 52],
        'Плашка ціни': [50, 1400, 980, 170],
        'Нова ціна': [70, 1420, 940, 130, 109],
        Період: [140, 1770, 810, 80, 68]
      },
      banner: {
        'Фото кави': [0, 220, 570, 400],
        'Напис на пакеті': [125, 360, 310, 65, 45],
        Логотип: [52, 28, 500, 65, 44],
        Заголовок: [62, 105, 570, 85, 74],
        'Значок знижки': [440, 195, 135, 135],
        Знижка: [450, 230, 115, 70, 47],
        'Назва товару': [600, 225, 565, 75, 57],
        Вага: [605, 295, 310, 50, 38],
        'Стара ціна': [605, 350, 400, 55, 39],
        'Плашка ціни': [580, 425, 570, 105],
        'Нова ціна': [596, 438, 540, 80, 73],
        Період: [700, 555, 460, 50, 38]
      }
    };
    const layout = layouts[format];
    if (!layout) return;
    for (const item of model.elements) {
      const position = layout[item.name];
      if (!position) continue;
      [item.x, item.y, item.width, item.height] = position;
      if (item.type === 'text' && position[4]) item.fontSize = position[4];
    }
  }
  function reflowTemplate(format) {
    if (model.template === 'sale') {
      reflowSale(format);
      return;
    }
    const layouts = {
      new: {
        story: {
          'Фото яблук': [330, 480, 710, 689],
          Плашка: [58, 160, 700, 190],
          Заголовок: [105, 205, 620, 130, 110],
          'Назва товару': [80, 1260, 920, 120, 96],
          Опис: [82, 1395, 920, 75, 52],
          Ціна: [82, 1500, 920, 130, 110]
        },
        banner: {
          'Фото яблук': [640, 80, 500, 485],
          Плашка: [50, 50, 520, 115],
          Заголовок: [85, 70, 460, 80, 78],
          'Назва товару': [55, 235, 540, 80, 62],
          Опис: [57, 325, 540, 55, 40],
          Ціна: [57, 405, 540, 80, 64]
        }
      },
      discount: {
        story: {
          'Фото сиру': [100, 620, 880, 721],
          Плашка: [60, 170, 960, 350],
          Заголовок: [100, 190, 880, 170, 150],
          Знижка: [100, 365, 880, 140, 130],
          'Назва товару': [70, 1410, 940, 100, 72],
          'Нова ціна': [70, 1540, 940, 130, 110]
        },
        banner: {
          'Фото сиру': [600, 125, 550, 340],
          Плашка: [50, 48, 535, 245],
          Заголовок: [80, 72, 480, 90, 78],
          Знижка: [80, 180, 430, 105, 91],
          'Назва товару': [55, 470, 1080, 70, 54],
          'Нова ціна': [55, 540, 700, 70, 59]
        }
      },
      opening: {
        story: {
          'Фото магазину': [60, 600, 960, 808],
          Плашка: [55, 170, 970, 350],
          Заголовок: [95, 195, 890, 300, 130],
          Період: [90, 1500, 900, 90, 72]
        },
        banner: {
          'Фото магазину': [640, 175, 535, 340],
          Плашка: [50, 55, 565, 290],
          Заголовок: [78, 77, 510, 230, 73],
          Період: [150, 540, 900, 65, 52]
        }
      }
    };
    const layout = layouts[model.template]?.[format];
    if (!layout) return;
    for (const item of model.elements) {
      const position = layout[item.name];
      if (!position) continue;
      [item.x, item.y, item.width, item.height] = position;
      if (item.type === 'text' && position[4]) item.fontSize = position[4];
    }
  }
  $('format-select').addEventListener('change', event => {
    const next = event.target.value;
    if (!formats[next]) return;
    const old = model.format;
    if (old === next) return;
    model.formatLayouts ||= {};
    model.formatLayouts[old] = Object.fromEntries(
      model.elements.map(item => [
        item.id,
        {
          x: item.x,
          y: item.y,
          width: item.width,
          height: item.height,
          fontSize: item.fontSize
        }
      ])
    );
    const saved = model.formatLayouts[next];
    scaleFormat(old, next);
    if (saved) {
      for (const item of model.elements)
        if (saved[item.id]) Object.assign(item, saved[item.id]);
    } else reflowTemplate(next);
    model.format = next;
    selectedId = null;
    selectedIds.clear();
    cropMode = false;
    snapshot();
    refresh();
  });
  function editText(id, key, parse = String) {
    $(id).addEventListener('input', event => {
      const item = current();
      if (!item || item.type !== 'text') return;
      item[key] = parse(event.target.value);
      if (key === 'text')
        item.name = item.text.split('\n')[0].slice(0, 25) || 'Текст';
      render();
    });
    $(id).addEventListener('change', () => {
      snapshot();
      updateLayers();
    });
  }
  editText('text-content', 'text');
  editText('font-family', 'fontFamily');
  editText('font-size', 'fontSize', v => clamp(Number(v) || 12, 12, 300));
  editText('text-color', 'color');
  $('text-color').addEventListener(
    'input',
    e => ($('text-color-value').textContent = e.target.value)
  );
  for (const [id, key] of [
    ['font-bold', 'bold'],
    ['font-italic', 'italic']
  ])
    $(id).addEventListener('click', () => {
      const item = current();
      if (!item || item.type !== 'text') return;
      item[key] = !item[key];
      snapshot();
      updateProperties();
      render();
    });
  document.querySelectorAll('[data-align]').forEach(button =>
    button.addEventListener('click', () => {
      const item = current();
      if (!item || item.type !== 'text') return;
      item.align = button.dataset.align;
      snapshot();
      updateProperties();
      render();
    })
  );
  $('shape-color').addEventListener('input', event => {
    const item = current();
    if (!isShape(item)) return;
    item.color = event.target.value;
    $('shape-color-value').textContent = item.color;
    render();
  });
  $('shape-color').addEventListener('change', snapshot);
  $('image-fit').addEventListener('change', event => {
    const item = current();
    if (item?.type !== 'image') return;
    item.imageFit = event.target.value;
    snapshot();
    render();
  });
  for (const [id, key, parse] of [
    ['image-zoom', 'imageZoom', v => Number(v) / 100],
    ['image-offset-x', 'imageOffsetX', Number],
    ['image-offset-y', 'imageOffsetY', Number],
    ['image-rotation', 'imageRotation', Number]
  ]) {
    $(id).addEventListener('input', event => {
      const item = current();
      if (item?.type !== 'image') return;
      item[key] = parse(event.target.value);
      if (id === 'image-zoom')
        $('image-zoom-value').textContent = event.target.value + '%';
      if (id === 'image-rotation')
        $('image-rotation-value').textContent = event.target.value + '°';
      render();
    });
    $(id).addEventListener('change', snapshot);
  }
  $('image-reset').addEventListener('click', () => {
    const item = current();
    if (item?.type !== 'image') return;
    item.imageFit = 'contain';
    item.imageZoom = 1;
    item.imageOffsetX = 0;
    item.imageOffsetY = 0;
    item.imageRotation = 0;
    snapshot();
    updateProperties();
    render();
  });
  $('crop-photo').addEventListener('click', () => {
    if (current()?.type !== 'image' || selectedIds.size !== 1) return;
    cropMode = !cropMode;
    updateProperties();
    render();
    setStatus(
      cropMode
        ? 'Тягніть фото всередині рамки. Натисніть Esc для завершення.'
        : 'Пересування рамки відновлено.'
    );
  });
  for (const key of ['x', 'y', 'width', 'height']) {
    $('element-' + key).addEventListener('input', event => {
      const item = current();
      if (!item) return;
      const value = Number(event.target.value);
      if (!Number.isFinite(value)) return;
      const f = formats[model.format];
      if (key === 'width')
        item.width = Math.round(clamp(value, 30, f.width - item.x));
      else if (key === 'height')
        item.height = Math.round(clamp(value, 30, f.height - item.y));
      else if (key === 'x')
        item.x = Math.round(clamp(value, 0, f.width - item.width));
      else item.y = Math.round(clamp(value, 0, f.height - item.height));
      render();
    });
    $('element-' + key).addEventListener('change', () => {
      snapshot();
      updateProperties();
    });
  }
  $('element-opacity').addEventListener('input', event => {
    const item = current();
    if (!item) return;
    item.opacity = Number(event.target.value) / 100;
    $('opacity-value').textContent = event.target.value + '%';
    render();
  });
  $('element-opacity').addEventListener('change', snapshot);
  $('center-element').addEventListener('click', () => {
    const item = current();
    if (!item) return;
    item.x = Math.round((canvas.width - item.width) / 2);
    item.y = Math.round((canvas.height - item.height) / 2);
    snapshot();
    updateProperties();
    render();
  });
  function setBackground(value) {
    if (!/^#[0-9a-f]{6}$/i.test(value)) return;
    model.bg = value;
    model.palette = null;
    model.backgroundVisible = true;
    snapshot();
    updateProperties();
    render();
  }
  document
    .querySelectorAll('[data-bg]')
    .forEach(button =>
      button.addEventListener('click', () => setBackground(button.dataset.bg))
    );
  $('background-color').addEventListener('input', event => {
    model.bg = event.target.value;
    model.palette = null;
    model.backgroundVisible = true;
    render();
  });
  $('background-color').addEventListener('change', event =>
    setBackground(event.target.value)
  );
  document.querySelectorAll('[data-palette]').forEach(button =>
    button.addEventListener('click', () => {
      const key = button.dataset.palette,
        p = palettes[key];
      if (!p) return;
      model.palette = key;
      model.bg = p.bg;
      model.accent = p.accent;
      model.highlight = p.highlight;
      model.backgroundVisible = true;
      for (const item of model.elements) {
        if (item.type === 'image') continue;
        if (!item.paletteTone) {
          const color = (item.color || '').toLowerCase();
          item.paletteTone =
            item.name === 'Значок знижки'
              ? 'highlight'
              : item.type !== 'text'
                ? color === '#ffffff'
                  ? 'light'
                  : 'primary'
                : color === '#ffffff'
                  ? 'light'
                  : color === '#656565'
                    ? 'muted'
                    : color === '#e53026' || color === '#e44d17'
                      ? 'primary'
                      : 'ink';
        }
        item.color = p[item.paletteTone] || p.ink;
      }
      snapshot();
      updateProperties();
      render();
    })
  );
  function updateSale() {
    const old = Number($('old-price').value),
      next = Number($('new-price').value);
    if (
      !Number.isFinite(old) ||
      !Number.isFinite(next) ||
      old <= 0 ||
      next < 0 ||
      next > old
    ) {
      $('discount-result').textContent =
        'Стара ціна має бути більшою або рівною новій; обидві — додатні.';
      return;
    }
    model.oldPrice = old;
    model.newPrice = next;
    model.period = $('period').value.slice(0, 60);
    syncBound();
    if (current()?.role) $('text-content').value = boundText(current());
    $('discount-result').textContent =
      'Знижка: ' + discount() + '% · розраховано автоматично';
    render();
  }
  for (const id of ['old-price', 'new-price', 'period']) {
    $(id).addEventListener('input', updateSale);
    $(id).addEventListener('change', () => {
      updateSale();
      snapshot();
    });
  }
  function zoomBy(delta) {
    zoom = clamp(Math.round((zoom + delta) * 10) / 10, 0.5, 2);
    fitCanvas();
  }
  $('zoom-out').addEventListener('click', () => zoomBy(-0.1));
  $('zoom-in').addEventListener('click', () => zoomBy(0.1));
  function download(blob, name) {
    const url = URL.createObjectURL(blob),
      link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  async function saveProject() {
    await presetsLoaded;
    const payload = {
      version: 1,
      app: 'Рукавичка — конструктор банерів',
      model,
      assets,
      customPresets
    };
    download(
      new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json'
      }),
      'rukavychka-' + model.template + '-' + model.format + '.json'
    );
    $('save-status').textContent = 'Проєкт збережено';
  }
  $('save-project').addEventListener('click', saveProject);
  $('save-project-top').addEventListener('click', saveProject);
  $('import-project').addEventListener('click', () =>
    $('project-input').click()
  );
  $('open-project-top').addEventListener('click', () =>
    $('project-input').click()
  );
  $('project-input').addEventListener('change', async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 100 * 1024 * 1024) throw Error('Файл завеликий.');
      const value = JSON.parse(await file.text()),
        m = value.model;
      if (
        value.version !== 1 ||
        !m ||
        !formats[m.format] ||
        !templateNames[m.template] ||
        !Array.isArray(m.elements) ||
        m.elements.length > 500
      )
        throw Error('Невідомий формат проєкту.');
      for (const e of m.elements) {
        if (
          !e ||
          !['text', 'image', ...Object.keys(shapeNames)].includes(e.type) ||
          typeof e.id !== 'string' ||
          !['x', 'y', 'width', 'height'].every(
            k => Number.isFinite(e[k]) && e[k] >= 0 && e[k] < 10000
          )
        )
          throw Error('Некоректний елемент проєкту.');
        if (
          e.type === 'image' &&
          !(e.imageKey in templateImages) &&
          !(e.imageKey in (value.assets || {}))
        )
          throw Error('У проєкті відсутнє фото.');
      }
      assets =
        value.assets && typeof value.assets === 'object' ? value.assets : {};
      imageCache = {};
      model = m;
      selectedId = null;
      selectedIds.clear();
      cropMode = false;
      history = [];
      historyIndex = -1;
      snapshot();
      refresh();
      $('save-status').textContent = 'Проєкт відкрито';
      if (Array.isArray(value.customPresets)) {
        await presetsLoaded;
        const known = new Set(customPresets.map(preset => preset.id));
        for (const preset of value.customPresets.filter(validCustomPreset))
          if (!known.has(preset.id) && customPresets.length < 50) {
            customPresets.push(preset);
            known.add(preset.id);
          }
        renderCustomPresets();
        persistCustomPresets();
      }
    } catch (error) {
      setStatus('Імпорт не виконано: ' + error.message);
    }
  });
  const validationDialog = $('validation-dialog');
  function showValidation(forExport = false) {
    if (activeEditor) finishTextEdit(true);
    const issues = collectValidationIssues();
    validationIds = new Set(issues.flatMap(issue => issue.ids));
    render();
    $('validation-summary').textContent = issues.length
      ? 'Знайдено ' +
        issues.length +
        ' ' +
        (issues.length === 1 ? 'питання' : 'питань') +
        ' до банера.'
      : 'Проблем не знайдено. Банер готовий до експорту.';
    $('validation-summary').classList.toggle('is-clear', issues.length === 0);
    const list = $('validation-list');
    list.replaceChildren();
    for (const issue of issues.slice(0, 40)) {
      const row = document.createElement('li'),
        button = document.createElement('button');
      button.type = 'button';
      button.textContent = issue.message;
      button.addEventListener('click', () => {
        validationDialog.close();
        if (issue.ids[0]) {
          select(issue.ids[0]);
          document
            .querySelector('.layer-row.is-selected')
            ?.scrollIntoView({ block: 'nearest' });
        } else $('old-price').focus();
      });
      row.append(button);
      list.append(row);
    }
    if (issues.length > 40) {
      const more = document.createElement('li');
      more.textContent =
        'Ще ' +
        (issues.length - 40) +
        ' питань. Виправте показані й перевірте знову.';
      more.style.padding = '10px';
      list.append(more);
    }
    $('export-anyway').hidden = !forExport || issues.length === 0;
    if (!forExport || issues.length) validationDialog.showModal();
    return issues.length;
  }
  $('check-banner').addEventListener('click', () => showValidation());
  $('close-validation').addEventListener('click', () =>
    validationDialog.close()
  );
  $('validation-done').addEventListener('click', () =>
    validationDialog.close()
  );
  validationDialog.addEventListener('click', event => {
    if (event.target === validationDialog) validationDialog.close();
  });
  $('export-anyway').addEventListener('click', () => {
    validationDialog.close();
    exportPng();
  });
  async function exportPng() {
    const missing = model.elements.some(
      e =>
        e.visible &&
        e.type === 'image' &&
        (!imageFor(e.imageKey)?.complete || !imageFor(e.imageKey)?.naturalWidth)
    );
    if (missing) {
      setStatus('Зачекайте, поки фото завантажаться.');
      return;
    }
    try {
      render(false);
      const blob = await new Promise(resolve =>
        canvas.toBlob(resolve, 'image/png')
      );
      render(true);
      if (!blob) throw Error('Не вдалося створити PNG.');
      download(
        blob,
        'rukavychka-' +
          model.template +
          '-' +
          formats[model.format].width +
          'x' +
          formats[model.format].height +
          '.png'
      );
      $('save-status').textContent = 'PNG експортовано';
    } catch (error) {
      render(true);
      setStatus('Помилка експорту: ' + error.message);
    }
  }
  $('export-png').addEventListener('click', () => {
    if (!showValidation(true)) exportPng();
  });
  const previewDialog = $('preview-dialog');
  $('preview-banner').addEventListener('click', () => {
    try {
      render(false);
      $('preview-image').src = canvas.toDataURL('image/png');
      render(true);
      previewDialog.showModal();
    } catch (error) {
      render(true);
      setStatus('Не вдалося відкрити перегляд: ' + error.message);
    }
  });
  $('close-preview').addEventListener('click', () => previewDialog.close());
  previewDialog.addEventListener('click', event => {
    if (event.target === previewDialog) previewDialog.close();
  });
  document.addEventListener('keydown', event => {
    const editing =
      event.target instanceof Element &&
      event.target.closest('input,textarea,select,[contenteditable]') !== null;
    if (event.key === 'Escape' && cropMode) {
      cropMode = false;
      updateProperties();
      render();
      return;
    }
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'z' &&
      !editing
    ) {
      event.preventDefault();
      restore(historyIndex + (event.shiftKey ? 1 : -1));
    } else if (
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'y' &&
      !editing
    ) {
      event.preventDefault();
      restore(historyIndex + 1);
    } else if (
      (event.key === 'Delete' || event.key === 'Backspace') &&
      !editing &&
      selectedIds.size
    ) {
      event.preventDefault();
      removeSelected();
    } else if (
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'd' &&
      !editing
    ) {
      event.preventDefault();
      duplicate();
    } else if (
      !editing &&
      selectedIds.size &&
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
    ) {
      event.preventDefault();
      const n = event.shiftKey ? 10 : 1;
      for (const item of model.elements)
        if (selectedIds.has(item.id)) {
          item.x = clamp(
            item.x +
              (event.key === 'ArrowLeft'
                ? -n
                : event.key === 'ArrowRight'
                  ? n
                  : 0),
            0,
            canvas.width - item.width
          );
          item.y = clamp(
            item.y +
              (event.key === 'ArrowUp'
                ? -n
                : event.key === 'ArrowDown'
                  ? n
                  : 0),
            0,
            canvas.height - item.height
          );
        }
      snapshot();
      render();
    } else if (
      !editing &&
      current()?.type === 'text' &&
      !current().role &&
      !event.ctrlKey &&
      !event.metaKey &&
      (event.key === 'Enter' || event.key.length === 1)
    ) {
      event.preventDefault();
      const item = current();
      startTextEdit(item, event.key === 'Enter');
      if (event.key !== 'Enter') {
        activeEditor.field.value = event.key;
        activeEditor.field.dispatchEvent(new Event('input'));
      }
    }
  });
  let recovered = false;
  try {
    const saved = JSON.parse(localStorage.getItem(autosaveKey) || 'null');
    if (
      saved?.version === 1 &&
      saved.model &&
      formats[saved.model.format] &&
      templateNames[saved.model.template] &&
      Array.isArray(saved.model.elements) &&
      saved.model.elements.length <= 500
    ) {
      model = saved.model;
      assets =
        saved.assets && typeof saved.assets === 'object' ? saved.assets : {};
      recovered = true;
    }
  } catch (error) {
    autosaveUnavailable = true;
  }
  if (!recovered) model = makeTemplate('sale');
  selectedId = model.elements.find(e => e.name === 'Назва товару')?.id || null;
  selectedIds = new Set(selectedId ? [selectedId] : []);
  snapshot();
  refresh();
  $('save-status').textContent = recovered
    ? 'Автоматично відновлено'
    : 'Готово до редагування';
  clearTimeout(autosaveTimer);
  storedProject()
    .then(saved => {
      if (
        !saved ||
        saved.version !== 1 ||
        !saved.model ||
        !formats[saved.model.format] ||
        !templateNames[saved.model.template] ||
        !Array.isArray(saved.model.elements) ||
        saved.model.elements.length > 500
      )
        return;
      if (history.length !== 1 || historyIndex !== 0) return;
      model = saved.model;
      assets =
        saved.assets && typeof saved.assets === 'object' ? saved.assets : {};
      imageCache = {};
      selectedId =
        model.elements.find(e => e.name === 'Назва товару')?.id || null;
      selectedIds = new Set(selectedId ? [selectedId] : []);
      cropMode = false;
      history = [];
      historyIndex = -1;
      snapshot();
      refresh();
      $('save-status').textContent = 'Автоматично відновлено';
    })
    .catch(() => {})
    .finally(queueAutosave);
  renderCustomPresets();
  presetsLoaded = loadCustomPresets();
  if ('ResizeObserver' in window)
    new ResizeObserver(() => fitCanvas()).observe($('canvas-stage'));
  else window.addEventListener('resize', fitCanvas);
})();
