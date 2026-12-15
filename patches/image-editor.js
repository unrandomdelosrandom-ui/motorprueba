/* Layered raster editor with GIMP-compatible PNG import/export. */
(function (global) {
  function install(options = {}) {
    const $ = (id) => document.getElementById(id);
    const canvas = $('image-canvas');
    if (!canvas) return null;

    const ctx = canvas.getContext('2d', { alpha: true });
    const width = canvas.width;
    const height = canvas.height;
    let layers = [];
    let activeIndex = 0;
    let tool = 'pen';
    let drawing = false;
    let startPoint = null;
    let lastPoint = null;

    function createLayer(name) {
      const layerCanvas = document.createElement('canvas');
      layerCanvas.width = width;
      layerCanvas.height = height;
      return { name: name || ('Capa ' + (layers.length + 1)), visible: true, opacity: 1, canvas: layerCanvas };
    }

    function activeLayer() {
      return layers[activeIndex] || layers[0];
    }

    function render() {
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = false;
      for (const layer of layers) {
        if (!layer.visible) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
        ctx.drawImage(layer.canvas, 0, 0);
      }
      ctx.restore();
    }

    function renderLayers() {
      const list = $('image-layer-list');
      list.innerHTML = '';
      layers.forEach((layer, index) => {
        const row = document.createElement('div');
        row.className = 'image-layer-row' + (index === activeIndex ? ' active' : '');
        const select = document.createElement('button');
        select.type = 'button';
        select.className = 'image-layer-select';
        select.textContent = layer.name;
        select.addEventListener('click', () => {
          activeIndex = index;
          $('image-layer-opacity').value = String(Math.round(layer.opacity * 100));
          renderLayers();
        });
        const eye = document.createElement('button');
        eye.type = 'button';
        eye.className = 'image-layer-eye';
        eye.textContent = layer.visible ? '◉' : '○';
        eye.title = layer.visible ? 'Ocultar capa' : 'Mostrar capa';
        eye.addEventListener('click', () => {
          layer.visible = !layer.visible;
          renderLayers();
          render();
        });
        row.append(select, eye);
        list.appendChild(row);
      });
      $('image-layer-count').textContent = layers.length + ' capa' + (layers.length === 1 ? '' : 's');
    }

    function point(event) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(width - 1, Math.floor((event.clientX - rect.left) * width / Math.max(1, rect.width)))),
        y: Math.max(0, Math.min(height - 1, Math.floor((event.clientY - rect.top) * height / Math.max(1, rect.height))))
      };
    }

    function drawSegment(target, from, to, erase) {
      const brush = Math.max(1, Number($('image-brush-size').value) || 1);
      target.save();
      target.lineCap = 'round';
      target.lineJoin = 'round';
      target.lineWidth = brush;
      target.strokeStyle = $('image-color').value;
      target.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
      target.beginPath();
      target.moveTo(from.x + 0.5, from.y + 0.5);
      target.lineTo(to.x + 0.5, to.y + 0.5);
      target.stroke();
      target.restore();
    }

    function drawShape(target, from, to, shape, preview) {
      target.save();
      target.globalAlpha = preview ? 0.65 : 1;
      target.strokeStyle = $('image-color').value;
      target.lineWidth = Math.max(1, Number($('image-brush-size').value) || 1);
      target.beginPath();
      if (shape === 'line') {
        target.moveTo(from.x, from.y);
        target.lineTo(to.x, to.y);
      } else if (shape === 'rect') {
        target.rect(from.x, from.y, to.x - from.x, to.y - from.y);
      } else {
        const rx = Math.abs(to.x - from.x) / 2;
        const ry = Math.abs(to.y - from.y) / 2;
        target.ellipse((from.x + to.x) / 2, (from.y + to.y) / 2, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
      }
      target.stroke();
      target.restore();
    }

    function parseColor(value) {
      const match = /^#?([0-9a-f]{6})$/i.exec(value || '');
      if (!match) return [102, 199, 255, 255];
      return [
        parseInt(match[1].slice(0, 2), 16),
        parseInt(match[1].slice(2, 4), 16),
        parseInt(match[1].slice(4, 6), 16),
        255
      ];
    }

    function floodFill(x, y) {
      const targetCtx = activeLayer().canvas.getContext('2d');
      const image = targetCtx.getImageData(0, 0, width, height);
      const data = image.data;
      const start = (y * width + x) * 4;
      const original = [data[start], data[start + 1], data[start + 2], data[start + 3]];
      const fill = parseColor($('image-color').value);
      if (original.every((value, i) => value === fill[i])) return;
      const stack = [[x, y]];
      const seen = new Uint8Array(width * height);
      while (stack.length) {
        const item = stack.pop();
        const px = item[0], py = item[1];
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const pos = py * width + px;
        if (seen[pos]) continue;
        seen[pos] = 1;
        const offset = pos * 4;
        if (data[offset] !== original[0] || data[offset + 1] !== original[1] ||
            data[offset + 2] !== original[2] || data[offset + 3] !== original[3]) continue;
        data[offset] = fill[0];
        data[offset + 1] = fill[1];
        data[offset + 2] = fill[2];
        data[offset + 3] = 255;
        stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
      }
      targetCtx.putImageData(image, 0, 0);
    }

    function sampleColor(p) {
      const pixel = ctx.getImageData(p.x, p.y, 1, 1).data;
      if (pixel[3] === 0) return;
      const hex = pixel.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('');
      $('image-color').value = '#' + hex;
    }

    function pointerDown(event) {
      event.preventDefault();
      canvas.setPointerCapture?.(event.pointerId);
      const p = point(event);
      if (tool === 'eyedropper') {
        render();
        sampleColor(p);
        return;
      }
      if (tool === 'fill') {
        floodFill(p.x, p.y);
        render();
        return;
      }
      drawing = true;
      startPoint = p;
      lastPoint = p;
      if (tool === 'pen' || tool === 'eraser') {
        drawSegment(activeLayer().canvas.getContext('2d'), p, p, tool === 'eraser');
        render();
      }
    }

    function pointerMove(event) {
      if (!drawing) return;
      const p = point(event);
      if (tool === 'pen' || tool === 'eraser') {
        drawSegment(activeLayer().canvas.getContext('2d'), lastPoint || p, p, tool === 'eraser');
        lastPoint = p;
        render();
      } else {
        render();
        drawShape(ctx, startPoint, p, tool, true);
      }
    }

    function pointerUp(event) {
      if (!drawing) return;
      const p = point(event);
      if (tool === 'line' || tool === 'rect' || tool === 'ellipse') {
        drawShape(activeLayer().canvas.getContext('2d'), startPoint, p, tool, false);
      }
      drawing = false;
      startPoint = null;
      lastPoint = null;
      render();
    }

    function exportData() {
      render();
      const data = canvas.toDataURL('image/png');
      const rawName = $('image-name').value.trim() || 'ilustracion';
      const name = rawName.replace(/[^\w.-]+/g, '_').replace(/\.png$/i, '') + '.png';
      return { name, type: 'image', mime: 'image/png', data, size: Math.round(data.length * 0.75) };
    }

    function importFile(file) {
      if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) {
        if (file) options.onMessage?.('Formato no compatible. Usa PNG, JPG o WebP.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const image = new Image();
        image.onload = () => {
          const target = activeLayer().canvas.getContext('2d');
          target.clearRect(0, 0, width, height);
          target.drawImage(image, 0, 0, width, height);
          render();
          options.onMessage?.('Imagen importada en la capa activa.');
        };
        image.onerror = () => options.onMessage?.('No se pudo abrir la imagen.');
        image.src = reader.result;
      };
      reader.onerror = () => options.onMessage?.('No se pudo leer el archivo.');
      reader.readAsDataURL(file);
    }

    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerUp);
    document.querySelectorAll('[data-image-tool]').forEach((button) => {
      button.addEventListener('click', () => {
        tool = button.dataset.imageTool;
        document.querySelectorAll('[data-image-tool]').forEach((candidate) => candidate.classList.toggle('active', candidate === button));
      });
    });

    $('image-layer-add').addEventListener('click', () => {
      layers.push(createLayer('Capa ' + (layers.length + 1)));
      activeIndex = layers.length - 1;
      $('image-layer-opacity').value = '100';
      renderLayers();
      render();
    });
    $('image-layer-delete').addEventListener('click', () => {
      if (layers.length <= 1) {
        const target = activeLayer().canvas.getContext('2d');
        target.clearRect(0, 0, width, height);
      } else {
        layers.splice(activeIndex, 1);
        activeIndex = Math.max(0, activeIndex - 1);
      }
      renderLayers();
      render();
    });
    $('image-layer-opacity').addEventListener('input', () => {
      activeLayer().opacity = Math.max(0, Math.min(1, Number($('image-layer-opacity').value) / 100));
      render();
    });
    $('image-import-btn').addEventListener('click', () => $('image-import-input').click());
    $('image-import-input').addEventListener('change', (event) => {
      importFile(event.target.files && event.target.files[0]);
      event.target.value = '';
    });
    $('image-export-btn').addEventListener('click', () => options.onExport?.(exportData()));
    $('image-gimp-btn').addEventListener('click', () => options.onOpenGimp?.(exportData().data));
    $('image-clear-btn').addEventListener('click', () => {
      activeLayer().canvas.getContext('2d').clearRect(0, 0, width, height);
      render();
    });

    layers = [createLayer('Fondo')];
    renderLayers();
    render();

    return {
      open() { renderLayers(); render(); },
      exportPNG: exportData,
      importFile,
      getLayerCount() { return layers.length; }
    };
  }

  global.GFGimpEditor = { install };
})(window);
