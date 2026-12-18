(function (global) {
  const BIM = (global.BIM = global.BIM || {});

  const Canvas2D = {
    canvas: null,
    ctx: null,
    scale: 65, // pixels per meter
    offsetX: 0,
    offsetY: 0,
    dpr: window.devicePixelRatio || 1,
    width: 800,
    height: 600,

    // Interaction state
    mouseWorld: { x: 0, y: 0 },
    isPanning: false,
    panStart: { x: 0, y: 0 },
    wallChainStart: null,
    measureStart: null,
    measureEnd: null,
    dragMode: null, // 'furniture' | 'wall_p1' | 'wall_p2' | 'opening' | 'rotate_furniture' | 'resize_furniture'
    dragTarget: null,
    dragOffset: { x: 0, y: 0 },
    resizeState: null,
    hoverOpeningPreview: null,
    snapEndpoint: null,

    init(canvasEl) {
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext('2d');
      this.bindEvents();
      this.resize();
      this.fitToView();

      if (window.ResizeObserver) {
        new ResizeObserver(() => this.resize()).observe(this.canvas.parentElement);
      }
    },

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.dpr = window.devicePixelRatio || 1;
      this.width = rect.width;
      this.height = rect.height;
      this.canvas.width = Math.round(rect.width * this.dpr);
      this.canvas.height = Math.round(rect.height * this.dpr);
      this.render();
    },

    fitToView() {
      const bounds = BIM.State.computeFloorBoundsAndArea();
      const bw = Math.max(4, bounds.maxX - bounds.minX + 2.4);
      const bh = Math.max(4, bounds.maxY - bounds.minY + 2.4);
      const sx = (this.width * 0.84) / bw;
      const sy = (this.height * 0.84) / bh;
      this.scale = Math.min(140, Math.max(24, Math.min(sx, sy)));
      const cx = (bounds.minX + bounds.maxX) / 2;
      const cy = (bounds.minY + bounds.maxY) / 2;
      this.offsetX = this.width / 2 - cx * this.scale;
      this.offsetY = this.height / 2 - cy * this.scale;
      this.updateZoomLabel();
      this.render();
    },

    setZoom(factor) {
      const cx = this.width / 2;
      const cy = this.height / 2;
      const wx = (cx - this.offsetX) / this.scale;
      const wy = (cy - this.offsetY) / this.scale;
      this.scale = Math.min(260, Math.max(18, this.scale * factor));
      this.offsetX = cx - wx * this.scale;
      this.offsetY = cy - wy * this.scale;
      this.updateZoomLabel();
      this.render();
    },

    updateZoomLabel() {
      const el = document.getElementById('status-zoom');
      if (el) el.textContent = Math.round((this.scale / 65) * 100) + '%';
    },

    worldToScreen(wx, wy) {
      return {
        x: wx * this.scale + this.offsetX,
        y: wy * this.scale + this.offsetY
      };
    },

    screenToWorld(sx, sy) {
      return {
        x: (sx - this.offsetX) / this.scale,
        y: (sy - this.offsetY) / this.scale
      };
    },

    snapPoint(wx, wy, referenceStart) {
      const floor = BIM.State.getFloor();
      this.snapEndpoint = null;

      // 1. Snap to existing wall endpoints within 14px
      const thresh = 14 / this.scale;
      let bestDist = thresh;
      let snapped = { x: wx, y: wy };
      floor.walls.forEach(w => {
        [[w.x1, w.y1], [w.x2, w.y2]].forEach(([px, py]) => {
          const d = Math.hypot(wx - px, wy - py);
          if (d < bestDist) {
            bestDist = d;
            snapped = { x: px, y: py };
            this.snapEndpoint = { x: px, y: py };
          }
        });
      });

      if (this.snapEndpoint) return snapped;

      // 2. Ortho snap (horizontal/vertical) when drawing wall
      if (referenceStart) {
        if (Math.abs(wx - referenceStart.x) < 10 / this.scale) wx = referenceStart.x;
        if (Math.abs(wy - referenceStart.y) < 10 / this.scale) wy = referenceStart.y;
      }

      // 3. Grid snap (0.1m)
      if (BIM.State.snapEnabled) {
        wx = Math.round(wx * 10) / 10;
        wy = Math.round(wy * 10) / 10;
      }
      return { x: wx, y: wy };
    },

    findNearestWall(wx, wy, maxDistMeters) {
      const floor = BIM.State.getFloor();
      let best = null;
      let minDist = maxDistMeters || 0.35;
      floor.walls.forEach(w => {
        const res = projectPointOnSegment(wx, wy, w.x1, w.y1, w.x2, w.y2);
        if (res.dist < minDist) {
          minDist = res.dist;
          best = { wall: w, t: res.t, dist: res.dist, x: res.x, y: res.y };
        }
      });
      return best;
    },

    hitTest(wx, wy) {
      const floor = BIM.State.getFloor();

      // 0. Check selected furniture rotation & resize handles
      if (BIM.State.selected && BIM.State.selected.type === 'furniture') {
        const fu = floor.furniture.find(f => f.id === BIM.State.selected.id);
        if (fu) {
          const rad = (fu.rot || 0) * Math.PI / 180;
          const handleDist = fu.d / 2 + 0.38;
          const hx = fu.x + Math.sin(rad) * handleDist;
          const hy = fu.z - Math.cos(rad) * handleDist;
          if (Math.hypot(wx - hx, wy - hy) < 14 / this.scale) {
            return { type: 'rotate_furniture', id: fu.id, item: fu };
          }

          const invRad = -rad;
          const dx = wx - fu.x;
          const dy = wy - fu.z;
          const lx = dx * Math.cos(invRad) - dy * Math.sin(invRad);
          const ly = dx * Math.sin(invRad) + dy * Math.cos(invRad);
          const pad = 4 / this.scale;
          const hitR = 10 / this.scale;
          for (const h of FURNITURE_HANDLES) {
            const hlx = h.sx * (fu.w / 2 + pad);
            const hly = h.sy * (fu.d / 2 + pad);
            if (Math.hypot(lx - hlx, ly - hly) < hitR) {
              return { type: 'resize_furniture', id: fu.id, item: fu, handle: h };
            }
          }
        }
      }

      // 1. Check selected wall endpoints
      if (BIM.State.selected && BIM.State.selected.type === 'wall') {
        const w = floor.walls.find(x => x.id === BIM.State.selected.id);
        if (w) {
          if (Math.hypot(wx - w.x1, wy - w.y1) < 12 / this.scale) return { type: 'wall_p1', id: w.id, item: w };
          if (Math.hypot(wx - w.x2, wy - w.y2) < 12 / this.scale) return { type: 'wall_p2', id: w.id, item: w };
        }
      }

      // 2. Furniture
      for (let i = floor.furniture.length - 1; i >= 0; i--) {
        const fu = floor.furniture[i];
        const rad = -(fu.rot || 0) * Math.PI / 180;
        const dx = wx - fu.x;
        const dy = wy - fu.z;
        const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
        if (Math.abs(lx) <= fu.w / 2 + 0.05 && Math.abs(ly) <= fu.d / 2 + 0.05) {
          return { type: 'furniture', id: fu.id, item: fu };
        }
      }

      // 3. Openings
      for (const o of floor.openings) {
        const w = floor.walls.find(x => x.id === o.wallId);
        if (!w) continue;
        const ox = w.x1 + (w.x2 - w.x1) * o.t;
        const oy = w.y1 + (w.y2 - w.y1) * o.t;
        if (Math.hypot(wx - ox, wy - oy) < Math.max(0.3, o.width / 2)) {
          return { type: 'opening', id: o.id, item: o };
        }
      }

      // 4. Walls
      const nearWall = this.findNearestWall(wx, wy, 0.22);
      if (nearWall) return { type: 'wall', id: nearWall.wall.id, item: nearWall.wall };

      return null;
    },

    bindEvents() {
      const c = this.canvas;

      c.addEventListener('contextmenu', e => e.preventDefault());

      c.addEventListener('wheel', e => {
        e.preventDefault();
        const rect = c.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const before = this.screenToWorld(sx, sy);
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        this.scale = Math.min(260, Math.max(18, this.scale * factor));
        this.offsetX = sx - before.x * this.scale;
        this.offsetY = sy - before.y * this.scale;
        this.updateZoomLabel();
        this.render();
      }, { passive: false });

      c.addEventListener('mousedown', e => {
        const rect = c.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const rawWorld = this.screenToWorld(sx, sy);
        this.mouseWorld = rawWorld;

        // Right or Middle click -> Pan (or cancel wall chain if right click while drawing)
        if (e.button === 1 || e.button === 2) {
          if (e.button === 2 && BIM.State.tool === 'wall' && this.wallChainStart) {
            this.wallChainStart = null;
            this.render();
            return;
          }
          this.isPanning = true;
          this.panStart = { x: sx - this.offsetX, y: sy - this.offsetY };
          c.style.cursor = 'grabbing';
          return;
        }

        const tool = BIM.State.tool;

        if (tool === 'wall') {
          const pt = this.snapPoint(rawWorld.x, rawWorld.y, this.wallChainStart);
          if (!this.wallChainStart) {
            this.wallChainStart = pt;
          } else {
            const added = BIM.State.addWall(this.wallChainStart.x, this.wallChainStart.y, pt.x, pt.y);
            if (added) {
              this.wallChainStart = pt;
            }
          }
          this.render();
          return;
        }

        if (tool === 'measure') {
          const pt = this.snapPoint(rawWorld.x, rawWorld.y, this.measureStart);
          if (!this.measureStart || this.measureEnd) {
            this.measureStart = pt;
            this.measureEnd = null;
          } else {
            this.measureEnd = pt;
          }
          this.render();
          return;
        }

        if (tool === 'place_opening' && BIM.State.pendingCatalogItem) {
          const hit = this.findNearestWall(rawWorld.x, rawWorld.y, 0.55);
          if (hit) {
            BIM.State.addOpening(hit.wall.id, BIM.State.pendingCatalogItem.id, hit.t);
            BIM.UI.toast(`วาง${BIM.State.pendingCatalogItem.name}เรียบร้อย`);
          } else {
            BIM.UI.toast('กรุณาคลิกบนแนวผนังเพื่อวางประตูหรือหน้าต่าง');
          }
          this.render();
          return;
        }

        if (tool === 'place_furniture' && BIM.State.pendingCatalogItem) {
          const pt = this.snapPoint(rawWorld.x, rawWorld.y);
          BIM.State.addFurniture(BIM.State.pendingCatalogItem, pt.x, pt.y);
          BIM.State.tool = 'select';
          BIM.State.pendingCatalogItem = null;
          BIM.UI.syncToolButtons();
          this.render();
          return;
        }

        // Select / Drag mode
        const hit = this.hitTest(rawWorld.x, rawWorld.y);
        if (hit) {
          if (hit.type === 'rotate_furniture') {
            this.dragMode = 'rotate_furniture';
            this.dragTarget = hit.item;
          } else if (hit.type === 'resize_furniture') {
            const fu = hit.item;
            this.dragMode = 'resize_furniture';
            this.dragTarget = fu;
            this.resizeState = {
              handle: hit.handle,
              x0: fu.x,
              z0: fu.z,
              w0: fu.w,
              d0: fu.d,
              h0: fu.h,
              rot: fu.rot || 0
            };
          } else if (hit.type === 'wall_p1' || hit.type === 'wall_p2') {
            this.dragMode = hit.type;
            this.dragTarget = hit.item;
          } else {
            BIM.State.selected = { type: hit.type, id: hit.id };
            BIM.State.emit('select');
            if (hit.type === 'furniture') {
              this.dragMode = 'furniture';
              this.dragTarget = hit.item;
              this.dragOffset = { x: rawWorld.x - hit.item.x, y: rawWorld.y - hit.item.z };
            } else if (hit.type === 'opening') {
              this.dragMode = 'opening';
              this.dragTarget = hit.item;
            }
          }
        } else {
          BIM.State.selected = null;
          BIM.State.emit('select');
          this.isPanning = true;
          this.panStart = { x: sx - this.offsetX, y: sy - this.offsetY };
          c.style.cursor = 'grabbing';
        }
        this.render();
      });

      window.addEventListener('mousemove', e => {
        const rect = c.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const rawWorld = this.screenToWorld(sx, sy);
        this.mouseWorld = rawWorld;

        const coordEl = document.getElementById('status-coords');
        if (coordEl && sx >= 0 && sx <= rect.width && sy >= 0 && sy <= rect.height) {
          coordEl.textContent = `X: ${rawWorld.x.toFixed(2)} ม. | Y: ${rawWorld.y.toFixed(2)} ม.`;
        }

        if (this.isPanning) {
          this.offsetX = sx - this.panStart.x;
          this.offsetY = sy - this.panStart.y;
          this.render();
          return;
        }

        if (this.dragMode === 'furniture' && this.dragTarget) {
          const pt = this.snapPoint(rawWorld.x - this.dragOffset.x, rawWorld.y - this.dragOffset.y);
          this.dragTarget.x = pt.x;
          this.dragTarget.z = pt.y;
          BIM.State.emit('live_transform');
          this.render();
          return;
        }

        if (this.dragMode === 'rotate_furniture' && this.dragTarget) {
          const ang = Math.atan2(rawWorld.x - this.dragTarget.x, -(rawWorld.y - this.dragTarget.z)) * 180 / Math.PI;
          let deg = Math.round(ang / 5) * 5;
          if (deg > 180) deg -= 360;
          this.dragTarget.rot = deg;
          BIM.State.emit('live_transform');
          this.render();
          return;
        }

        if (this.dragMode === 'resize_furniture' && this.dragTarget && this.resizeState) {
          const fu = this.dragTarget;
          const rs = this.resizeState;
          const invRad = -rs.rot * Math.PI / 180;
          const dx = rawWorld.x - rs.x0;
          const dy = rawWorld.y - rs.z0;
          const plx = dx * Math.cos(invRad) - dy * Math.sin(invRad);
          const ply = dx * Math.sin(invRad) + dy * Math.cos(invRad);
          const { sx, sy } = rs.handle;
          const roundDim = v => BIM.State.snapEnabled ? Math.round(v * 20) / 20 : Math.round(v * 100) / 100;

          let nw = rs.w0;
          let nd = rs.d0;
          let nh = rs.h0;
          if (sx !== 0) nw = Math.max(0.15, Math.min(20, sx * plx + rs.w0 / 2));
          if (sy !== 0) nd = Math.max(0.15, Math.min(20, sy * ply + rs.d0 / 2));

          const lockAspect = (fu.lockAspect !== false) || e.shiftKey;
          if (lockAspect) {
            let ratio;
            if (sx !== 0 && sy !== 0) {
              ratio = Math.max(nw / rs.w0, nd / rs.d0);
            } else if (sx !== 0) {
              ratio = nw / rs.w0;
            } else {
              ratio = nd / rs.d0;
            }
            const minRatio = Math.max(0.15 / rs.w0, 0.15 / rs.d0, 0.02 / rs.h0);
            const clampedRatio = Math.max(minRatio, Math.min(10, ratio));
            if (sx !== 0) {
              nw = Math.max(0.15, roundDim(rs.w0 * clampedRatio));
              const s = nw / rs.w0;
              nd = Math.max(0.15, Math.round(rs.d0 * s * 1000) / 1000);
              nh = Math.max(0.02, Math.round(rs.h0 * s * 1000) / 1000);
            } else {
              nd = Math.max(0.15, roundDim(rs.d0 * clampedRatio));
              const s = nd / rs.d0;
              nw = Math.max(0.15, Math.round(rs.w0 * s * 1000) / 1000);
              nh = Math.max(0.02, Math.round(rs.h0 * s * 1000) / 1000);
            }
          } else {
            if (sx !== 0) nw = Math.max(0.15, roundDim(nw));
            if (sy !== 0) nd = Math.max(0.15, roundDim(nd));
          }

          const localShiftX = sx !== 0 ? sx * (nw - rs.w0) / 2 : 0;
          const localShiftY = sy !== 0 ? sy * (nd - rs.d0) / 2 : 0;
          const fwdRad = rs.rot * Math.PI / 180;
          fu.x = Math.round((rs.x0 + localShiftX * Math.cos(fwdRad) - localShiftY * Math.sin(fwdRad)) * 1000) / 1000;
          fu.z = Math.round((rs.z0 + localShiftX * Math.sin(fwdRad) + localShiftY * Math.cos(fwdRad)) * 1000) / 1000;
          fu.w = nw;
          fu.d = nd;
          fu.h = nh;

          BIM.State.emit('live_transform');
          this.render();
          return;
        }

        if ((this.dragMode === 'wall_p1' || this.dragMode === 'wall_p2') && this.dragTarget) {
          const pt = this.snapPoint(rawWorld.x, rawWorld.y);
          if (this.dragMode === 'wall_p1') {
            this.dragTarget.x1 = pt.x; this.dragTarget.y1 = pt.y;
          } else {
            this.dragTarget.x2 = pt.x; this.dragTarget.y2 = pt.y;
          }
          BIM.State.emit('live_transform');
          this.render();
          return;
        }

        if (this.dragMode === 'opening' && this.dragTarget) {
          const wall = BIM.State.getFloor().walls.find(w => w.id === this.dragTarget.wallId);
          if (wall) {
            const res = projectPointOnSegment(rawWorld.x, rawWorld.y, wall.x1, wall.y1, wall.x2, wall.y2);
            this.dragTarget.t = Math.min(0.92, Math.max(0.08, res.t));
            BIM.State.emit('live_transform');
            this.render();
          }
          return;
        }

        if (BIM.State.tool === 'place_opening') {
          this.hoverOpeningPreview = this.findNearestWall(rawWorld.x, rawWorld.y, 0.55);
          this.render();
        } else if (BIM.State.tool === 'wall' || BIM.State.tool === 'place_furniture' || (BIM.State.tool === 'measure' && this.measureStart && !this.measureEnd)) {
          this.render();
        } else if (!this.dragMode && BIM.State.tool === 'select' && sx >= 0 && sx <= rect.width && sy >= 0 && sy <= rect.height) {
          const hover = this.hitTest(rawWorld.x, rawWorld.y);
          if (hover && hover.type === 'resize_furniture') {
            c.style.cursor = getRotatedResizeCursor(hover.handle.angle, hover.item.rot || 0);
          } else if (hover && hover.type === 'rotate_furniture') {
            c.style.cursor = 'grab';
          } else if (hover) {
            c.style.cursor = 'move';
          } else {
            c.style.cursor = 'default';
          }
        }
      });

      window.addEventListener('mouseup', () => {
        if (this.isPanning) {
          this.isPanning = false;
          c.style.cursor = BIM.State.tool === 'select' ? 'default' : 'crosshair';
        }
        if (this.dragMode) {
          const mode = this.dragMode;
          this.dragMode = null;
          this.dragTarget = null;
          this.resizeState = null;
          BIM.State.commit(mode === 'resize_furniture' ? 'fu_resize' : 'drag_end');
        }
      });

      // Drag & Drop from Left Catalog directly onto 2D Canvas
      c.addEventListener('dragover', e => e.preventDefault());
      c.addEventListener('drop', e => {
        e.preventDefault();
        const payload = e.dataTransfer.getData('application/bim-item');
        if (!payload) return;
        const data = JSON.parse(payload);
        const rect = c.getBoundingClientRect();
        const rawWorld = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
        if (data.kind === 'furniture') {
          const pt = this.snapPoint(rawWorld.x, rawWorld.y);
          BIM.State.addFurniture(data.item || data.id, pt.x, pt.y);
        } else if (data.kind === 'opening') {
          const hit = this.findNearestWall(rawWorld.x, rawWorld.y, 0.65);
          if (hit) BIM.State.addOpening(hit.wall.id, data.id, hit.t);
          else BIM.UI.toast('ลากไปวางบนเส้นผนังเพื่อติดตั้งประตู/หน้าต่าง');
        }
        this.render();
      });
    },

    render() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Background
      ctx.fillStyle = '#f4f6f9';
      ctx.fillRect(0, 0, this.width, this.height);

      if (BIM.State.showGrid) this.drawGrid(ctx);

      const floor = BIM.State.getFloor();
      const bounds = BIM.State.computeFloorBoundsAndArea(floor);

      // Floor Slab Fill
      this.drawFloorSlab(ctx, floor, bounds);

      // Walls
      floor.walls.forEach(w => this.drawWall(ctx, w));

      // Openings (doors & windows)
      floor.openings.forEach(o => this.drawOpening(ctx, floor, o));

      // Furniture
      floor.furniture.forEach(fu => this.drawFurniture(ctx, fu));

      // Hover preview for placing opening
      if (BIM.State.tool === 'place_opening' && this.hoverOpeningPreview && BIM.State.pendingCatalogItem) {
        const w = this.hoverOpeningPreview.wall;
        const fakeOpening = {
          wallId: w.id,
          typeId: BIM.State.pendingCatalogItem.id,
          t: this.hoverOpeningPreview.t,
          width: BIM.State.pendingCatalogItem.width,
          flip: false
        };
        ctx.save();
        ctx.globalAlpha = 0.65;
        this.drawOpening(ctx, floor, fakeOpening, true);
        ctx.restore();
      }

      // Ghost preview for placing furniture
      if (BIM.State.tool === 'place_furniture' && BIM.State.pendingCatalogItem) {
        const item = BIM.State.pendingCatalogItem;
        const pt = this.snapPoint(this.mouseWorld.x, this.mouseWorld.y);
        ctx.save();
        ctx.globalAlpha = 0.6;
        this.drawFurniture(ctx, {
          id: 'ghost', catalogId: item.id, name: item.name, x: pt.x, z: pt.y, rot: 0, w: item.w, d: item.d, color: item.color
        });
        ctx.restore();
      }

      // Live wall drawing preview
      if (BIM.State.tool === 'wall' && this.wallChainStart) {
        const pt = this.snapPoint(this.mouseWorld.x, this.mouseWorld.y, this.wallChainStart);
        const s1 = this.worldToScreen(this.wallChainStart.x, this.wallChainStart.y);
        const s2 = this.worldToScreen(pt.x, pt.y);
        ctx.save();
        ctx.strokeStyle = '#2d7aff';
        ctx.lineWidth = Math.max(4, (floor.wallThickness || 0.15) * this.scale);
        ctx.lineCap = 'round';
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const len = Math.hypot(pt.x - this.wallChainStart.x, pt.y - this.wallChainStart.y);
        const ang = Math.round(Math.atan2(pt.y - this.wallChainStart.y, pt.x - this.wallChainStart.x) * 180 / Math.PI);
        drawBadge(ctx, (s1.x + s2.x) / 2, (s1.y + s2.y) / 2 - 16, `${len.toFixed(2)} ม. (${ang}°)`);
        ctx.restore();
      }

      // Snap endpoint indicator
      if (this.snapEndpoint && (BIM.State.tool === 'wall' || this.dragMode === 'wall_p1' || this.dragMode === 'wall_p2')) {
        const sp = this.worldToScreen(this.snapEndpoint.x, this.snapEndpoint.y);
        ctx.save();
        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Measure tool
      if (this.measureStart) {
        const end = this.measureEnd || this.snapPoint(this.mouseWorld.x, this.mouseWorld.y, this.measureStart);
        const p1 = this.worldToScreen(this.measureStart.x, this.measureStart.y);
        const p2 = this.worldToScreen(end.x, end.y);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.arc(p1.x, p1.y, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(p2.x, p2.y, 4, 0, Math.PI * 2); ctx.fill();
        const dist = Math.hypot(end.x - this.measureStart.x, end.y - this.measureStart.y);
        drawBadge(ctx, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2 - 14, `${dist.toFixed(2)} ม. (${Math.round(dist * 1000)} มม.)`, '#b45309');
        ctx.restore();
      }

      ctx.restore();
    },

    drawGrid(ctx) {
      const startW = this.screenToWorld(0, 0);
      const endW = this.screenToWorld(this.width, this.height);
      const stepMinor = 0.5;
      const startX = Math.floor(startW.x / stepMinor) * stepMinor;
      const startY = Math.floor(startW.y / stepMinor) * stepMinor;

      ctx.lineWidth = 1;
      for (let x = startX; x <= endW.x; x += stepMinor) {
        const sx = x * this.scale + this.offsetX;
        const isMajor = Math.abs(x - Math.round(x)) < 0.01;
        ctx.strokeStyle = isMajor ? '#dde2ea' : '#ebeef3';
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, this.height); ctx.stroke();
      }
      for (let y = startY; y <= endW.y; y += stepMinor) {
        const sy = y * this.scale + this.offsetY;
        const isMajor = Math.abs(y - Math.round(y)) < 0.01;
        ctx.strokeStyle = isMajor ? '#dde2ea' : '#ebeef3';
        ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(this.width, sy); ctx.stroke();
      }

      // Origin crosshair
      const o = this.worldToScreen(0, 0);
      ctx.strokeStyle = 'rgba(45, 122, 255, 0.28)';
      ctx.beginPath(); ctx.moveTo(o.x - 10, o.y); ctx.lineTo(o.x + 10, o.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(o.x, o.y - 10); ctx.lineTo(o.x, o.y + 10); ctx.stroke();
    },

    drawFloorSlab(ctx, floor, bounds) {
      if (!floor.walls.length) return;
      const mat = BIM.FLOOR_MATERIALS.find(m => m.id === floor.floorMaterial) || BIM.FLOOR_MATERIALS[0];
      ctx.save();
      ctx.fillStyle = mat.color + '45'; // subtle tint in 2D
      if (bounds.poly && bounds.poly.length >= 3) {
        ctx.beginPath();
        bounds.poly.forEach((p, idx) => {
          const sp = this.worldToScreen(p.x, p.y);
          if (idx === 0) ctx.moveTo(sp.x, sp.y);
          else ctx.lineTo(sp.x, sp.y);
        });
        ctx.closePath();
        ctx.fill();
      } else {
        const tl = this.worldToScreen(bounds.minX, bounds.minY);
        const br = this.worldToScreen(bounds.maxX, bounds.maxY);
        ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
      }

      // Room label + area
      if (bounds.area > 0.2) {
        const center = this.worldToScreen((bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#334155';
        ctx.font = '600 13px "Noto Sans Thai", Inter, sans-serif';
        ctx.fillText(floor.roomName || 'ห้อง', center.x, center.y - 4);
        ctx.fillStyle = '#64748b';
        ctx.font = '500 12px Inter, sans-serif';
        ctx.fillText(`${bounds.area.toFixed(2)} ตร.ม.`, center.x, center.y + 14);
      }
      ctx.restore();
    },

    drawWall(ctx, w) {
      const p1 = this.worldToScreen(w.x1, w.y1);
      const p2 = this.worldToScreen(w.x2, w.y2);
      const isSelected = BIM.State.selected && BIM.State.selected.type === 'wall' && BIM.State.selected.id === w.id;
      const pxThick = Math.max(5, (w.thickness || 0.15) * this.scale);

      ctx.save();
      ctx.lineCap = 'square';
      ctx.strokeStyle = isSelected ? '#2d7aff' : '#1e293b';
      ctx.lineWidth = pxThick;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Inner core tint
      ctx.strokeStyle = isSelected ? '#93c5fd' : (w.color || '#cbd5e1');
      ctx.lineWidth = Math.max(2, pxThick - 4);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Dimension line
      if (BIM.State.showDims) {
        const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        const nx = -Math.sin(angle);
        const ny = Math.cos(angle);
        const off = pxThick / 2 + 16;
        const mx = (p1.x + p2.x) / 2 + nx * off;
        const my = (p1.y + p2.y) / 2 + ny * off;

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p1.x + nx * off, p1.y + ny * off);
        ctx.lineTo(p2.x + nx * off, p2.y + ny * off);
        ctx.stroke();

        ctx.fillStyle = isSelected ? '#1d4ed8' : '#475569';
        ctx.font = '600 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${len.toFixed(2)} ม.`, mx, my);
      }

      // Endpoint drag handles when selected
      if (isSelected) {
        [p1, p2].forEach(pt => {
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = '#2d7aff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      }
      ctx.restore();
    },

    drawOpening(ctx, floor, o, isPreview) {
      const w = floor.walls.find(x => x.id === o.wallId);
      if (!w) return;
      const def = BIM.OPENING_TYPES.find(d => d.id === o.typeId) || BIM.OPENING_TYPES[0];
      const cx = w.x1 + (w.x2 - w.x1) * o.t;
      const cy = w.y1 + (w.y2 - w.y1) * o.t;
      const sp = this.worldToScreen(cx, cy);
      const angle = Math.atan2(w.y2 - w.y1, w.x2 - w.x1);
      const pw = o.width * this.scale;
      const pt = Math.max(6, (w.thickness || 0.15) * this.scale + 2);
      const isSelected = !isPreview && BIM.State.selected && BIM.State.selected.type === 'opening' && BIM.State.selected.id === o.id;

      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(angle);

      // Cutout gap in wall
      ctx.fillStyle = '#f4f6f9';
      ctx.fillRect(-pw / 2, -pt / 2, pw, pt);

      const swingDir = o.flip ? -1 : 1;

      if (def.kind === 'door') {
        if (def.id === 'door_sliding') {
          ctx.strokeStyle = isSelected ? '#2d7aff' : '#0284c7';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-pw / 2, -2); ctx.lineTo(pw * 0.05, -2);
          ctx.moveTo(-pw * 0.05, 2); ctx.lineTo(pw / 2, 2);
          ctx.stroke();
        } else if (def.id === 'door_double') {
          const half = pw / 2;
          ctx.strokeStyle = isSelected ? '#2d7aff' : '#92400e';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-half, 0); ctx.lineTo(-half, swingDir * half);
          ctx.moveTo(half, 0); ctx.lineTo(half, swingDir * half);
          ctx.stroke();

          ctx.strokeStyle = isSelected ? '#60a5fa' : '#cbd5e1';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(-half, 0, half, swingDir > 0 ? 0 : -Math.PI / 2, swingDir > 0 ? Math.PI / 2 : 0);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(half, 0, half, swingDir > 0 ? Math.PI / 2 : Math.PI, swingDir > 0 ? Math.PI : 1.5 * Math.PI);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          // Single door leaf + swing arc
          ctx.strokeStyle = isSelected ? '#2d7aff' : '#92400e';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-pw / 2, 0);
          ctx.lineTo(-pw / 2, swingDir * pw);
          ctx.stroke();

          ctx.strokeStyle = isSelected ? '#60a5fa' : '#94a3b8';
          ctx.lineWidth = 1.3;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          if (swingDir > 0) {
            ctx.arc(-pw / 2, 0, pw, 0, Math.PI / 2);
          } else {
            ctx.arc(-pw / 2, 0, pw, -Math.PI / 2, 0);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else {
        // Window double glass lines
        ctx.strokeStyle = isSelected ? '#2d7aff' : '#0284c7';
        ctx.lineWidth = 2;
        ctx.strokeRect(-pw / 2, -pt / 2 + 1, pw, pt - 2);
        ctx.beginPath();
        ctx.moveTo(-pw / 2, 0);
        ctx.lineTo(pw / 2, 0);
        ctx.stroke();
      }

      if (isSelected) {
        ctx.strokeStyle = '#2d7aff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-pw / 2 - 3, -pt / 2 - 3, pw + 6, pt + 6);
      }

      ctx.restore();
    },

    drawFurniture(ctx, fu) {
      const sp = this.worldToScreen(fu.x, fu.z);
      const pw = fu.w * this.scale;
      const pd = fu.d * this.scale;
      const isSelected = BIM.State.selected && BIM.State.selected.type === 'furniture' && BIM.State.selected.id === fu.id;

      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate((fu.rot || 0) * Math.PI / 180);

      // Subtle CAD drop shadow for elevated furniture
      const isFlat = fu.catalogId === 'rug_rect' || fu.catalogId === 'rug_round';
      if (!isFlat) {
        ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;
      }

      // Base body
      ctx.fillStyle = (fu.color || '#94a3b8') + 'd4';
      ctx.strokeStyle = isSelected ? '#2563eb' : '#334155';
      ctx.lineWidth = isSelected ? 2 : 1.2;

      const isRound = ['plant_pot', 'plant_tall', 'floor_lamp', 'rug_round', 'side_table', 'coffee_glass', 'dining_round'].includes(fu.catalogId);
      if (isRound) {
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(pw, pd) / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.rect(-pw / 2, -pd / 2, pw, pd);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.stroke();

        // Architectural detail lines by item type
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 1;
        if (fu.catalogId.startsWith('sofa')) {
          ctx.strokeRect(-pw / 2 + 3, -pd / 2 + 3, pw - 6, pd * 0.25);
        } else if (fu.catalogId.startsWith('bed')) {
          // Two pillows at top
          ctx.fillStyle = '#ffffffcc';
          ctx.fillRect(-pw * 0.4, -pd / 2 + 5, pw * 0.35, pd * 0.18);
          ctx.fillRect(pw * 0.05, -pd / 2 + 5, pw * 0.35, pd * 0.18);
        } else if (fu.catalogId === 'tv_console') {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(-pw * 0.4, -2, pw * 0.8, 4);
        }
      }

      // Label when zoomed enough
      if (pw > 38 && fu.catalogId !== 'rug_rect') {
        ctx.fillStyle = '#0f172a';
        ctx.font = '500 10px "Noto Sans Thai", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const shortName = fu.name.split(' ')[0];
        ctx.fillText(shortName, 0, 0);
      }

      // Selection bounding box, resize handles & rotation handle
      if (isSelected) {
        const hw = pw / 2 + 4;
        const hd = pd / 2 + 4;
        ctx.strokeStyle = '#2d7aff';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(-hw, -hd, pw + 8, pd + 8);
        ctx.setLineDash([]);

        const handleY = -pd / 2 - 0.38 * this.scale;
        ctx.beginPath();
        ctx.moveTo(0, -hd);
        ctx.lineTo(0, handleY);
        ctx.stroke();

        ctx.fillStyle = '#2d7aff';
        ctx.beginPath();
        ctx.arc(0, handleY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, handleY, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // 8 resize handles (corners & edge midpoints)
        FURNITURE_HANDLES.forEach(h => {
          const hx = h.sx * hw;
          const hy = h.sy * hd;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#2d7aff';
          ctx.lineWidth = 1.6;
          ctx.fillRect(hx - 4, hy - 4, 8, 8);
          ctx.strokeRect(hx - 4, hy - 4, 8, 8);
        });
      }

      ctx.restore();

      if (isSelected && this.dragMode === 'resize_furniture' && this.dragTarget === fu) {
        drawBadge(ctx, sp.x, sp.y + pd / 2 + 24, `${fu.w.toFixed(2)} × ${fu.d.toFixed(2)} × ${fu.h.toFixed(2)} ม.`, '#1e40af');
      } else if (isSelected && Math.abs(fu.y || 0) > 0.005) {
        drawBadge(ctx, sp.x, sp.y + pd / 2 + 24, `ระดับ Y: ${fu.y > 0 ? '+' : ''}${fu.y.toFixed(2)} ม.`, '#0369a1');
      }
    }
  };

  const FURNITURE_HANDLES = [
    { id: 'nw', sx: -1, sy: -1, angle: 135 },
    { id: 'n',  sx:  0, sy: -1, angle: 90  },
    { id: 'ne', sx:  1, sy: -1, angle: 45  },
    { id: 'e',  sx:  1, sy:  0, angle: 0   },
    { id: 'se', sx:  1, sy:  1, angle: 135 },
    { id: 's',  sx:  0, sy:  1, angle: 90  },
    { id: 'sw', sx: -1, sy:  1, angle: 45  },
    { id: 'w',  sx: -1, sy:  0, angle: 0   }
  ];

  function getRotatedResizeCursor(baseAngle, rotDeg) {
    const a = (((baseAngle - rotDeg) % 180) + 180) % 180;
    if (a < 22.5 || a >= 157.5) return 'ew-resize';
    if (a < 67.5) return 'nesw-resize';
    if (a < 112.5) return 'ns-resize';
    return 'nwse-resize';
  }

  function drawBadge(ctx, x, y, text, bg) {
    ctx.save();
    ctx.font = '600 11px "Noto Sans Thai", Inter, sans-serif';
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = bg || '#1d4ed8';
    roundRect(ctx, x - w / 2, y - 10, w, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function projectPointOnSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return { t: 0, x: x1, y: y1, dist: Math.hypot(px - x1, py - y1) };
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const x = x1 + t * dx;
    const y = y1 + t * dy;
    return { t, x, y, dist: Math.hypot(px - x, py - y) };
  }

  BIM.Canvas2D = Canvas2D;
})(window);
