(function (global) {
  const BIM = (global.BIM = global.BIM || {});

  const UI = {
    activeTab: 'structure',
    activeSubfilter: 'ทั้งหมด',
    searchQuery: '',

    init() {
      BIM.State.init();
      BIM.Canvas2D.init(document.getElementById('canvas-2d'));
      BIM.Viewport3D.init(document.getElementById('canvas-3d-container'));

      this.bindTopbar();
      this.bindLeftPanel();
      this.bindRightPanel();
      this.bindStatusBar();
      this.bindSplitResizer();
      this.bindModals();
      this.bindKeyboard();

      BIM.State.subscribe(reason => this.onStateChange(reason));
      this.onStateChange('init');
      this.renderDrawer();
    },

    toast(msg) {
      const box = document.getElementById('toast-container');
      if (!box) return;
      const el = document.createElement('div');
      el.className = 'toast';
      el.textContent = msg;
      box.appendChild(el);
      setTimeout(() => el.remove(), 2600);
    },

    onStateChange(reason) {
      const floor = BIM.State.getFloor();
      const nameInput = document.getElementById('project-name');
      if (nameInput && document.activeElement !== nameInput) {
        nameInput.value = BIM.State.project.name || 'Untitled Project';
      }

      document.getElementById('btn-undo').disabled = BIM.State.history.length <= 1;
      document.getElementById('btn-redo').disabled = BIM.State.future.length === 0;

      // Update 2D & 3D
      BIM.Canvas2D.render();
      BIM.Viewport3D.rebuild();

      // Update status bar
      const stats = BIM.State.computeFloorBoundsAndArea(floor);
      document.getElementById('status-area').textContent = `พื้นที่รวม: ${stats.area.toFixed(2)} ตร.ม.`;
      document.getElementById('status-walls').textContent = `ผนัง: ${floor.walls.length} เส้น`;

      // Update Right Panel
      if (reason !== 'live_transform') {
        this.renderFloors();
        this.renderOutliner();
      }
      this.renderInspector();

      if (reason === 'template') {
        BIM.Canvas2D.fitToView();
        BIM.Viewport3D.setPresetCamera('default');
      }
    },

    setViewMode(mode) {
      const prev = BIM.State.viewMode;
      BIM.State.viewMode = mode;
      const area = document.getElementById('viewport-area');
      area.classList.remove('mode-2d', 'mode-split', 'mode-3d', 'mode-walk');
      area.classList.add('mode-' + mode);

      document.querySelectorAll('.view-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === mode);
      });

      const walkOverlay = document.getElementById('walk-overlay');
      if (mode === 'walk') {
        walkOverlay.classList.remove('hidden');
        BIM.Viewport3D.enterWalkthrough();
      } else {
        walkOverlay.classList.add('hidden');
        if (prev === 'walk') BIM.Viewport3D.exitWalkthrough();
      }

      setTimeout(() => {
        BIM.Canvas2D.resize();
        BIM.Viewport3D.resize();
      }, 30);
    },

    setTool(tool, catalogItem) {
      BIM.State.tool = tool;
      BIM.State.pendingCatalogItem = catalogItem || null;
      BIM.Canvas2D.wallChainStart = null;
      BIM.Canvas2D.measureStart = null;
      BIM.Canvas2D.measureEnd = null;
      this.syncToolButtons();
      BIM.Canvas2D.render();
    },

    syncToolButtons() {
      document.querySelectorAll('.tool-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tool === BIM.State.tool);
      });
      const hud = document.getElementById('hud-2d-tool');
      const tool = BIM.State.tool;
      const item = BIM.State.pendingCatalogItem;
      if (tool === 'wall') {
        hud.textContent = 'โหมดวาดผนัง: คลิกจุดเริ่มต้นและจุดปลายต่อเนื่อง • คลิกขวาหรือ Esc เพื่อหยุด';
        hud.classList.remove('hidden');
      } else if (tool === 'measure') {
        hud.textContent = 'โหมดตลับเมตร: คลิก 2 จุดบนแปลนเพื่อวัดระยะ';
        hud.classList.remove('hidden');
      } else if (tool === 'place_opening' && item) {
        hud.textContent = `กำลังวาง "${item.name}": คลิกบนเส้นผนังในแปลน 2D (Esc เพื่อยกเลิก)`;
        hud.classList.remove('hidden');
      } else if (tool === 'place_furniture' && item) {
        hud.textContent = `กำลังวาง "${item.name}": คลิกบนพื้นเพื่อวางเฟอร์นิเจอร์ (Esc เพื่อยกเลิก)`;
        hud.classList.remove('hidden');
      } else {
        hud.classList.add('hidden');
      }
      BIM.Canvas2D.canvas.style.cursor = tool === 'select' ? 'default' : 'crosshair';
    },

    bindTopbar() {
      document.getElementById('project-name').addEventListener('change', e => {
        BIM.State.project.name = e.target.value.trim() || 'Untitled Project';
        BIM.State.commit('rename');
      });

      document.getElementById('btn-undo').addEventListener('click', () => BIM.State.undo());
      document.getElementById('btn-redo').addEventListener('click', () => BIM.State.redo());
      document.getElementById('btn-save').addEventListener('click', () => {
        BIM.State.saveToStorage(false);
        this.toast('บันทึกโปรเจกต์ลงเครื่องเรียบร้อยแล้ว');
      });

      document.querySelectorAll('.view-btn').forEach(btn => {
        btn.addEventListener('click', () => this.setViewMode(btn.dataset.view));
      });

      document.querySelectorAll('.tool-pill').forEach(btn => {
        btn.addEventListener('click', () => this.setTool(btn.dataset.tool));
      });

      document.getElementById('btn-projects').addEventListener('click', () => this.openProjectsModal());
      document.getElementById('btn-boq').addEventListener('click', () => this.openBOQModal());
      document.getElementById('btn-help').addEventListener('click', () => this.openHelpModal());
      document.getElementById('btn-render').addEventListener('click', () => this.openRenderModal());

      // Export dropdown
      const drop = document.getElementById('export-dropdown');
      document.getElementById('btn-export-menu').addEventListener('click', e => {
        e.stopPropagation();
        drop.classList.toggle('hidden');
      });
      window.addEventListener('click', () => drop.classList.add('hidden'));

      document.getElementById('btn-export-json').addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(BIM.State.project, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = (BIM.State.project.name || 'bim-project').replace(/\s+/g, '_') + '.json';
        a.click();
        URL.revokeObjectURL(url);
        this.toast('ส่งออกไฟล์ JSON เรียบร้อย');
      });

      document.getElementById('btn-import-json').addEventListener('click', () => {
        document.getElementById('import-file-input').click();
      });

      document.getElementById('import-file-input').addEventListener('change', e => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            if (!parsed.floors || !parsed.floors.length) throw new Error('Invalid');
            BIM.State.project = parsed;
            BIM.State.activeFloorId = parsed.floors[0].id;
            BIM.State.selected = null;
            BIM.State.commit('template');
            this.toast('นำเข้าไฟล์โปรเจกต์สำเร็จ');
          } catch (err) {
            this.toast('ไฟล์ JSON ไม่ถูกต้อง');
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });

      document.getElementById('btn-export-png').addEventListener('click', () => this.openRenderModal());

      // 3D HUD buttons
      document.querySelectorAll('.hud-light-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          BIM.State.lightingId = btn.dataset.light;
          BIM.Viewport3D.applyLighting(BIM.State.lightingId);
          BIM.Viewport3D.rebuild();
          document.querySelectorAll('.hud-light-btn').forEach(b => b.classList.toggle('active', b.dataset.light === BIM.State.lightingId));
          if (this.activeTab === 'lighting') this.renderDrawerContent();
        });
      });
      document.getElementById('btn-cam-reset').addEventListener('click', () => BIM.Viewport3D.setPresetCamera('default'));
      document.getElementById('btn-cam-top').addEventListener('click', () => BIM.Viewport3D.setPresetCamera('top'));
      document.getElementById('btn-toggle-ceiling').addEventListener('click', e => {
        BIM.State.showCeiling = !BIM.State.showCeiling;
        e.target.classList.toggle('active', BIM.State.showCeiling);
        BIM.Viewport3D.rebuild();
      });
    },

    bindLeftPanel() {
      document.querySelectorAll('.rail-item').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.rail-item').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          if (btn.dataset.tab === 'online3d') {
            this.activeTab = 'furniture';
            this.activeSubfilter = '🌐 คลัง 3D ออนไลน์';
          } else {
            this.activeTab = btn.dataset.tab;
            this.activeSubfilter = 'ทั้งหมด';
          }
          document.getElementById('left-drawer').classList.remove('collapsed');
          this.renderDrawer();
          setTimeout(() => { BIM.Canvas2D.resize(); BIM.Viewport3D.resize(); }, 20);
        });
      });

      document.getElementById('btn-toggle-drawer').addEventListener('click', () => {
        document.getElementById('left-drawer').classList.toggle('collapsed');
        setTimeout(() => { BIM.Canvas2D.resize(); BIM.Viewport3D.resize(); }, 20);
      });

      document.getElementById('catalog-search').addEventListener('input', e => {
        this.searchQuery = e.target.value.trim().toLowerCase();
        this.renderDrawerContent();
      });
    },

    renderDrawer() {
      const titles = {
        structure: 'โครงสร้าง & ประตู/หน้าต่าง',
        furniture: 'คลังเฟอร์นิเจอร์ 3D',
        materials: 'วัสดุพื้น & สีผนัง',
        lighting: 'การจัดแสง & บรรยากาศ',
        templates: 'เทมเพลตแปลนสำเร็จรูป'
      };
      document.getElementById('drawer-title').textContent = titles[this.activeTab] || '';
      this.renderSubfilters();
      this.renderDrawerContent();
    },

    renderSubfilters() {
      const box = document.getElementById('drawer-subfilters');
      box.innerHTML = '';
      let filters = [];
      if (this.activeTab === 'structure') filters = ['ทั้งหมด', 'ประตู', 'หน้าต่าง'];
      else if (this.activeTab === 'furniture') filters = ['ทั้งหมด', 'ห้องนั่งเล่น', 'ห้องนอน', 'ครัวและอาหาร', 'ห้องทำงาน', 'ห้องน้ำ', 'ของตกแต่ง', '🌐 คลัง 3D ออนไลน์'];
      else {
        box.style.display = 'none';
        return;
      }
      box.style.display = 'flex';
      filters.forEach(f => {
        const chip = document.createElement('button');
        chip.className = 'subfilter-chip' + (this.activeSubfilter === f ? ' active' : '');
        chip.textContent = f;
        chip.addEventListener('click', () => {
          this.activeSubfilter = f;
          this.renderSubfilters();
          this.renderDrawerContent();
        });
        box.appendChild(chip);
      });
    },

    renderDrawerContent() {
      const container = document.getElementById('drawer-content');
      container.innerHTML = '';
      const q = this.searchQuery;

      if (this.activeTab === 'structure') {
        const toolGroup = document.createElement('div');
        toolGroup.innerHTML = `<div class="catalog-group-title">เครื่องมือเขียนแบบแปลน</div>`;
        const grid = document.createElement('div');
        grid.className = 'catalog-grid';

        const wallBtn = this.makeCatalogCard({ icon: '🧱', name: 'วาดผนังอิสระ', desc: 'คลิกจุดต่อจุด' }, () => this.setTool('wall'));
        const rectBtn = this.makeCatalogCard({ icon: '⬜', name: 'สร้างห้อง 5×4 ม.', desc: 'เพิ่มห้องสี่เหลี่ยม' }, () => {
          BIM.State.addRectRoom(0, 0, 5, 4);
          BIM.Canvas2D.fitToView();
          this.toast('เพิ่มห้อง 5.0 × 4.0 ม. แล้ว');
        });
        grid.append(wallBtn, rectBtn);
        toolGroup.appendChild(grid);
        container.appendChild(toolGroup);

        const items = BIM.OPENING_TYPES.filter(o =>
          (this.activeSubfilter === 'ทั้งหมด' || o.category === this.activeSubfilter) &&
          (!q || o.name.toLowerCase().includes(q))
        );
        const opGroup = document.createElement('div');
        opGroup.innerHTML = `<div class="catalog-group-title">ประตู &amp; หน้าต่าง (คลิกหรือลากวางบนผนัง)</div>`;
        const opGrid = document.createElement('div');
        opGrid.className = 'catalog-grid';
        items.forEach(item => {
          const card = this.makeCatalogCard(item, () => this.setTool('place_opening', item), { kind: 'opening', id: item.id });
          opGrid.appendChild(card);
        });
        opGroup.appendChild(opGrid);
        container.appendChild(opGroup);
      } else if (this.activeTab === 'furniture') {
        // Local GLB/GLTF import bar
        const importBar = document.createElement('div');
        importBar.style.cssText = 'display:flex;gap:6px;margin-bottom:4px;';
        importBar.innerHTML = `
          <button id="btn-import-glb" class="btn-secondary" style="flex:1;justify-content:center;font-size:11.5px;padding:6px 8px;">📦 นำเข้าไฟล์ .GLB / .GLTF จากเครื่อง</button>
          <input id="input-glb-file" type="file" accept=".glb,.gltf" class="hidden" />
        `;
        container.appendChild(importBar);
        const glbInput = importBar.querySelector('#input-glb-file');
        importBar.querySelector('#btn-import-glb').addEventListener('click', () => glbInput.click());
        glbInput.addEventListener('change', e => {
          const file = e.target.files[0];
          if (!file) return;
          const customId = 'glb_' + Date.now();
          const reader = new FileReader();
          reader.onload = () => {
            BIM.LocalGLBCache.set(customId, reader.result);
            const customItem = {
              id: customId,
              modelUrl: 'local://' + customId,
              name: file.name.replace(/\.(glb|gltf)$/i, ''),
              w: 1.0,
              d: 1.0,
              h: 1.0,
              color: '#94a3b8'
            };
            this.setTool('place_furniture', customItem);
            this.toast(`พร้อมวางโมเดล "${customItem.name}" บนแปลน 2D`);
          };
          reader.readAsArrayBuffer(file);
          e.target.value = '';
        });

        if (this.activeSubfilter === '🌐 คลัง 3D ออนไลน์') {
          this.renderPolyHavenSection(container, q);
          return;
        }

        const items = BIM.FURNITURE_CATALOG.filter(f =>
          (this.activeSubfilter === 'ทั้งหมด' || f.category === this.activeSubfilter) &&
          (!q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q))
        );
        const info = document.createElement('div');
        info.className = 'catalog-group-title';
        info.textContent = `โมเดลในระบบ (${items.length} รายการ) • คลิกหรือลากวาง`;
        container.appendChild(info);

        const grid = document.createElement('div');
        grid.className = 'catalog-grid';
        items.forEach(item => {
          const card = this.makeCatalogCard(
            { ...item, desc: `${item.w.toFixed(1)}×${item.d.toFixed(1)} ม.` },
            () => this.setTool('place_furniture', item),
            { kind: 'furniture', id: item.id, item }
          );
          grid.appendChild(card);
        });
        container.appendChild(grid);
      } else if (this.activeTab === 'materials') {
        const floor = BIM.State.getFloor();
        const fSec = document.createElement('div');
        fSec.innerHTML = `<div class="catalog-group-title">วัสดุปูพื้น (คลิกเพื่อเปลี่ยนพื้นห้อง)</div>`;
        const fGrid = document.createElement('div');
        fGrid.className = 'swatch-grid';
        BIM.FLOOR_MATERIALS.forEach(mat => {
          const card = document.createElement('button');
          card.className = 'swatch-card' + (floor.floorMaterial === mat.id ? ' active' : '');
          card.innerHTML = `<div class="swatch-color" style="background:${mat.color}"></div><span class="swatch-label">${mat.name}</span>`;
          card.addEventListener('click', () => {
            BIM.State.getFloor().floorMaterial = mat.id;
            BIM.State.commit('floor_material');
            this.renderDrawerContent();
            this.toast(`เปลี่ยนพื้นเป็น "${mat.name}"`);
          });
          fGrid.appendChild(card);
        });
        fSec.appendChild(fGrid);
        container.appendChild(fSec);

        const wSec = document.createElement('div');
        wSec.innerHTML = `<div class="catalog-group-title">สีทาผนัง (เปลี่ยนผนังที่เลือก หรือทั้งห้อง)</div>`;
        const wGrid = document.createElement('div');
        wGrid.className = 'swatch-grid';
        BIM.WALL_MATERIALS.forEach(mat => {
          const card = document.createElement('button');
          card.className = 'swatch-card';
          card.innerHTML = `<div class="swatch-color" style="background:${mat.color}"></div><span class="swatch-label">${mat.name}</span>`;
          card.addEventListener('click', () => {
            const fl = BIM.State.getFloor();
            if (BIM.State.selected && BIM.State.selected.type === 'wall') {
              const w = fl.walls.find(x => x.id === BIM.State.selected.id);
              if (w) w.color = mat.color;
              this.toast(`ทาสีผนังที่เลือกเป็น "${mat.name}"`);
            } else {
              fl.walls.forEach(w => { w.color = mat.color; });
              this.toast(`ทาสีผนังทุกด้านเป็น "${mat.name}"`);
            }
            BIM.State.commit('wall_color');
          });
          wGrid.appendChild(card);
        });
        wSec.appendChild(wGrid);
        container.appendChild(wSec);
      } else if (this.activeTab === 'lighting') {
        BIM.LIGHTING_PRESETS.forEach(preset => {
          const card = document.createElement('button');
          card.className = 'template-card' + (BIM.State.lightingId === preset.id ? ' active' : '');
          card.style.borderColor = BIM.State.lightingId === preset.id ? 'var(--accent)' : '';
          card.innerHTML = `<h4>${preset.name}</h4><p>${preset.desc}</p>`;
          card.addEventListener('click', () => {
            BIM.State.lightingId = preset.id;
            BIM.Viewport3D.applyLighting(preset.id);
            BIM.Viewport3D.rebuild();
            document.querySelectorAll('.hud-light-btn').forEach(b => b.classList.toggle('active', b.dataset.light === preset.id));
            this.renderDrawerContent();
            this.toast(`เปลี่ยนแสงเป็น "${preset.name}"`);
          });
          container.appendChild(card);
        });
      } else if (this.activeTab === 'templates') {
        BIM.TEMPLATES.forEach(tpl => {
          const card = document.createElement('button');
          card.className = 'template-card';
          card.innerHTML = `<h4>${tpl.name}</h4><p>${tpl.desc}</p><span class="template-meta">${tpl.meta}</span>`;
          card.addEventListener('click', () => {
            BIM.State.loadTemplate(tpl.id);
            this.toast(`โหลดเทมเพลต "${tpl.name}" แล้ว`);
          });
          container.appendChild(card);
        });
      }
    },

    async renderPolyHavenSection(container, q) {
      const header = document.createElement('div');
      header.className = 'catalog-group-title';
      header.textContent = 'คลัง 3D ออนไลน์สมจริง • Khronos GLB + Poly Haven (CC0)';
      container.appendChild(header);

      const proxyReady = await BIM.PolyHaven.checkLocalProxy();
      const isFile = location.protocol === 'file:';
      const isLocal = BIM.PolyHaven.isLocalServer();
      if (!proxyReady && (isFile || isLocal)) {
        const warn = document.createElement('div');
        warn.style.cssText = 'background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.45);color:#fcd34d;border-radius:6px;padding:7px 9px;font-size:11px;line-height:1.4;margin-bottom:4px;';
        warn.innerHTML = isFile
          ? '⚠️ <b>กำลังเปิดผ่าน file://</b> โมเดล Poly Haven อาจติด CORS — ให้เปิดผ่าน <code>open-studio.bat</code> (4 โมเดลแรก <b>GLB</b> โหลดได้ทันที)'
          : '⚠️ <b>ไม่พบ Proxy บนเซิร์ฟเวอร์</b> — แนะนำให้ดับเบิลคลิก <code>open-studio.bat</code> ใหม่เพื่อเปิด Proxy';
        container.appendChild(warn);
      }

      const status = document.createElement('div');
      status.style.cssText = 'color:var(--text-secondary);font-size:12px;padding:6px 0;';
      status.textContent = 'กำลังดึงรายการโมเดล 3 มิติ...';
      container.appendChild(status);

      try {
        const list = await BIM.PolyHaven.fetchCatalog();
        const filtered = list.filter(m => !q || m.name.toLowerCase().includes(q) || m.categories.join(' ').toLowerCase().includes(q));
        status.textContent = `พบโมเดล 3D คุณภาพสูง ${filtered.length} รายการ (คลิกหรือลากวางในห้อง)`;

        const grid = document.createElement('div');
        grid.className = 'catalog-grid';
        let shown = 0;
        const appendBatch = (count) => {
          const slice = filtered.slice(shown, shown + count);
          slice.forEach(item => {
            const card = this.makeCatalogCard(
              { ...item, desc: item.categories.slice(0, 2).join(', ') },
              () => this.setTool('place_furniture', item),
              { kind: 'furniture', id: item.id, item }
            );
            grid.appendChild(card);
          });
          shown += slice.length;
        };
        appendBatch(40);
        container.appendChild(grid);

        if (filtered.length > shown) {
          const moreBtn = document.createElement('button');
          moreBtn.className = 'btn-secondary';
          moreBtn.style.cssText = 'width:100%;justify-content:center;margin-top:6px;';
          moreBtn.textContent = `โหลดเพิ่มเติม (เหลืออีก ${filtered.length - shown} รายการ)`;
          moreBtn.addEventListener('click', () => {
            appendBatch(40);
            if (shown >= filtered.length) moreBtn.remove();
            else moreBtn.textContent = `โหลดเพิ่มเติม (เหลืออีก ${filtered.length - shown} รายการ)`;
          });
          container.appendChild(moreBtn);
        }
      } catch (err) {
        status.style.color = '#f87171';
        status.textContent = 'ไม่สามารถเชื่อมต่อ Poly Haven API ได้ในขณะนี้ (ใช้โมเดลในระบบ 52 รายการหรืออัปโหลด .GLB ได้ตามปกติ)';
      }
    },

    makeCatalogCard(item, onClick, dragPayload) {
      const card = document.createElement('button');
      card.className = 'catalog-card';
      const thumbHtml = item.thumb
        ? `<img src="${item.thumb}" alt="${escapeHtml(item.name)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:5px;" />`
        : (item.icon || '📦');
      card.innerHTML = `
        <div class="catalog-thumb" style="${item.thumb ? 'width:100%;height:66px;padding:0;overflow:hidden;' : ''}">${thumbHtml}</div>
        <div class="catalog-name">${escapeHtml(item.name)}</div>
        <div class="catalog-dim">${escapeHtml(item.desc || '')}</div>
      `;
      card.addEventListener('click', onClick);
      if (dragPayload) {
        card.draggable = true;
        card.addEventListener('dragstart', e => {
          e.dataTransfer.setData('application/bim-item', JSON.stringify(dragPayload));
        });
      }
      return card;
    },

    bindRightPanel() {
      document.getElementById('btn-add-floor').addEventListener('click', () => {
        BIM.State.addFloor();
        this.toast('เพิ่มชั้นอาคารใหม่เรียบร้อย');
      });

      document.getElementById('input-floor-height').addEventListener('change', e => {
        const val = Math.max(2000, Math.min(6000, Number(e.target.value) || 2800)) / 1000;
        const fl = BIM.State.getFloor();
        fl.height = val;
        fl.walls.forEach(w => { w.height = val; });
        BIM.State.commit('floor_height');
      });

      document.getElementById('input-wall-thick').addEventListener('change', e => {
        const val = Math.max(80, Math.min(400, Number(e.target.value) || 150)) / 1000;
        BIM.State.getFloor().wallThickness = val;
        BIM.State.commit('wall_thick');
      });
    },

    renderFloors() {
      const box = document.getElementById('floor-list');
      box.innerHTML = '';
      BIM.State.project.floors.forEach(fl => {
        const btn = document.createElement('button');
        btn.className = 'floor-pill' + (fl.id === BIM.State.activeFloorId ? ' active' : '');
        btn.textContent = fl.name;
        btn.addEventListener('click', () => {
          BIM.State.activeFloorId = fl.id;
          BIM.State.selected = null;
          BIM.State.emit('switch_floor');
        });
        box.appendChild(btn);
      });
      const active = BIM.State.getFloor();
      document.getElementById('input-floor-height').value = Math.round((active.height || 2.8) * 1000);
      document.getElementById('input-wall-thick').value = Math.round((active.wallThickness || 0.15) * 1000);
    },

    renderInspector() {
      const body = document.getElementById('inspector-body');
      const title = document.getElementById('prop-title');
      const floor = BIM.State.getFloor();
      const sel = BIM.State.selected;

      if (!sel) {
        title.textContent = 'คุณสมบัติห้อง (Room)';
        const stats = BIM.State.computeFloorBoundsAndArea(floor);
        body.innerHTML = `
          <div class="prop-field">
            <span>ชื่อห้อง / โซน</span>
            <input id="prop-room-name" type="text" value="${escapeHtml(floor.roomName || '')}" />
          </div>
          <div class="prop-grid-2">
            <div class="prop-field"><span>พื้นที่ใช้สอย</span><input type="text" readonly value="${stats.area.toFixed(2)} ตร.ม." /></div>
            <div class="prop-field"><span>ความยาวรอบรูป</span><input type="text" readonly value="${stats.perimeter.toFixed(2)} ม." /></div>
          </div>
          <div class="prop-field">
            <span>วัสดุปูพื้น</span>
            <select id="prop-floor-mat">
              ${BIM.FLOOR_MATERIALS.map(m => `<option value="${m.id}" ${m.id === floor.floorMaterial ? 'selected' : ''}>${m.name}</option>`).join('')}
            </select>
          </div>
          <p style="color:var(--text-muted);font-size:11.5px;margin:4px 0 0;">คลิกเลือกผนัง ประตู หน้าต่าง หรือเฟอร์นิเจอร์ เพื่อแก้ไขขนาด ตำแหน่ง และมุมหมุน</p>
        `;
        document.getElementById('prop-room-name').addEventListener('change', e => {
          floor.roomName = e.target.value;
          BIM.State.commit('room_name');
        });
        document.getElementById('prop-floor-mat').addEventListener('change', e => {
          floor.floorMaterial = e.target.value;
          BIM.State.commit('floor_mat');
        });
        return;
      }

      if (sel.type === 'wall') {
        const w = floor.walls.find(x => x.id === sel.id);
        if (!w) return;
        const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
        title.textContent = 'คุณสมบัติผนัง (Wall)';
        body.innerHTML = `
          <div class="prop-grid-2">
            <div class="prop-field"><span>ความยาว (ม.)</span><input id="prop-wall-len" type="number" step="0.05" min="0.2" value="${len.toFixed(2)}" /></div>
            <div class="prop-field"><span>ความหนา (มม.)</span><input id="prop-wall-thick" type="number" step="10" min="80" max="500" value="${Math.round((w.thickness || 0.15) * 1000)}" /></div>
          </div>
          <div class="prop-grid-2">
            <div class="prop-field"><span>ความสูง (ม.)</span><input id="prop-wall-h" type="number" step="0.1" min="1.5" max="6" value="${(w.height || 2.8).toFixed(2)}" /></div>
            <div class="prop-field"><span>สีผนัง</span><input id="prop-wall-color" type="color" value="${w.color || '#f3f2ee'}" style="height:30px;padding:2px;" /></div>
          </div>
          <div class="prop-actions">
            <button id="btn-del-sel" class="btn-danger-outline">ลบผนังนี้ (Del)</button>
          </div>
        `;
        document.getElementById('prop-wall-len').addEventListener('change', e => {
          const newLen = Math.max(0.2, Number(e.target.value) || len);
          const ang = Math.atan2(w.y2 - w.y1, w.x2 - w.x1);
          w.x2 = Math.round((w.x1 + Math.cos(ang) * newLen) * 1000) / 1000;
          w.y2 = Math.round((w.y1 + Math.sin(ang) * newLen) * 1000) / 1000;
          BIM.State.commit('wall_resize');
        });
        document.getElementById('prop-wall-thick').addEventListener('change', e => {
          w.thickness = Math.max(0.08, (Number(e.target.value) || 150) / 1000);
          BIM.State.commit('wall_thick');
        });
        document.getElementById('prop-wall-h').addEventListener('change', e => {
          w.height = Math.max(1.5, Number(e.target.value) || 2.8);
          BIM.State.commit('wall_h');
        });
        document.getElementById('prop-wall-color').addEventListener('input', e => {
          w.color = e.target.value;
          BIM.Viewport3D.rebuild();
          BIM.Canvas2D.render();
        });
        document.getElementById('prop-wall-color').addEventListener('change', () => BIM.State.commit('wall_color'));
        document.getElementById('btn-del-sel').addEventListener('click', () => BIM.State.deleteSelected());
      } else if (sel.type === 'opening') {
        const o = floor.openings.find(x => x.id === sel.id);
        if (!o) return;
        const def = BIM.OPENING_TYPES.find(d => d.id === o.typeId);
        title.textContent = def ? def.name : 'ประตู / หน้าต่าง';
        body.innerHTML = `
          <div class="prop-grid-2">
            <div class="prop-field"><span>ความกว้าง (ม.)</span><input id="prop-op-w" type="number" step="0.05" min="0.4" max="4" value="${o.width.toFixed(2)}" /></div>
            <div class="prop-field"><span>ความสูง (ม.)</span><input id="prop-op-h" type="number" step="0.05" min="0.4" max="3.5" value="${o.height.toFixed(2)}" /></div>
          </div>
          <div class="prop-field"><span>ระยะจากพื้น / Sill (ม.)</span><input id="prop-op-sill" type="number" step="0.05" min="0" max="2" value="${(o.sill || 0).toFixed(2)}" /></div>
          <div class="prop-actions">
            <button id="btn-flip-op" class="btn-secondary" style="flex:1">กลับด้านบานเปิด</button>
            <button id="btn-del-sel" class="btn-danger-outline">ลบ</button>
          </div>
        `;
        document.getElementById('prop-op-w').addEventListener('change', e => { o.width = Math.max(0.4, Number(e.target.value) || o.width); BIM.State.commit('op_w'); });
        document.getElementById('prop-op-h').addEventListener('change', e => { o.height = Math.max(0.4, Number(e.target.value) || o.height); BIM.State.commit('op_h'); });
        document.getElementById('prop-op-sill').addEventListener('change', e => { o.sill = Math.max(0, Number(e.target.value) || 0); BIM.State.commit('op_sill'); });
        document.getElementById('btn-flip-op').addEventListener('click', () => { o.flip = !o.flip; BIM.State.commit('op_flip'); });
        document.getElementById('btn-del-sel').addEventListener('click', () => BIM.State.deleteSelected());
      } else if (sel.type === 'furniture') {
        const fu = floor.furniture.find(x => x.id === sel.id);
        if (!fu) return;
        const scalePct = BIM.State.getFurnitureScalePct(fu);
        const lockAspect = fu.lockAspect !== false;
        const elev = Number(fu.y) || 0;
        title.textContent = fu.name;
        body.innerHTML = `
          <div class="prop-scale-box">
            <div class="prop-scale-head">
              <span>ปรับขนาดโมเดล (%)</span>
              <div class="prop-scale-right">
                <input id="prop-fu-scale-num" type="number" min="10" max="500" step="5" value="${scalePct}" />
                <span class="unit">%</span>
                <button id="btn-fu-reset-size" class="btn-chip" title="รีเซ็ตกลับขนาดเดิม 100%">100%</button>
              </div>
            </div>
            <input id="prop-fu-scale-range" class="prop-range" type="range" min="20" max="300" step="5" value="${Math.min(300, Math.max(20, scalePct))}" />
            <label class="prop-lock-check">
              <input id="prop-fu-lock-aspect" type="checkbox" ${lockAspect ? 'checked' : ''} />
              <span>ล็อกสัดส่วน (Lock Aspect Ratio)</span>
            </label>
          </div>
          <div class="prop-scale-box">
            <div class="prop-scale-head">
              <span>ระดับขึ้น-ลงจากพื้น (Y)</span>
              <div class="prop-scale-right">
                <input id="prop-fu-y" type="number" min="-1" max="6" step="0.05" value="${elev.toFixed(2)}" />
                <span class="unit">ม.</span>
                <button id="btn-fu-ground" class="btn-chip" title="วางบนพื้น (0.00 ม.)">วางพื้น</button>
              </div>
            </div>
            <input id="prop-fu-y-range" class="prop-range" type="range" min="0" max="3" step="0.05" value="${Math.min(3, Math.max(0, elev))}" />
            <div class="prop-nudge-row">
              <button type="button" data-nudge-y="-0.1" title="ลดลง 10 ซม.">▼ 0.10</button>
              <button type="button" data-nudge-y="-0.05" title="ลดลง 5 ซม.">▼ 0.05</button>
              <button type="button" data-nudge-y="0.05" title="ยกขึ้น 5 ซม. (กด ] )">▲ 0.05</button>
              <button type="button" data-nudge-y="0.1" title="ยกขึ้น 10 ซม.">▲ 0.10</button>
            </div>
          </div>
          <div class="prop-grid-2">
            <div class="prop-field"><span>กว้าง (ม.)</span><input id="prop-fu-w" type="number" step="0.05" min="0.1" max="20" value="${fu.w.toFixed(2)}" /></div>
            <div class="prop-field"><span>ลึก (ม.)</span><input id="prop-fu-d" type="number" step="0.05" min="0.1" max="20" value="${fu.d.toFixed(2)}" /></div>
          </div>
          <div class="prop-grid-2">
            <div class="prop-field"><span>สูง (ม.)</span><input id="prop-fu-h" type="number" step="0.05" min="0.02" max="20" value="${fu.h.toFixed(2)}" /></div>
            <div class="prop-field"><span>มุมหมุน (องศา)</span><input id="prop-fu-rot" type="number" step="15" value="${Math.round(fu.rot || 0)}" /></div>
          </div>
          <div class="prop-grid-2">
            <div class="prop-field"><span>ตำแหน่ง X (ม.)</span><input id="prop-fu-x" type="number" step="0.1" value="${fu.x.toFixed(2)}" /></div>
            <div class="prop-field"><span>ตำแหน่ง Y (ม.)</span><input id="prop-fu-z" type="number" step="0.1" value="${fu.z.toFixed(2)}" /></div>
          </div>
          <div class="prop-field"><span>สีวัสดุ</span><input id="prop-fu-color" type="color" value="${fu.color || '#6b7280'}" style="height:30px;padding:2px;" /></div>
          <div class="prop-actions">
            <button id="btn-rot-90" class="btn-secondary">หมุน 90° (R)</button>
            <button id="btn-dup-sel" class="btn-secondary">ทำซ้ำ</button>
            <button id="btn-del-sel" class="btn-danger-outline">ลบ</button>
          </div>
        `;
        const wEl = document.getElementById('prop-fu-w');
        const dEl = document.getElementById('prop-fu-d');
        const hEl = document.getElementById('prop-fu-h');
        const scaleNumEl = document.getElementById('prop-fu-scale-num');
        const scaleRangeEl = document.getElementById('prop-fu-scale-range');
        const yEl = document.getElementById('prop-fu-y');
        const yRangeEl = document.getElementById('prop-fu-y-range');

        scaleRangeEl.addEventListener('input', e => {
          const pct = Number(e.target.value) || 100;
          BIM.State.scaleFurnitureUniform(fu, pct);
          scaleNumEl.value = Math.round(pct);
          wEl.value = fu.w.toFixed(2);
          dEl.value = fu.d.toFixed(2);
          hEl.value = fu.h.toFixed(2);
          BIM.Canvas2D.render();
          BIM.Viewport3D.rebuild();
        });
        scaleRangeEl.addEventListener('change', () => BIM.State.commit('fu_scale'));
        scaleNumEl.addEventListener('change', e => {
          BIM.State.scaleFurnitureUniform(fu, e.target.value);
          BIM.State.commit('fu_scale');
        });
        document.getElementById('btn-fu-reset-size').addEventListener('click', () => {
          BIM.State.scaleFurnitureUniform(fu, 100);
          BIM.State.commit('fu_scale_reset');
        });
        document.getElementById('prop-fu-lock-aspect').addEventListener('change', e => {
          fu.lockAspect = e.target.checked;
          BIM.State.commit('fu_lock');
        });

        yRangeEl.addEventListener('input', e => {
          BIM.State.setFurnitureElevation(fu, e.target.value);
          yEl.value = (fu.y || 0).toFixed(2);
          BIM.Canvas2D.render();
          BIM.Viewport3D.rebuild();
        });
        yRangeEl.addEventListener('change', () => BIM.State.commit('fu_elev'));
        yEl.addEventListener('change', e => {
          BIM.State.setFurnitureElevation(fu, e.target.value);
          BIM.State.commit('fu_elev');
        });
        document.getElementById('btn-fu-ground').addEventListener('click', () => {
          BIM.State.setFurnitureElevation(fu, 0);
          BIM.State.commit('fu_elev_ground');
        });
        body.querySelectorAll('[data-nudge-y]').forEach(btn => {
          btn.addEventListener('click', () => {
            const delta = Number(btn.dataset.nudgeY) || 0;
            BIM.State.setFurnitureElevation(fu, (Number(fu.y) || 0) + delta);
            BIM.State.commit('fu_elev_nudge');
          });
        });

        wEl.addEventListener('change', e => { BIM.State.resizeFurnitureAxis(fu, 'w', e.target.value); BIM.State.commit('fu_w'); });
        dEl.addEventListener('change', e => { BIM.State.resizeFurnitureAxis(fu, 'd', e.target.value); BIM.State.commit('fu_d'); });
        hEl.addEventListener('change', e => { BIM.State.resizeFurnitureAxis(fu, 'h', e.target.value); BIM.State.commit('fu_h'); });
        document.getElementById('prop-fu-x').addEventListener('change', e => { fu.x = Number(e.target.value) || 0; BIM.State.commit('fu_x'); });
        document.getElementById('prop-fu-z').addEventListener('change', e => { fu.z = Number(e.target.value) || 0; BIM.State.commit('fu_z'); });
        document.getElementById('prop-fu-rot').addEventListener('change', e => { fu.rot = Number(e.target.value) || 0; BIM.State.commit('fu_rot'); });
        document.getElementById('prop-fu-color').addEventListener('input', e => { fu.color = e.target.value; BIM.Viewport3D.rebuild(); BIM.Canvas2D.render(); });
        document.getElementById('prop-fu-color').addEventListener('change', () => BIM.State.commit('fu_color'));
        document.getElementById('btn-rot-90').addEventListener('click', () => { fu.rot = ((fu.rot || 0) + 90) % 360; BIM.State.commit('fu_rot90'); });
        document.getElementById('btn-dup-sel').addEventListener('click', () => BIM.State.duplicateSelected());
        document.getElementById('btn-del-sel').addEventListener('click', () => BIM.State.deleteSelected());
      }
    },

    renderOutliner() {
      const floor = BIM.State.getFloor();
      const list = document.getElementById('outliner-list');
      list.innerHTML = '';
      const total = floor.walls.length + floor.openings.length + floor.furniture.length;
      document.getElementById('outliner-count').textContent = total;

      floor.furniture.forEach(fu => {
        const el = document.createElement('div');
        const active = BIM.State.selected && BIM.State.selected.type === 'furniture' && BIM.State.selected.id === fu.id;
        el.className = 'outliner-item' + (active ? ' active' : '');
        const elevTag = Math.abs(fu.y || 0) > 0.005 ? ` · Y${(fu.y > 0 ? '+' : '') + fu.y.toFixed(2)}` : '';
        el.innerHTML = `<span>🪑 ${escapeHtml(fu.name)}</span><span style="color:var(--text-muted)">${fu.w.toFixed(1)}×${fu.d.toFixed(1)}${elevTag}</span>`;
        el.addEventListener('click', () => {
          BIM.State.selected = { type: 'furniture', id: fu.id };
          BIM.State.emit('select');
        });
        list.appendChild(el);
      });

      floor.openings.forEach((o, i) => {
        const def = BIM.OPENING_TYPES.find(d => d.id === o.typeId);
        const el = document.createElement('div');
        const active = BIM.State.selected && BIM.State.selected.type === 'opening' && BIM.State.selected.id === o.id;
        el.className = 'outliner-item' + (active ? ' active' : '');
        el.innerHTML = `<span>🚪 ${def ? def.name : 'ช่องเปิด'} #${i + 1}</span><span style="color:var(--text-muted)">${o.width.toFixed(2)}ม.</span>`;
        el.addEventListener('click', () => {
          BIM.State.selected = { type: 'opening', id: o.id };
          BIM.State.emit('select');
        });
        list.appendChild(el);
      });
    },

    bindStatusBar() {
      document.getElementById('chk-snap').addEventListener('change', e => { BIM.State.snapEnabled = e.target.checked; });
      document.getElementById('chk-grid').addEventListener('change', e => { BIM.State.showGrid = e.target.checked; BIM.Canvas2D.render(); });
      document.getElementById('chk-dims').addEventListener('change', e => { BIM.State.showDims = e.target.checked; BIM.Canvas2D.render(); });
      document.getElementById('btn-zoom-in').addEventListener('click', () => BIM.Canvas2D.setZoom(1.2));
      document.getElementById('btn-zoom-out').addEventListener('click', () => BIM.Canvas2D.setZoom(0.83));
      document.getElementById('btn-zoom-fit').addEventListener('click', () => BIM.Canvas2D.fitToView());
    },

    bindSplitResizer() {
      const resizer = document.getElementById('split-resizer');
      const pane2d = document.getElementById('pane-2d');
      const pane3d = document.getElementById('pane-3d');
      let dragging = false;

      resizer.addEventListener('mousedown', () => { dragging = true; document.body.style.cursor = 'col-resize'; });
      window.addEventListener('mousemove', e => {
        if (!dragging) return;
        const area = document.getElementById('viewport-area').getBoundingClientRect();
        const pct = Math.max(20, Math.min(80, ((e.clientX - area.left) / area.width) * 100));
        pane2d.style.flex = `0 0 ${pct}%`;
        pane3d.style.flex = `0 0 ${100 - pct}%`;
        BIM.Canvas2D.resize();
        BIM.Viewport3D.resize();
      });
      window.addEventListener('mouseup', () => {
        if (dragging) { dragging = false; document.body.style.cursor = ''; }
      });
    },

    bindModals() {
      document.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', () => {
          document.getElementById(btn.dataset.close).classList.add('hidden');
        });
      });

      document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', e => {
          if (e.target === backdrop) backdrop.classList.add('hidden');
        });
      });

      document.getElementById('btn-copy-boq').addEventListener('click', () => {
        const boq = BIM.State.computeBOQ();
        const lines = boq.items.map(i => `${i.group}\t${i.name}\t${i.qty}\t${i.total.toLocaleString()} บาท`);
        lines.push(`รวมทั้งหมด\t\t\t${boq.grandTotal.toLocaleString()} บาท`);
        navigator.clipboard?.writeText(lines.join('\n'));
        this.toast('คัดลอกตาราง BOQ ไปยังคลิปบอร์ดแล้ว');
      });

      document.getElementById('btn-download-render').addEventListener('click', () => {
        const img = document.getElementById('render-preview-img');
        if (!img.src) return;
        const a = document.createElement('a');
        a.href = img.src;
        a.download = (BIM.State.project.name || 'render').replace(/\s+/g, '_') + '_3d.png';
        a.click();
      });
    },

    openProjectsModal() {
      const grid = document.getElementById('project-cards-grid');
      grid.innerHTML = '';
      BIM.TEMPLATES.forEach(tpl => {
        const card = document.createElement('button');
        card.className = 'template-card';
        card.innerHTML = `<h4>${tpl.name}</h4><p>${tpl.desc}</p><span class="template-meta">${tpl.meta}</span>`;
        card.addEventListener('click', () => {
          BIM.State.loadTemplate(tpl.id);
          document.getElementById('modal-projects').classList.add('hidden');
          this.toast(`เปิดโปรเจกต์ "${tpl.name}" แล้ว`);
        });
        grid.appendChild(card);
      });
      document.getElementById('modal-projects').classList.remove('hidden');
    },

    openBOQModal() {
      const boq = BIM.State.computeBOQ();
      const box = document.getElementById('boq-content');
      box.innerHTML = `
        <div class="boq-summary-cards">
          <div class="boq-stat"><span>พื้นที่พื้นรวม</span><strong>${boq.area.toFixed(2)} ตร.ม.</strong></div>
          <div class="boq-stat"><span>พื้นที่ผนังสุทธิ</span><strong>${boq.netWallArea.toFixed(2)} ตร.ม.</strong></div>
          <div class="boq-stat"><span>ประตู / หน้าต่าง / เฟอร์ฯ</span><strong>${boq.openingCount} / ${boq.furnitureCount} ชิ้น</strong></div>
          <div class="boq-stat"><span>งบประมาณโดยประมาณ</span><strong style="color:#6ea4ff">฿${boq.grandTotal.toLocaleString()}</strong></div>
        </div>
        <table class="boq-table">
          <thead>
            <tr><th>หมวด</th><th>รายการ</th><th>ปริมาณ</th><th class="num">ราคาต่อหน่วย</th><th class="num">รวม (บาท)</th></tr>
          </thead>
          <tbody>
            ${boq.items.map(r => `
              <tr>
                <td>${escapeHtml(r.group)}</td>
                <td>${escapeHtml(r.name)}</td>
                <td>${escapeHtml(r.qty)}</td>
                <td class="num">฿${r.unitPrice.toLocaleString()}</td>
                <td class="num"><strong>฿${r.total.toLocaleString()}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
      document.getElementById('modal-boq').classList.remove('hidden');
    },

    openHelpModal() {
      document.getElementById('modal-help').classList.remove('hidden');
    },

    openRenderModal() {
      const dataUrl = BIM.Viewport3D.captureSnapshot();
      if (!dataUrl) {
        this.toast('ไม่สามารถสร้างภาพเรนเดอร์ 3D ได้');
        return;
      }
      document.getElementById('render-preview-img').src = dataUrl;
      document.getElementById('modal-render').classList.remove('hidden');
    },

    bindKeyboard() {
      window.addEventListener('keydown', e => {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          BIM.State.undo();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
          e.preventDefault();
          BIM.State.redo();
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          BIM.State.deleteSelected();
        } else if (e.key === 'Escape') {
          const openModal = document.querySelector('.modal-backdrop:not(.hidden)');
          if (openModal) {
            openModal.classList.add('hidden');
            return;
          }
          this.setTool('select');
          BIM.State.selected = null;
          BIM.State.emit('esc');
        } else if (e.key.toLowerCase() === 'r' && BIM.State.selected && BIM.State.selected.type === 'furniture') {
          const fu = BIM.State.getFloor().furniture.find(f => f.id === BIM.State.selected.id);
          if (fu) {
            fu.rot = ((fu.rot || 0) + 90) % 360;
            BIM.State.commit('key_rot');
          }
        } else if ((e.key === '[' || e.key === ']' || e.key === 'PageUp' || e.key === 'PageDown' || (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown'))) && BIM.State.selected && BIM.State.selected.type === 'furniture') {
          const fu = BIM.State.getFloor().furniture.find(f => f.id === BIM.State.selected.id);
          if (fu) {
            e.preventDefault();
            const isUp = e.key === ']' || e.key === 'PageUp' || e.key === 'ArrowUp';
            const step = e.shiftKey ? 0.2 : 0.05;
            BIM.State.setFurnitureElevation(fu, (Number(fu.y) || 0) + (isUp ? step : -step));
            BIM.State.commit('key_elev');
          }
        } else if (e.key === '1') this.setViewMode('2d');
        else if (e.key === '2') this.setViewMode('split');
        else if (e.key === '3') this.setViewMode('3d');
        else if (e.key === '4') this.setViewMode('walk');
      });
    }
  };

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
  }

  BIM.UI = UI;
  window.addEventListener('DOMContentLoaded', () => UI.init());
})(window);
