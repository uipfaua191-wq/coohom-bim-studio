(function (global) {
  const BIM = (global.BIM = global.BIM || {});

  const STORAGE_KEY = 'coohom_bim_studio_project_v1';

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function uid(prefix) {
    return prefix + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  }

  const State = {
    project: null,
    activeFloorId: 'f1',
    viewMode: 'split', // '2d' | 'split' | '3d' | 'walk'
    tool: 'select', // 'select' | 'wall' | 'measure' | 'place_opening' | 'place_furniture'
    pendingCatalogItem: null,
    selected: null, // { type: 'wall'|'opening'|'furniture'|'room', id: string }
    lightingId: 'daylight',
    showCeiling: false,
    snapEnabled: true,
    showGrid: true,
    showDims: true,
    history: [],
    future: [],
    listeners: [],

    init() {
      const saved = this.loadFromStorage();
      if (saved) {
        this.project = saved;
      } else {
        this.project = clone(BIM.TEMPLATES[0].data);
      }
      this.activeFloorId = this.project.floors[0].id;
      this.history = [clone(this.project)];
      this.future = [];
    },

    subscribe(fn) {
      this.listeners.push(fn);
    },

    emit(reason) {
      this.listeners.forEach(fn => fn(reason || 'update'));
    },

    getFloor() {
      return this.project.floors.find(f => f.id === this.activeFloorId) || this.project.floors[0];
    },

    commit(reason) {
      this.history.push(clone(this.project));
      if (this.history.length > 60) this.history.shift();
      this.future = [];
      this.saveToStorage(true);
      this.emit(reason || 'commit');
    },

    undo() {
      if (this.history.length <= 1) return false;
      const current = this.history.pop();
      this.future.push(current);
      this.project = clone(this.history[this.history.length - 1]);
      if (!this.project.floors.find(f => f.id === this.activeFloorId)) {
        this.activeFloorId = this.project.floors[0].id;
      }
      this.selected = null;
      this.saveToStorage(true);
      this.emit('undo');
      return true;
    },

    redo() {
      if (this.future.length === 0) return false;
      const next = this.future.pop();
      this.history.push(next);
      this.project = clone(next);
      this.selected = null;
      this.saveToStorage(true);
      this.emit('redo');
      return true;
    },

    loadTemplate(templateId) {
      const tpl = BIM.TEMPLATES.find(t => t.id === templateId);
      if (!tpl) return;
      this.project = clone(tpl.data);
      this.activeFloorId = this.project.floors[0].id;
      this.selected = null;
      this.commit('template');
    },

    addFloor() {
      const floor = this.getFloor();
      const idx = this.project.floors.length + 1;
      const newFloor = {
        id: uid('f'),
        name: `ชั้น ${idx}`,
        height: floor.height || 2.8,
        wallThickness: floor.wallThickness || 0.15,
        floorMaterial: floor.floorMaterial || 'oak_wood',
        roomName: `พื้นที่ชั้น ${idx}`,
        walls: clone(floor.walls).map(w => ({ ...w, id: uid('w') })),
        openings: [],
        furniture: []
      };
      this.project.floors.push(newFloor);
      this.activeFloorId = newFloor.id;
      this.selected = null;
      this.commit('addFloor');
    },

    addWall(x1, y1, x2, y2) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 0.15) return null;
      const floor = this.getFloor();
      const wall = {
        id: uid('w'),
        x1: round3(x1),
        y1: round3(y1),
        x2: round3(x2),
        y2: round3(y2),
        thickness: floor.wallThickness || 0.15,
        height: floor.height || 2.8,
        color: '#f3f2ee'
      };
      floor.walls.push(wall);
      this.selected = { type: 'wall', id: wall.id };
      this.commit('addWall');
      return wall;
    },

    addRectRoom(cx, cy, w, d) {
      const floor = this.getFloor();
      const hw = w / 2;
      const hd = d / 2;
      const t = floor.wallThickness || 0.15;
      const h = floor.height || 2.8;
      const pts = [
        [cx - hw, cy - hd],
        [cx + hw, cy - hd],
        [cx + hw, cy + hd],
        [cx - hw, cy + hd]
      ];
      for (let i = 0; i < 4; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % 4];
        floor.walls.push({
          id: uid('w'),
          x1: round3(a[0]),
          y1: round3(a[1]),
          x2: round3(b[0]),
          y2: round3(b[1]),
          thickness: t,
          height: h,
          color: '#f3f2ee'
        });
      }
      this.commit('addRectRoom');
    },

    addOpening(wallId, typeId, t) {
      const def = BIM.OPENING_TYPES.find(o => o.id === typeId);
      if (!def) return null;
      const floor = this.getFloor();
      const wall = floor.walls.find(w => w.id === wallId);
      if (!wall) return null;
      const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
      const width = Math.min(def.width, Math.max(0.4, len - 0.15));
      const opening = {
        id: uid('o'),
        wallId,
        typeId: def.id,
        t: Math.min(0.9, Math.max(0.1, t)),
        width,
        height: Math.min(def.height, wall.height - 0.05),
        sill: def.sill,
        flip: false
      };
      floor.openings.push(opening);
      this.selected = { type: 'opening', id: opening.id };
      this.commit('addOpening');
      return opening;
    },

    addFurniture(catalogIdOrDef, x, z) {
      const def = typeof catalogIdOrDef === 'object'
        ? catalogIdOrDef
        : BIM.FURNITURE_CATALOG.find(f => f.id === catalogIdOrDef);
      if (!def) return null;
      const floor = this.getFloor();
      const w = def.w || 1.0;
      const d = def.d || 1.0;
      const h = def.h || 1.0;
      const item = {
        id: uid('fu'),
        catalogId: def.id,
        phId: def.phId || null,
        modelUrl: def.modelUrl || null,
        name: def.name,
        x: round3(x),
        z: round3(z),
        y: 0,
        rot: 0,
        w,
        d,
        h,
        baseW: w,
        baseD: d,
        baseH: h,
        lockAspect: true,
        color: def.color || '#94a3b8'
      };
      floor.furniture.push(item);
      this.selected = { type: 'furniture', id: item.id };
      this.commit('addFurniture');
      return item;
    },

    getFurnitureBaseSize(fu) {
      if (fu.baseW && fu.baseD && fu.baseH) {
        return { w: fu.baseW, d: fu.baseD, h: fu.baseH };
      }
      const def = BIM.FURNITURE_CATALOG.find(f => f.id === fu.catalogId)
        || (BIM.GLB_DIRECT_CATALOG && BIM.GLB_DIRECT_CATALOG.find(f => f.id === fu.catalogId));
      const base = {
        w: (def && def.w) || fu.w || 1.0,
        d: (def && def.d) || fu.d || 1.0,
        h: (def && def.h) || fu.h || 1.0
      };
      fu.baseW = base.w;
      fu.baseD = base.d;
      fu.baseH = base.h;
      return base;
    },

    getFurnitureScalePct(fu) {
      const base = this.getFurnitureBaseSize(fu);
      const avg = ((fu.w / base.w) + (fu.d / base.d) + (fu.h / base.h)) / 3;
      return Math.round(avg * 100);
    },

    scaleFurnitureUniform(fu, pct) {
      const base = this.getFurnitureBaseSize(fu);
      const factor = Math.max(0.1, Math.min(5, (Number(pct) || 100) / 100));
      fu.w = round3(Math.max(0.1, base.w * factor));
      fu.d = round3(Math.max(0.1, base.d * factor));
      fu.h = round3(Math.max(0.02, base.h * factor));
    },

    resizeFurnitureAxis(fu, axis, newVal) {
      const minVal = axis === 'h' ? 0.02 : 0.1;
      const clamped = Math.max(minVal, Math.min(20, Number(newVal) || fu[axis]));
      if (fu.lockAspect !== false) {
        const prev = fu[axis] || 1;
        const ratio = clamped / prev;
        fu.w = round3(Math.max(0.1, fu.w * ratio));
        fu.d = round3(Math.max(0.1, fu.d * ratio));
        fu.h = round3(Math.max(0.02, fu.h * ratio));
      } else {
        fu[axis] = round3(clamped);
      }
    },

    setFurnitureElevation(fu, yVal) {
      const num = Number(yVal);
      const val = Number.isFinite(num) ? num : 0;
      fu.y = round3(Math.max(-1.0, Math.min(6.0, val)));
    },

    duplicateSelected() {
      if (!this.selected || this.selected.type !== 'furniture') return;
      const floor = this.getFloor();
      const orig = floor.furniture.find(f => f.id === this.selected.id);
      if (!orig) return;
      const copy = { ...clone(orig), id: uid('fu'), x: round3(orig.x + 0.4), z: round3(orig.z + 0.4) };
      floor.furniture.push(copy);
      this.selected = { type: 'furniture', id: copy.id };
      this.commit('duplicate');
    },

    deleteSelected() {
      if (!this.selected) return;
      const floor = this.getFloor();
      const { type, id } = this.selected;
      if (type === 'wall') {
        floor.walls = floor.walls.filter(w => w.id !== id);
        floor.openings = floor.openings.filter(o => o.wallId !== id);
      } else if (type === 'opening') {
        floor.openings = floor.openings.filter(o => o.id !== id);
      } else if (type === 'furniture') {
        floor.furniture = floor.furniture.filter(f => f.id !== id);
      }
      this.selected = null;
      this.commit('delete');
    },

    computeFloorBoundsAndArea(floor) {
      floor = floor || this.getFloor();
      if (!floor.walls.length) {
        return { minX: -3, maxX: 3, minY: -2.5, maxY: 2.5, area: 0, perimeter: 0, wallArea: 0 };
      }
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      let perimeter = 0;
      let wallArea = 0;
      floor.walls.forEach(w => {
        minX = Math.min(minX, w.x1, w.x2);
        maxX = Math.max(maxX, w.x1, w.x2);
        minY = Math.min(minY, w.y1, w.y2);
        maxY = Math.max(maxY, w.y1, w.y2);
        const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
        perimeter += len;
        wallArea += len * (w.height || floor.height || 2.8);
      });

      // Compute enclosed polygon area using outer boundary hull / shoelace or bounding box fallback
      const poly = this.extractOuterLoop(floor.walls);
      let area = 0;
      if (poly && poly.length >= 3) {
        for (let i = 0; i < poly.length; i++) {
          const j = (i + 1) % poly.length;
          area += poly[i].x * poly[j].y - poly[j].x * poly[i].y;
        }
        area = Math.abs(area) / 2;
      } else {
        area = Math.max(0, (maxX - minX) * (maxY - minY));
      }
      return { minX, maxX, minY, maxY, area, perimeter, wallArea, poly };
    },

    // Finds a closed loop of walls if available for accurate floor slab & area
    extractOuterLoop(walls) {
      if (!walls.length) return null;
      const snapKey = (x, y) => `${Math.round(x * 20)}_${Math.round(y * 20)}`;
      const adj = new Map();
      walls.forEach(w => {
        const k1 = snapKey(w.x1, w.y1);
        const k2 = snapKey(w.x2, w.y2);
        if (!adj.has(k1)) adj.set(k1, []);
        if (!adj.has(k2)) adj.set(k2, []);
        adj.get(k1).push({ x: w.x2, y: w.y2, key: k2, id: w.id });
        adj.get(k2).push({ x: w.x1, y: w.y1, key: k1, id: w.id });
      });

      // Walk along perimeter from leftmost-top vertex
      let startWall = walls[0];
      let bestScore = Infinity;
      walls.forEach(w => {
        const s1 = w.x1 + w.y1 * 0.01;
        if (s1 < bestScore) { bestScore = s1; startWall = w; }
      });

      const startKey = snapKey(startWall.x1, startWall.y1);
      const pts = [{ x: startWall.x1, y: startWall.y1 }];
      const usedWalls = new Set();
      let currKey = startKey;
      let prevAngle = -Math.PI;

      for (let step = 0; step < walls.length + 2; step++) {
        const edges = (adj.get(currKey) || []).filter(e => !usedWalls.has(e.id));
        if (!edges.length) break;
        // pick edge with smallest clockwise turn
        let chosen = edges[0];
        let minDiff = Infinity;
        const currPt = pts[pts.length - 1];
        edges.forEach(e => {
          const ang = Math.atan2(e.y - currPt.y, e.x - currPt.x);
          let diff = ang - prevAngle;
          while (diff <= -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          if (diff < minDiff) { minDiff = diff; chosen = e; }
        });
        usedWalls.add(chosen.id);
        prevAngle = Math.atan2(chosen.y - currPt.y, chosen.x - currPt.x);
        if (chosen.key === startKey && pts.length >= 3) {
          return pts;
        }
        pts.push({ x: chosen.x, y: chosen.y });
        currKey = chosen.key;
      }
      return null;
    },

    computeBOQ() {
      const floor = this.getFloor();
      const stats = this.computeFloorBoundsAndArea(floor);
      const floorMat = BIM.FLOOR_MATERIALS.find(m => m.id === floor.floorMaterial) || BIM.FLOOR_MATERIALS[0];
      let openingDeduction = 0;
      const items = [];

      const floorCost = Math.round(stats.area * floorMat.pricePerSqm);
      items.push({
        group: 'งานพื้น',
        name: `วัสดุปูพื้น: ${floorMat.name}`,
        qty: `${stats.area.toFixed(2)} ตร.ม.`,
        unitPrice: floorMat.pricePerSqm,
        total: floorCost
      });

      floor.openings.forEach(o => {
        openingDeduction += o.width * o.height;
        const def = BIM.OPENING_TYPES.find(d => d.id === o.typeId);
        const unitPrice = def ? def.price : 4000;
        items.push({
          group: 'ประตู/หน้าต่าง',
          name: def ? def.name : o.typeId,
          qty: `1 ชุด (${o.width.toFixed(2)}×${o.height.toFixed(2)} ม.)`,
          unitPrice,
          total: unitPrice
        });
      });

      const netWallArea = Math.max(0, stats.wallArea - openingDeduction);
      const wallPrice = 420; // ก่ออิฐฉาบปูน + ทาสี 2 ด้านโดยประมาณ
      items.push({
        group: 'งานผนัง',
        name: 'ผนังก่ออิฐฉาบปูน + ทาสี (หักช่องเปิดแล้ว)',
        qty: `${netWallArea.toFixed(2)} ตร.ม.`,
        unitPrice: wallPrice,
        total: Math.round(netWallArea * wallPrice)
      });

      const furnMap = new Map();
      floor.furniture.forEach(fu => {
        const def = BIM.FURNITURE_CATALOG.find(c => c.id === fu.catalogId);
        const key = fu.catalogId;
        if (!furnMap.has(key)) {
          furnMap.set(key, { name: fu.name, count: 0, unitPrice: def ? def.price : 5000 });
        }
        furnMap.get(key).count += 1;
      });
      furnMap.forEach(entry => {
        items.push({
          group: 'เฟอร์นิเจอร์',
          name: entry.name,
          qty: `${entry.count} ชิ้น`,
          unitPrice: entry.unitPrice,
          total: entry.count * entry.unitPrice
        });
      });

      const grandTotal = items.reduce((sum, r) => sum + r.total, 0);
      return {
        area: stats.area,
        perimeter: stats.perimeter,
        netWallArea,
        openingCount: floor.openings.length,
        furnitureCount: floor.furniture.length,
        items,
        grandTotal
      };
    },

    saveToStorage(silent) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.project));
        if (!silent) this.emit('saved');
      } catch (e) { /* ignore quota */ }
    },

    loadFromStorage() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.floors) && parsed.floors.length) return parsed;
      } catch (e) { /* ignore */ }
      return null;
    }
  };

  function round3(n) {
    return Math.round(n * 1000) / 1000;
  }

  BIM.State = State;
  BIM.uid = uid;
})(window);
