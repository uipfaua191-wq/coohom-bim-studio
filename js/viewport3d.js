(function (global) {
  const BIM = (global.BIM = global.BIM || {});

  const Viewport3D = {
    container: null,
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    worldGroup: null,
    ambientLight: null,
    sunLight: null,
    hemiLight: null,
    raycaster: null,
    mouseNDC: null,
    selectableMeshes: [],
    dragPlane: null,
    draggingItem: null,
    dragOffset: null,
    walkKeys: {},
    walkYaw: 0,
    walkPitch: -0.05,
    isWalkLooking: false,
    lastMouse: { x: 0, y: 0 },
    clock: null,

    init(containerEl) {
      this.container = containerEl;
      if (typeof THREE === 'undefined') {
        containerEl.innerHTML = '<div style="padding:24px;color:#f87171;">ไม่สามารถโหลด Three.js CDN ได้ (ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต)</div>';
        return;
      }

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#dbe7f5');
      this.scene.fog = new THREE.FogExp2('#dbe7f5', 0.012);

      const w = containerEl.clientWidth || 640;
      const h = containerEl.clientHeight || 480;
      this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 220);
      this.camera.position.set(6.5, 6.2, 7.5);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.renderer.physicallyCorrectLights = true;
      containerEl.appendChild(this.renderer.domElement);

      this.initStudioEnvironment();
      this.initSkyDome();

      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.maxPolarAngle = Math.PI / 2 - 0.02;
      this.controls.minDistance = 1.5;
      this.controls.maxDistance = 45;

      // Exterior Soft Ground Plane + Subtle Architectural Grid
      const extGround = new THREE.Mesh(
        new THREE.CircleGeometry(75, 48),
        new THREE.MeshStandardMaterial({ color: '#cfd8e3', roughness: 0.95, metalness: 0.0 })
      );
      extGround.rotation.x = -Math.PI / 2;
      extGround.position.y = -0.068;
      extGround.receiveShadow = true;
      this.scene.add(extGround);
      this.extGround = extGround;

      const grid = new THREE.GridHelper(40, 40, 0x94a3b8, 0xcbd5e1);
      grid.position.y = -0.062;
      grid.material.opacity = 0.28;
      grid.material.transparent = true;
      this.scene.add(grid);

      // Studio 3-Point + Hemisphere Lighting (Physically Correct)
      this.ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
      this.scene.add(this.ambientLight);

      this.hemiLight = new THREE.HemisphereLight(0xf0f7ff, 0x9aa5b4, 1.35);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xfff6e8, 3.2);
      this.sunLight.position.set(8, 14, 9);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 2048;
      this.sunLight.shadow.mapSize.height = 2048;
      this.sunLight.shadow.camera.near = 1;
      this.sunLight.shadow.camera.far = 45;
      const d = 12;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0004;
      this.sunLight.shadow.normalBias = 0.015;
      this.scene.add(this.sunLight);

      // Soft opposite sky fill light to eliminate harsh black shadows
      this.fillLight = new THREE.DirectionalLight(0xdbeafe, 0.9);
      this.fillLight.position.set(-9, 8, -7);
      this.scene.add(this.fillLight);

      this.worldGroup = new THREE.Group();
      this.scene.add(this.worldGroup);

      this.raycaster = new THREE.Raycaster();
      this.mouseNDC = new THREE.Vector2();
      this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      this.dragOffset = new THREE.Vector3();
      this.gizmoMeshes = [];
      this.dragMode3D = null;
      this.activeBaseElevation = 0;
      this.clock = new THREE.Clock();

      this.bindEvents();
      this.applyLighting(BIM.State.lightingId);
      this.rebuild();

      if (window.ResizeObserver) {
        new ResizeObserver(() => this.resize()).observe(containerEl);
      }

      const loop = () => {
        requestAnimationFrame(loop);
        const dt = this.clock.getDelta();
        this.updateWalkthrough(dt);
        if (BIM.State.viewMode !== 'walk') {
          this.controls.update();
        }
        this.renderer.render(this.scene, this.camera);
      };
      loop();
    },

    resize() {
      if (!this.renderer || !this.container) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (w <= 0 || h <= 0) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    },

    bindEvents() {
      const dom = this.renderer.domElement;

      const resetInputState = () => {
        this.isWalkLooking = false;
        this.walkKeys = {};
      };

      dom.addEventListener('contextmenu', e => {
        e.preventDefault();
      });

      dom.addEventListener('mousedown', e => {
        if (BIM.State.viewMode === 'walk') {
          if (e.button === 0 || e.button === 2) {
            this.isWalkLooking = true;
            this.lastMouse = { x: e.clientX, y: e.clientY };
          }
          return;
        }
        if (e.button !== 0) return;

        const rect = dom.getBoundingClientRect();
        this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.mouseNDC, this.camera);

        const hitsGizmo = this.gizmoMeshes && this.gizmoMeshes.length
          ? this.raycaster.intersectObjects(this.gizmoMeshes, true)
          : [];
        if (hitsGizmo.length > 0) {
          let gObj = hitsGizmo[0].object;
          while (gObj && !gObj.userData.bimType) gObj = gObj.parent;
          if (gObj && gObj.userData.bimType === 'elevate_gizmo') {
            const fu = BIM.State.getFloor().furniture.find(f => f.id === gObj.userData.bimId);
            if (fu) {
              this.draggingItem = fu;
              this.dragMode3D = 'y';
              this.dragStartYClient = e.clientY;
              this.dragStartElev = Number(fu.y) || 0;
              this.controls.enabled = false;
              dom.style.cursor = 'ns-resize';
              return;
            }
          }
        }

        const hits = this.raycaster.intersectObjects(this.selectableMeshes, true);
        if (hits.length > 0) {
          let obj = hits[0].object;
          while (obj && !obj.userData.bimType) obj = obj.parent;
          if (obj && obj.userData.bimType) {
            BIM.State.selected = { type: obj.userData.bimType, id: obj.userData.bimId };
            BIM.State.emit('select');
            if (obj.userData.bimType === 'furniture') {
              const fu = BIM.State.getFloor().furniture.find(f => f.id === obj.userData.bimId);
              if (fu) {
                this.draggingItem = fu;
                this.controls.enabled = false;
                if (e.shiftKey) {
                  this.dragMode3D = 'y';
                  this.dragStartYClient = e.clientY;
                  this.dragStartElev = Number(fu.y) || 0;
                  dom.style.cursor = 'ns-resize';
                } else {
                  this.dragMode3D = 'xz';
                  this.dragPlane.constant = -((this.activeBaseElevation || 0) + (Number(fu.y) || 0));
                  const hitPt = new THREE.Vector3();
                  this.raycaster.ray.intersectPlane(this.dragPlane, hitPt);
                  this.dragOffset.set(fu.x - hitPt.x, 0, fu.z - hitPt.z);
                }
              }
            }
          }
        }
      });

      window.addEventListener('mousemove', e => {
        if (BIM.State.viewMode === 'walk' && this.isWalkLooking) {
          if (e.buttons === 0) {
            this.isWalkLooking = false;
            return;
          }
          const dx = e.clientX - this.lastMouse.x;
          const dy = e.clientY - this.lastMouse.y;
          this.lastMouse = { x: e.clientX, y: e.clientY };
          this.walkYaw -= dx * 0.004;
          this.walkPitch = Math.max(-1.2, Math.min(1.2, this.walkPitch - dy * 0.004));
          this.applyWalkCameraOrientation();
          return;
        }
        if (!this.draggingItem) {
          if (BIM.State.viewMode !== 'walk' && this.gizmoMeshes && this.gizmoMeshes.length) {
            const rect = dom.getBoundingClientRect();
            if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
              this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
              this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
              this.raycaster.setFromCamera(this.mouseNDC, this.camera);
              const gHits = this.raycaster.intersectObjects(this.gizmoMeshes, true);
              dom.style.cursor = gHits.length > 0 ? 'ns-resize' : '';
            }
          }
          return;
        }
        if (this.dragMode3D === 'y') {
          const itemPos = new THREE.Vector3(
            this.draggingItem.x,
            (this.activeBaseElevation || 0) + (Number(this.draggingItem.y) || 0),
            this.draggingItem.z
          );
          const camDist = this.camera.position.distanceTo(itemPos);
          const dyPx = this.dragStartYClient - e.clientY;
          let ny = this.dragStartElev + dyPx * Math.max(0.002, camDist * 0.0018);
          if (BIM.State.snapEnabled) {
            ny = Math.round(ny * 20) / 20;
          }
          BIM.State.setFurnitureElevation(this.draggingItem, ny);
          const elevVal = Number(this.draggingItem.y) || 0;
          this.setLoaderStatus(`↕️ ระดับความสูง (Y): ${elevVal >= 0 ? '+' : ''}${elevVal.toFixed(2)} ม.`, 'info');
          BIM.State.emit('live_transform');
          return;
        }
        const rect = dom.getBoundingClientRect();
        this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.mouseNDC, this.camera);
        const hitPt = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(this.dragPlane, hitPt)) {
          let nx = hitPt.x + this.dragOffset.x;
          let nz = hitPt.z + this.dragOffset.z;
          if (BIM.State.snapEnabled) {
            nx = Math.round(nx * 10) / 10;
            nz = Math.round(nz * 10) / 10;
          }
          this.draggingItem.x = nx;
          this.draggingItem.z = nz;
          BIM.State.emit('live_transform');
        }
      });

      window.addEventListener('mouseup', () => {
        this.isWalkLooking = false;
        if (this.draggingItem) {
          const wasElevating = this.dragMode3D === 'y';
          this.draggingItem = null;
          this.dragMode3D = null;
          this.controls.enabled = true;
          dom.style.cursor = '';
          if (wasElevating) this.setLoaderStatus('');
          BIM.State.commit(wasElevating ? '3d_elevate' : '3d_drag');
        }
      });

      window.addEventListener('keydown', e => {
        if (BIM.State.viewMode !== 'walk') return;
        const activeTag = document.activeElement && document.activeElement.tagName;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) return;
        this.walkKeys[e.code] = true;
      });
      window.addEventListener('keyup', e => { this.walkKeys[e.code] = false; });
      window.addEventListener('blur', resetInputState);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) resetInputState();
      });
    },

    enterWalkthrough() {
      this.isWalkLooking = false;
      this.walkKeys = {};
      const bounds = BIM.State.computeFloorBoundsAndArea();
      const cx = (bounds.minX + bounds.maxX) / 2;
      const cz = (bounds.minY + bounds.maxY) / 2;
      this.camera.position.set(cx, 1.62, cz + 1.2);
      this.walkYaw = 0;
      this.walkPitch = -0.04;
      this.applyWalkCameraOrientation();
      this.controls.enabled = false;
    },

    exitWalkthrough() {
      this.isWalkLooking = false;
      this.walkKeys = {};
      this.controls.enabled = true;
      this.setPresetCamera('default');
    },

    applyWalkCameraOrientation() {
      const euler = new THREE.Euler(this.walkPitch, this.walkYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(euler);
    },

    updateWalkthrough(dt) {
      if (BIM.State.viewMode !== 'walk') return;
      const speed = 3.6 * dt;
      const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.walkYaw);
      const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.walkYaw);
      if (this.walkKeys['KeyW'] || this.walkKeys['ArrowUp']) this.camera.position.addScaledVector(forward, speed);
      if (this.walkKeys['KeyS'] || this.walkKeys['ArrowDown']) this.camera.position.addScaledVector(forward, -speed);
      if (this.walkKeys['KeyA'] || this.walkKeys['ArrowLeft']) this.camera.position.addScaledVector(right, -speed);
      if (this.walkKeys['KeyD'] || this.walkKeys['ArrowRight']) this.camera.position.addScaledVector(right, speed);
      this.camera.position.y = 1.62;
    },

    setPresetCamera(mode) {
      if (!this.camera || !this.controls) return;
      const bounds = BIM.State.computeFloorBoundsAndArea();
      const cx = (bounds.minX + bounds.maxX) / 2;
      const cz = (bounds.minY + bounds.maxY) / 2;
      const span = Math.max(5, bounds.maxX - bounds.minX, bounds.maxY - bounds.minY);
      this.controls.target.set(cx, 0.8, cz);
      if (mode === 'top') {
        this.camera.position.set(cx, span * 1.45, cz + 0.01);
      } else {
        this.camera.position.set(cx + span * 0.85, span * 0.82, cz + span * 0.95);
      }
      this.controls.update();
    },

    initStudioEnvironment() {
      if (!THREE.PMREMGenerator) return;
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        pmrem.compileEquirectangularShader();
        const envScene = new THREE.Scene();
        envScene.background = new THREE.Color('#dce8f5');
        const skyPanel = new THREE.Mesh(
          new THREE.PlaneGeometry(24, 24),
          new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
        );
        skyPanel.position.set(0, 10, 0);
        skyPanel.rotation.x = Math.PI / 2;
        envScene.add(skyPanel);

        const warmPanel = new THREE.Mesh(
          new THREE.PlaneGeometry(14, 10),
          new THREE.MeshBasicMaterial({ color: 0xffe4c4, side: THREE.DoubleSide })
        );
        warmPanel.position.set(12, 4, 8);
        warmPanel.lookAt(0, 0, 0);
        envScene.add(warmPanel);

        const coolPanel = new THREE.Mesh(
          new THREE.PlaneGeometry(14, 10),
          new THREE.MeshBasicMaterial({ color: 0xbfdbfe, side: THREE.DoubleSide })
        );
        coolPanel.position.set(-12, 4, -8);
        coolPanel.lookAt(0, 0, 0);
        envScene.add(coolPanel);

        const rt = pmrem.fromScene(envScene, 0.04);
        this.scene.environment = rt.texture;
        pmrem.dispose();
      } catch (e) { /* fallback cleanly */ }
    },

    initSkyDome() {
      const geo = new THREE.SphereGeometry(110, 32, 20);
      const uniforms = {
        topColor: { value: new THREE.Color('#7db2e8') },
        bottomColor: { value: new THREE.Color('#eef4fb') },
        offset: { value: 8 },
        exponent: { value: 0.65 }
      };
      const mat = new THREE.ShaderMaterial({
        uniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 topColor;
          uniform vec3 bottomColor;
          uniform float offset;
          uniform float exponent;
          varying vec3 vWorldPos;
          void main() {
            float h = normalize(vWorldPos + vec3(0.0, offset, 0.0)).y;
            gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
          }
        `
      });
      this.skyDome = new THREE.Mesh(geo, mat);
      this.scene.add(this.skyDome);
    },

    applyLighting(presetId) {
      if (!this.scene) return;
      const preset = BIM.LIGHTING_PRESETS.find(p => p.id === presetId) || BIM.LIGHTING_PRESETS[0];
      this.scene.background = new THREE.Color(preset.sky);
      if (this.scene.fog) this.scene.fog.color = new THREE.Color(preset.sky);

      if (this.skyDome) {
        const u = this.skyDome.material.uniforms;
        if (presetId === 'night') {
          u.topColor.value.set('#080d1a');
          u.bottomColor.value.set('#1e293b');
        } else if (presetId === 'sunset') {
          u.topColor.value.set('#5e7297');
          u.bottomColor.value.set('#f6caa0');
        } else {
          u.topColor.value.set('#7eb4ea');
          u.bottomColor.value.set('#edf4fc');
        }
      }

      if (this.extGround) {
        this.extGround.material.color = new THREE.Color(presetId === 'night' ? '#131823' : presetId === 'sunset' ? '#d4b89c' : '#d6dfe9');
      }

      // Balanced ArchViz lighting (prevents white-wall blowout and deepens shadow richness)
      this.ambientLight.intensity = presetId === 'night' ? 0.16 : 0.28;
      this.hemiLight.intensity = presetId === 'night' ? 0.32 : presetId === 'sunset' ? 0.85 : 0.96;
      this.sunLight.color = new THREE.Color(preset.sunColor);
      this.sunLight.intensity = presetId === 'night' ? 0.85 : presetId === 'sunset' ? 2.4 : 2.25;
      this.sunLight.position.set(...preset.sunPos);
      if (this.fillLight) {
        this.fillLight.intensity = presetId === 'night' ? 0.28 : 0.65;
      }
      this.renderer.toneMappingExposure = presetId === 'night' ? 1.15 : 1.0;
    },

    captureSnapshot() {
      if (!this.renderer) return null;
      const prevRatio = this.renderer.getPixelRatio();
      this.renderer.setPixelRatio(2);
      this.renderer.render(this.scene, this.camera);
      const url = this.renderer.domElement.toDataURL('image/png');
      this.renderer.setPixelRatio(prevRatio);
      return url;
    },

    rebuild() {
      if (!this.worldGroup) return;
      while (this.worldGroup.children.length > 0) {
        this.worldGroup.remove(this.worldGroup.children[0]);
      }
      this.selectableMeshes = [];
      this.gizmoMeshes = [];

      let baseElevation = 0;
      BIM.State.project.floors.forEach(floor => {
        const isActive = floor.id === BIM.State.activeFloorId;
        if (isActive) this.activeBaseElevation = baseElevation;
        const floorGroup = new THREE.Group();
        floorGroup.position.y = baseElevation;

        this.buildFloorSlab(floorGroup, floor);
        this.buildWallsAndOpenings(floorGroup, floor, isActive);
        this.buildFurniture(floorGroup, floor, isActive);

        this.worldGroup.add(floorGroup);
        baseElevation += floor.height || 2.8;
      });
    },

    buildFloorSlab(group, floor) {
      if (!floor.walls.length) return;
      const bounds = BIM.State.computeFloorBoundsAndArea(floor);
      const texSet = BIM.createFloorMaterialSet(floor.floorMaterial, 4, 4);
      const isMarble = floor.floorMaterial === 'marble_white';
      const mat = new THREE.MeshStandardMaterial({
        map: texSet.map,
        bumpMap: texSet.bumpMap,
        bumpScale: isMarble ? 0.005 : 0.015,
        roughness: isMarble ? 0.16 : floor.floorMaterial === 'concrete_loft' ? 0.78 : 0.48,
        metalness: isMarble ? 0.08 : 0.03,
        envMapIntensity: isMarble ? 1.35 : 0.75
      });

      let mesh;
      if (bounds.poly && bounds.poly.length >= 3) {
        const shape = new THREE.Shape();
        bounds.poly.forEach((p, idx) => {
          if (idx === 0) shape.moveTo(p.x, -p.y);
          else shape.lineTo(p.x, -p.y);
        });
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
        geo.rotateX(-Math.PI / 2);
        mesh = new THREE.Mesh(geo, mat);
        mesh.position.y = -0.06;
      } else {
        const w = Math.max(2, bounds.maxX - bounds.minX);
        const d = Math.max(2, bounds.maxY - bounds.minY);
        const geo = new THREE.BoxGeometry(w, 0.06, d);
        mesh = new THREE.Mesh(geo, mat);
        mesh.position.set((bounds.minX + bounds.maxX) / 2, -0.03, (bounds.minY + bounds.maxY) / 2);
      }
      mesh.receiveShadow = true;
      group.add(mesh);

      // Subtle interior warm bounce light inside the room
      const cx = (bounds.minX + bounds.maxX) / 2;
      const cz = (bounds.minY + bounds.maxY) / 2;
      const roomLight = new THREE.PointLight(
        BIM.State.lightingId === 'night' ? 0xffcb8b : 0xfff5e6,
        BIM.State.lightingId === 'night' ? 5.2 : 2.0,
        14,
        1.7
      );
      roomLight.position.set(cx, (floor.height || 2.8) - 0.35, cz);
      group.add(roomLight);

      if (BIM.State.showCeiling && floor.id === BIM.State.activeFloorId) {
        const cw = Math.max(2, bounds.maxX - bounds.minX + 0.2);
        const cd = Math.max(2, bounds.maxY - bounds.minY + 0.2);
        const ceil = new THREE.Mesh(
          new THREE.BoxGeometry(cw, 0.08, cd),
          new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9, transparent: true, opacity: 0.94 })
        );
        ceil.position.set(cx, floor.height + 0.04, cz);
        group.add(ceil);
      }
    },

    buildWallsAndOpenings(group, floor, isActive) {
      const wallBump = BIM.getWallBumpTexture();
      const baseboardMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.38, metalness: 0.02 });
      const capMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 });

      floor.walls.forEach(w => {
        const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
        if (len < 0.05) return;
        const thick = w.thickness || 0.15;
        const h = w.height || floor.height || 2.8;
        const angle = Math.atan2(w.y2 - w.y1, w.x2 - w.x1);
        const isSelected = isActive && BIM.State.selected && BIM.State.selected.type === 'wall' && BIM.State.selected.id === w.id;

        const wallGroup = new THREE.Group();
        wallGroup.position.set(w.x1, 0, w.y1);
        wallGroup.rotation.y = -angle;
        if (isActive) {
          wallGroup.userData = { bimType: 'wall', bimId: w.id };
          this.selectableMeshes.push(wallGroup);
        }

        const wallMat = new THREE.MeshStandardMaterial({
          color: isSelected ? '#93c5fd' : (w.color || '#f3f2ee'),
          bumpMap: wallBump,
          bumpScale: 0.006,
          roughness: 0.86,
          metalness: 0.01
        });

        const aoSkirtMat = new THREE.MeshBasicMaterial({ color: '#0f172a', transparent: true, opacity: 0.14, depthWrite: false });
        const addWallSegmentWithBaseboard = (sx, segLen) => {
          const seg = new THREE.Mesh(new THREE.BoxGeometry(segLen, h, thick), wallMat);
          seg.position.set(sx, h / 2, 0);
          seg.castShadow = true;
          seg.receiveShadow = true;
          wallGroup.add(seg);

          // Satin baseboard / skirting board (0.085m tall)
          const bb = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.085, thick + 0.018), baseboardMat);
          bb.position.set(sx, 0.0425, 0);
          bb.receiveShadow = true;
          wallGroup.add(bb);

          // Subtle Ambient Occlusion contact line along wall-floor seam
          const ao = new THREE.Mesh(new THREE.PlaneGeometry(segLen, thick + 0.085), aoSkirtMat);
          ao.rotation.x = -Math.PI / 2;
          ao.position.set(sx, 0.002, 0);
          wallGroup.add(ao);
        };

        // Top architectural trim strip along full wall
        const topCap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.01, 0.02, thick + 0.01), capMat);
        topCap.position.set(len / 2, h + 0.01, 0);
        wallGroup.add(topCap);

        const openings = floor.openings
          .filter(o => o.wallId === w.id)
          .map(o => {
            const center = o.t * len;
            const half = Math.min(o.width / 2, len * 0.45);
            return { ...o, start: Math.max(0.02, center - half), end: Math.min(len - 0.02, center + half) };
          })
          .sort((a, b) => a.start - b.start);

        let cursor = 0;
        openings.forEach(o => {
          if (o.start > cursor + 0.01) {
            const segLen = o.start - cursor;
            addWallSegmentWithBaseboard(cursor + segLen / 2, segLen);
          }

          const ow = Math.max(0.2, o.end - o.start);
          const ox = o.start + ow / 2;
          const oh = Math.min(o.height, h - 0.05);
          const sill = Math.max(0, o.sill || 0);

          if (sill > 0.02) {
            const sillMesh = new THREE.Mesh(new THREE.BoxGeometry(ow, sill, thick), wallMat);
            sillMesh.position.set(ox, sill / 2, 0);
            sillMesh.castShadow = true;
            sillMesh.receiveShadow = true;
            wallGroup.add(sillMesh);

            const bb = new THREE.Mesh(new THREE.BoxGeometry(ow, 0.085, thick + 0.018), baseboardMat);
            bb.position.set(ox, 0.0425, 0);
            wallGroup.add(bb);
          }

          const topH = h - (sill + oh);
          if (topH > 0.02) {
            const topMesh = new THREE.Mesh(new THREE.BoxGeometry(ow, topH, thick), wallMat);
            topMesh.position.set(ox, sill + oh + topH / 2, 0);
            topMesh.castShadow = true;
            topMesh.receiveShadow = true;
            wallGroup.add(topMesh);
          }

          const openingMesh = this.buildOpeningMesh(o, ow, oh, sill, thick, isActive);
          openingMesh.position.set(ox, sill, 0);
          wallGroup.add(openingMesh);

          cursor = Math.max(cursor, o.end);
        });

        if (cursor < len - 0.01) {
          const segLen = len - cursor;
          addWallSegmentWithBaseboard(cursor + segLen / 2, segLen);
        }

        group.add(wallGroup);
      });
    },

    buildOpeningMesh(o, w, h, sill, wallThick, isActive) {
      const def = BIM.OPENING_TYPES.find(d => d.id === o.typeId) || BIM.OPENING_TYPES[0];
      const g = new THREE.Group();
      const frameThick = 0.055;
      const frameDepth = wallThick + 0.032;
      const frameMat = new THREE.MeshStandardMaterial({
        color: def.color || '#5c4033',
        roughness: def.glass ? 0.32 : 0.45,
        metalness: def.glass ? 0.35 : 0.05
      });

      const glassMat = THREE.MeshPhysicalMaterial
        ? new THREE.MeshPhysicalMaterial({
            color: '#d8f3ff',
            transparent: true,
            opacity: 0.34,
            roughness: 0.06,
            metalness: 0.05,
            reflectivity: 0.95,
            clearcoat: 1.0,
            envMapIntensity: 1.8
          })
        : new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.36, roughness: 0.08, metalness: 0.2 });

      // Frame jambs + outer architrave trim
      const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(frameThick, h, frameDepth), frameMat);
      leftJamb.position.set(-w / 2 + frameThick / 2, h / 2, 0);
      leftJamb.castShadow = true;
      const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(frameThick, h, frameDepth), frameMat);
      rightJamb.position.set(w / 2 - frameThick / 2, h / 2, 0);
      rightJamb.castShadow = true;
      const topJamb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, frameThick, frameDepth + 0.01), frameMat);
      topJamb.position.set(0, h - frameThick / 2, 0);
      g.add(leftJamb, rightJamb, topJamb);

      if (def.kind === 'door') {
        if (def.glass) {
          // Sliding double panel with center aluminum stile
          const pane = new THREE.Mesh(new THREE.BoxGeometry(w - frameThick * 2, h - frameThick, 0.02), glassMat);
          pane.position.set(0, (h - frameThick) / 2, 0);
          const centerStile = new THREE.Mesh(new THREE.BoxGeometry(0.045, h - frameThick, 0.05), frameMat);
          centerStile.position.set(0, (h - frameThick) / 2, 0);
          g.add(pane, centerStile);
        } else {
          const leafPivot = new THREE.Group();
          leafPivot.position.set(-w / 2 + frameThick, 0, 0);
          leafPivot.rotation.y = o.flip ? -0.38 : 0.38;
          const leafW = w - frameThick * 2;
          const leafH = h - frameThick;
          const doorWoodMat = new THREE.MeshStandardMaterial({ color: '#9c6b43', roughness: 0.42, metalness: 0.02 });
          const doorInsetMat = new THREE.MeshStandardMaterial({ color: '#875935', roughness: 0.48 });

          const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.042), doorWoodMat);
          leaf.position.set(leafW / 2, leafH / 2, 0);
          leaf.castShadow = true;
          leaf.receiveShadow = true;
          // Recessed architectural door panel
          const insetTop = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.66, leafH * 0.36, 0.048), doorInsetMat);
          insetTop.position.set(leafW / 2, leafH * 0.68, 0);
          const insetBot = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.66, leafH * 0.32, 0.048), doorInsetMat);
          insetBot.position.set(leafW / 2, leafH * 0.24, 0);

          const brassMat = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.88, roughness: 0.2 });
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.024, 0.095), brassMat);
          handle.position.set(leafW - 0.1, 0.98, 0);
          const escutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.056, 12), brassMat);
          escutcheon.rotation.x = Math.PI / 2;
          escutcheon.position.set(leafW - 0.07, 0.98, 0);
          leafPivot.add(leaf, insetTop, insetBot, handle, escutcheon);
          g.add(leafPivot);
        }
      } else {
        // Window inner sill ledge + glass + mullions
        const botJamb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.04, frameDepth + 0.06), frameMat);
        botJamb.position.set(0, 0.02, 0);
        botJamb.castShadow = true;
        botJamb.receiveShadow = true;

        const glass = new THREE.Mesh(new THREE.BoxGeometry(w - frameThick * 2, h - frameThick * 2, 0.015), glassMat);
        glass.position.set(0, h / 2, 0);

        const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.032, h - frameThick * 2, 0.045), frameMat);
        mullionV.position.set(0, h / 2, 0);
        const mullionH = new THREE.Mesh(new THREE.BoxGeometry(w - frameThick * 2, 0.026, 0.045), frameMat);
        mullionH.position.set(0, h * 0.62, 0);
        g.add(botJamb, glass, mullionV, mullionH);
      }

      if (isActive) {
        g.userData = { bimType: 'opening', bimId: o.id };
        this.selectableMeshes.push(g);
      }
      return g;
    },

    buildFurniture(group, floor, isActive) {
      if (!this.gltfCache) this.gltfCache = new Map();
      if (!this.gltfPending) this.gltfPending = new Map();
      const shadowTex = BIM.getSoftShadowTexture();
      floor.furniture.forEach(fu => {
        const def = BIM.FURNITURE_CATALOG.find(c => c.id === fu.catalogId) || { model: 'box' };
        const isExternal = !!(fu.phId || fu.modelUrl);
        const elev = Number(fu.y) || 0;
        const mesh = isExternal ? new THREE.Group() : this.createFurnitureModel(def.model, fu);
        mesh.position.set(fu.x, elev, fu.z);
        mesh.rotation.y = -(fu.rot || 0) * Math.PI / 180;

        if (isActive) {
          mesh.userData = { bimType: 'furniture', bimId: fu.id };
          this.selectableMeshes.push(mesh);
        }

        // Add to parent group BEFORE attachExternalModel so targetGroup.parent is valid when mounting synchronously from cache
        group.add(mesh);

        if (isExternal) {
          this.attachExternalModel(mesh, fu);
        }

        // Soft floor contact shadow (always at floor level in group, fades gently as object rises)
        if (def.model !== 'rug' && def.model !== 'rug_round' && def.model !== 'wall_art') {
          const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(fu.w * 1.28, fu.d * 1.28),
            new THREE.MeshBasicMaterial({
              map: shadowTex,
              transparent: true,
              depthWrite: false,
              opacity: Math.max(0.16, 0.72 - Math.abs(elev) * 0.22)
            })
          );
          shadowPlane.rotation.order = 'YXZ';
          shadowPlane.rotation.y = -(fu.rot || 0) * Math.PI / 180;
          shadowPlane.rotation.x = -Math.PI / 2;
          shadowPlane.position.set(fu.x, 0.003, fu.z);
          shadowPlane.userData.origW = fu.w;
          shadowPlane.userData.origD = fu.d;
          mesh.userData.shadowPlane = shadowPlane;
          group.add(shadowPlane);
        }

        const isSelected = isActive && BIM.State.selected && BIM.State.selected.type === 'furniture' && BIM.State.selected.id === fu.id;
        if (isSelected) {
          const box = new THREE.BoxHelper(mesh, 0x2d7aff);
          mesh.userData.selectionBox = box;
          group.add(box);

          const gizmo = this.createElevationGizmo(fu);
          gizmo.position.set(fu.x, elev, fu.z);
          this.gizmoMeshes.push(gizmo);
          group.add(gizmo);
        }
      });
    },

    createElevationGizmo(fu) {
      const g = new THREE.Group();
      g.userData = { bimType: 'elevate_gizmo', bimId: fu.id };
      const topY = Math.max(0.25, fu.h || 0.8);
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, depthTest: false, transparent: true, opacity: 0.95 });
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.95 });

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 10), arrowMat);
      stem.position.y = topY + 0.24;
      stem.renderOrder = 999;

      const coneUp = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 14), arrowMat);
      coneUp.position.y = topY + 0.46;
      coneUp.renderOrder = 999;

      const coneDown = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 14), ringMat);
      coneDown.rotation.x = Math.PI;
      coneDown.position.y = topY + 0.08;
      coneDown.renderOrder = 999;

      // Invisible wider hit cylinder for effortless mouse grabbing
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.52, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.y = topY + 0.27;

      g.add(stem, coneUp, coneDown, hitMesh);
      return g;
    },

    setLoaderStatus(text, level) {
      if (!this.container) return;
      let el = document.getElementById('hud-3d-loader-status');
      if (!el) {
        el = document.createElement('div');
        el.id = 'hud-3d-loader-status';
        el.style.cssText = 'position:absolute;bottom:14px;left:14px;z-index:12;padding:7px 12px;border-radius:8px;font-size:12px;max-width:440px;background:rgba(15,23,42,0.9);color:#f8fafc;border:1px solid rgba(255,255,255,0.16);backdrop-filter:blur(6px);pointer-events:auto;';
        this.container.parentElement.appendChild(el);
      }
      if (!text) {
        el.classList.add('hidden');
        return;
      }
      el.classList.remove('hidden');
      el.style.borderColor = level === 'error' ? '#ef4444' : level === 'ok' ? '#22c55e' : '#3b82f6';
      el.textContent = text;
      clearTimeout(this._statusTimer);
      if (level === 'ok') {
        this._statusTimer = setTimeout(() => el.classList.add('hidden'), 3500);
      }
    },

    async attachExternalModel(targetGroup, fu) {
      if (!this.gltfFailedSet) this.gltfFailedSet = new Set();

      // Always render a solid, detailed 3D preview immediately (never an ugly wireframe cube!)
      const fallbackKind = guessFallbackModel(fu.name || '');
      const previewMesh = this.createFurnitureModel(fallbackKind, {
        ...fu,
        w: fu.w || 0.9,
        d: fu.d || 0.9,
        h: fu.h || 0.85,
        color: fu.color || '#8d7b68'
      });
      targetGroup.add(previewMesh);

      const cacheKey = fu.phId || fu.modelUrl || fu.catalogId;
      if (typeof THREE.GLTFLoader === 'undefined' || this.gltfFailedSet.has(cacheKey)) {
        return;
      }

      const mountModel = (protoScene) => {
        if (!targetGroup.parent) return;
        const clone = protoScene.clone(true);
        const box = new THREE.Box3().setFromObject(clone);
        if (box.isEmpty()) return;

        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        // Normalize to meters if model is exported in cm/mm or tiny units
        let normScale = 1;
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 150) normScale = 0.001;
        else if (maxDim > 15) normScale = 0.01;
        else if (maxDim > 0 && maxDim < 0.12) normScale = 0.8 / maxDim;

        const realW = Math.max(0.1, Math.round(size.x * normScale * 100) / 100);
        const realD = Math.max(0.1, Math.round(size.z * normScale * 100) / 100);
        const realH = Math.max(0.05, Math.round(size.y * normScale * 100) / 100);

        // Sync real bounding dimensions back to 2D footprint on first load if still default 1x1x1
        if (!fu._dimsSynced && Math.abs(fu.w - 1.0) < 0.01 && Math.abs(fu.d - 1.0) < 0.01 && Math.abs(fu.h - 1.0) < 0.01) {
          fu.w = realW;
          fu.d = realD;
          fu.h = realH;
          fu.baseW = realW;
          fu.baseD = realD;
          fu.baseH = realH;
          fu._dimsSynced = true;
          BIM.Canvas2D.render();
          if (BIM.UI) {
            BIM.UI.renderOutliner();
            if (BIM.State.selected && BIM.State.selected.type === 'furniture' && BIM.State.selected.id === fu.id) {
              BIM.UI.renderInspector();
            }
          }
        } else if (!fu.baseW || !fu.baseD || !fu.baseH) {
          fu.baseW = realW;
          fu.baseD = realD;
          fu.baseH = realH;
        }

        // Scale external GLB/GLTF mesh to match user-configured (fu.w, fu.h, fu.d)
        const sx = size.x > 0.0001 ? fu.w / size.x : normScale;
        const sy = size.y > 0.0001 ? fu.h / size.y : normScale;
        const sz = size.z > 0.0001 ? fu.d / size.z : normScale;

        clone.scale.set(sx, sy, sz);
        clone.position.set(-center.x * sx, -box.min.y * sy, -center.z * sz);
        clone.traverse(ch => {
          if (ch.isMesh) {
            ch.castShadow = true;
            ch.receiveShadow = true;
          }
        });

        targetGroup.remove(previewMesh);
        targetGroup.add(clone);
        if (targetGroup.userData.shadowPlane && targetGroup.userData.shadowPlane.userData.origW) {
          const sp = targetGroup.userData.shadowPlane;
          sp.scale.set(fu.w / sp.userData.origW, fu.d / sp.userData.origD, 1);
        }
        if (targetGroup.userData.selectionBox) {
          targetGroup.userData.selectionBox.update();
        }
      };

      const fetchWithTimeout = async (url, ms) => {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), ms || 15000) : null;
        try {
          const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res;
        } finally {
          if (timer) clearTimeout(timer);
        }
      };

      const handleLoadFail = (errMsg) => {
        this.gltfFailedSet.add(cacheKey);
        console.warn('External 3D model fallback:', cacheKey, errMsg);
        const isFile = location.protocol === 'file:';
        const isLocal = BIM.PolyHaven && BIM.PolyHaven.isLocalServer();
        const hint = isFile
          ? 'เปิดไฟล์แบบ file:// ทำให้ติด CORS — กรุณาปิดแล้วเปิดผ่าน open-studio.bat (http://localhost:8765/)'
          : (isLocal && !BIM.PolyHaven._proxyReady)
            ? 'เซิร์ฟเวอร์เก่าไม่มี /proxy — ปิดหน้าต่าง CMD เดิมแล้วเปิด open-studio.bat ใหม่'
            : errMsg;
        this.setLoaderStatus(`⚠️ โหลดโมเดล "${fu.name}" ไม่สำเร็จ (${hint})`, 'error');
      };

      try {
        if (this.gltfCache.has(cacheKey)) {
          mountModel(this.gltfCache.get(cacheKey));
          return;
        }

        if (this.gltfPending.has(cacheKey)) {
          const proto = await this.gltfPending.get(cacheKey);
          if (proto) mountModel(proto);
          return;
        }

        // 1. Local uploaded GLB ArrayBuffer (works offline & on file://)
        if (BIM.LocalGLBCache && BIM.LocalGLBCache.has(fu.catalogId)) {
          const buf = BIM.LocalGLBCache.get(fu.catalogId);
          const loader = new THREE.GLTFLoader();
          loader.parse(buf, '', gltf => {
            this.gltfCache.set(cacheKey, gltf.scene);
            mountModel(gltf.scene);
          }, err => handleLoadFail(err && err.message ? err.message : 'GLB parse failed'));
          return;
        }

        this.setLoaderStatus(`⏳ กำลังดาวน์โหลดโมเดล 3D: ${fu.name}...`, 'info');

        const loadPromise = (async () => {
          if (BIM.PolyHaven) await BIM.PolyHaven.checkLocalProxy();

          let modelUrl = fu.modelUrl;
          let includeMap = {};
          if (fu.phId) {
            const info = await BIM.PolyHaven.resolveModelInfo(fu.phId);
            modelUrl = info.url;
            includeMap = info.include || {};
          }
          if (!modelUrl) throw new Error('No model URL');

          const wrap = u => (BIM.PolyHaven ? BIM.PolyHaven.wrapProxy(u) : u);
          const loader = new THREE.GLTFLoader();
          loader.setCrossOrigin('anonymous');

          if (/\.glb(\?|$)/i.test(modelUrl)) {
            const res = await fetchWithTimeout(wrap(modelUrl), 18000);
            const buf = await res.arrayBuffer();
            return await new Promise((resolve, reject) => {
              loader.parse(buf, '', gltf => resolve(gltf.scene), reject);
            });
          } else {
            const res = await fetchWithTimeout(wrap(modelUrl), 15000);
            const gltfJson = await res.json();
            const resolveAssetUri = (uri) => {
              if (!uri || /^data:|^blob:/i.test(uri)) return uri;
              const clean = uri.replace(/^\.\//, '');
              if (includeMap[uri]) return wrap(includeMap[uri]);
              if (includeMap[clean]) return wrap(includeMap[clean]);
              try {
                return wrap(new URL(uri, modelUrl).href);
              } catch (e) {
                return wrap(uri);
              }
            };
            if (Array.isArray(gltfJson.buffers)) {
              gltfJson.buffers.forEach(b => { if (b.uri) b.uri = resolveAssetUri(b.uri); });
            }
            if (Array.isArray(gltfJson.images)) {
              gltfJson.images.forEach(img => { if (img.uri) img.uri = resolveAssetUri(img.uri); });
            }
            return await new Promise((resolve, reject) => {
              loader.parse(JSON.stringify(gltfJson), '', gltf => resolve(gltf.scene), reject);
            });
          }
        })();

        this.gltfPending.set(cacheKey, loadPromise);
        try {
          const protoScene = await loadPromise;
          this.gltfCache.set(cacheKey, protoScene);
          mountModel(protoScene);
          this.setLoaderStatus(`✅ โหลดโมเดล "${fu.name}" สำเร็จ`, 'ok');
        } finally {
          this.gltfPending.delete(cacheKey);
        }
      } catch (e) {
        handleLoadFail(e && e.message ? e.message : 'Network/Timeout');
      }
    },

    createFurnitureModel(model, fu) {
      const g = new THREE.Group();
      const { w, d, h, color } = fu;
      const fabricBump = BIM.getFabricBumpTexture();
      const mainMat = new THREE.MeshStandardMaterial({ color: color || '#94a3b8', roughness: 0.62, metalness: 0.04 });
      const fabricMat = new THREE.MeshStandardMaterial({
        color: color || '#6b7280',
        bumpMap: fabricBump,
        bumpScale: 0.008,
        roughness: 0.88,
        metalness: 0.02
      });
      const oakWood = new THREE.MeshStandardMaterial({ color: '#a47148', roughness: 0.48, metalness: 0.02 });
      const darkWood = new THREE.MeshStandardMaterial({ color: '#463223', roughness: 0.45, metalness: 0.04 });
      const metalMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.78, roughness: 0.24 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.92, roughness: 0.12 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.42 });

      const addBox = (bw, bh, bd, x, y, z, mat) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat || mainMat);
        m.position.set(x, y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
        return m;
      };

      const addLeg = (rTop, rBot, lh, x, z, mat) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, lh, 10), mat || darkWood);
        leg.position.set(x, lh / 2, z);
        leg.castShadow = true;
        g.add(leg);
      };

      if (model === 'sofa' || model === 'sofa_l') {
        const legH = 0.11;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
          addLeg(0.026, 0.016, legH, sx * (w / 2 - 0.1), sz * (d / 2 - 0.12), oakWood);
        });
        addBox(w, 0.16, d * 0.84, 0, legH + 0.08, 0.03, fabricMat); // base frame
        // angled backrest
        const back = addBox(w, h * 0.56, 0.18, 0, h * 0.48, -d / 2 + 0.12, fabricMat);
        back.rotation.x = -0.1;
        // armrests
        addBox(0.15, h * 0.42, d * 0.84, -w / 2 + 0.075, legH + h * 0.24, 0.03, fabricMat);
        addBox(0.15, h * 0.42, d * 0.84, w / 2 - 0.075, legH + h * 0.24, 0.03, fabricMat);
        // 3 seat cushions
        const seatCols = 3;
        const cw = (w - 0.34) / seatCols;
        for (let i = 0; i < seatCols; i++) {
          const cx = -((w - 0.34) / 2) + cw / 2 + i * cw;
          addBox(cw - 0.02, 0.13, d * 0.62, cx, legH + 0.22, 0.06, fabricMat);
        }
        // Accent throw pillows
        const pMat1 = new THREE.MeshStandardMaterial({ color: '#e07a5f', bumpMap: fabricBump, bumpScale: 0.01, roughness: 0.9 });
        const pMat2 = new THREE.MeshStandardMaterial({ color: '#f2cc8f', bumpMap: fabricBump, bumpScale: 0.01, roughness: 0.9 });
        const p1 = addBox(0.36, 0.32, 0.12, -w * 0.32, legH + 0.42, -d * 0.18, pMat1);
        p1.rotation.set(-0.22, 0.25, 0.08);
        const p2 = addBox(0.34, 0.3, 0.12, w * 0.32, legH + 0.42, -d * 0.18, pMat2);
        p2.rotation.set(-0.22, -0.25, -0.06);

        if (model === 'sofa_l') {
          addBox(w * 0.38, 0.28, d * 0.56, w * 0.31, legH + 0.14, d * 0.22, fabricMat);
          addLeg(0.026, 0.016, legH, w * 0.46, d * 0.46, oakWood);
        }
      } else if (model === 'coffee_table') {
        const top = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.52, w * 0.52, 0.042, 28), mainMat);
        top.scale.set(1, 1, d / w);
        top.position.y = h - 0.021;
        top.castShadow = true; top.receiveShadow = true;
        g.add(top);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
          addLeg(0.022, 0.014, h - 0.04, sx * w * 0.28, sz * d * 0.26, darkWood);
        });
        // Decorative art books & ceramic mug
        addBox(0.24, 0.028, 0.18, -0.15, h + 0.014, 0.04, new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 }));
        addBox(0.21, 0.022, 0.15, -0.14, h + 0.039, 0.03, new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 }));
        const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.08, 12), whiteMat);
        mug.position.set(0.18, h + 0.04, -0.05);
        mug.castShadow = true;
        g.add(mug);
      } else if (model === 'tv_console') {
        addLeg(0.02, 0.015, 0.1, -w * 0.44, -d * 0.35, metalMat);
        addLeg(0.02, 0.015, 0.1, w * 0.44, -d * 0.35, metalMat);
        addLeg(0.02, 0.015, 0.1, -w * 0.44, d * 0.35, metalMat);
        addLeg(0.02, 0.015, 0.1, w * 0.44, d * 0.35, metalMat);
        addBox(w, 0.36, d, 0, 0.28, 0, mainMat);
        // Drawer fronts
        [-0.32, 0, 0.32].forEach(ox => {
          addBox(w * 0.29, 0.26, 0.02, ox * w, 0.28, d / 2 + 0.008, oakWood);
        });
        // TV bezel + glowing artwork display
        addBox(0.22, 0.14, 0.1, 0, 0.53, 0, metalMat);
        addBox(w * 0.8, 0.82, 0.035, 0, 0.99, 0, new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.6 }));
        const screenTex = BIM.getScreenArtworkTexture('tv');
        const screenFace = new THREE.Mesh(
          new THREE.PlaneGeometry(w * 0.76, 0.76),
          new THREE.MeshStandardMaterial({ map: screenTex, emissiveMap: screenTex, emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.12 })
        );
        screenFace.position.set(0, 0.99, 0.02);
        g.add(screenFace);
      } else if (model === 'bed') {
        addBox(w, 0.18, d, 0, 0.14, 0, darkWood);
        addBox(w, h, 0.11, 0, h / 2, -d / 2 + 0.055, new THREE.MeshStandardMaterial({ color: '#64748b', bumpMap: fabricBump, bumpScale: 0.01, roughness: 0.85 }));
        addBox(w * 0.94, 0.24, d * 0.9, 0, 0.34, 0.04, whiteMat);
        const duvetMat = new THREE.MeshStandardMaterial({ color: color, bumpMap: fabricBump, bumpScale: 0.01, roughness: 0.88 });
        addBox(w * 0.97, 0.09, d * 0.58, 0, 0.47, d * 0.16, duvetMat);
        // Plump pillows + throw cushions
        addBox(w * 0.36, 0.11, 0.38, -w * 0.23, 0.51, -d / 2 + 0.34, whiteMat);
        addBox(w * 0.36, 0.11, 0.38, w * 0.23, 0.51, -d / 2 + 0.34, whiteMat);
        addBox(w * 0.24, 0.12, 0.16, -w * 0.22, 0.54, -d / 2 + 0.54, new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.85 }));
        addBox(w * 0.24, 0.12, 0.16, w * 0.22, 0.54, -d / 2 + 0.54, new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.85 }));
      } else if (model === 'desk') {
        addBox(w, 0.038, d, 0, h - 0.019, 0, mainMat);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
          addBox(0.04, h - 0.038, 0.04, sx * (w / 2 - 0.07), (h - 0.038) / 2, sz * (d / 2 - 0.07), metalMat);
        });
        // Ultrawide monitor with glowing UI screen + keyboard
        addBox(0.14, 0.12, 0.08, 0, h + 0.06, -d * 0.22, metalMat);
        addBox(0.76, 0.43, 0.025, 0, h + 0.3, -d * 0.2, new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2 }));
        const monTex = BIM.getScreenArtworkTexture('monitor');
        const monScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(0.72, 0.39),
          new THREE.MeshStandardMaterial({ map: monTex, emissiveMap: monTex, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.1 })
        );
        monScreen.position.set(0, h + 0.3, -d * 0.2 + 0.014);
        g.add(monScreen);
        addBox(0.38, 0.015, 0.14, 0, h + 0.008, 0.08, new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 }));
      } else if (model === 'chair') {
        addBox(w * 0.7, 0.07, d * 0.7, 0, 0.45, 0, fabricMat);
        addBox(w * 0.66, 0.52, 0.06, 0, 0.74, -d * 0.32, fabricMat);
        addLeg(0.03, 0.03, 0.42, 0, 0, chromeMat);
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5;
          const arm = addBox(0.04, 0.03, w * 0.45, Math.sin(a) * w * 0.2, 0.03, Math.cos(a) * w * 0.2, chromeMat);
          arm.rotation.y = a;
        }
      } else if (model === 'dining') {
        addBox(w, 0.045, d, 0, h - 0.022, 0, mainMat);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
          addLeg(0.03, 0.018, h - 0.04, sx * (w / 2 - 0.1), sz * (d / 2 - 0.1), darkWood);
        });
        // Ceramic vase centerpiece
        const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.22, 14), whiteMat);
        vase.position.set(0, h + 0.11, 0); vase.castShadow = true;
        g.add(vase);
        [[-0.38, -d / 2 - 0.18, 0], [0.38, -d / 2 - 0.18, 0], [-0.38, d / 2 + 0.18, Math.PI], [0.38, d / 2 + 0.18, Math.PI]].forEach(([cx, cz, rot]) => {
          const ch = new THREE.Group();
          ch.position.set(cx, 0, cz);
          ch.rotation.y = rot;
          const s = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), fabricMat);
          s.position.y = 0.44; s.castShadow = true;
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.05), darkWood);
          b.position.set(0, 0.67, -0.19); b.castShadow = true;
          [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].forEach(([lx, lz]) => {
            const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.43, 8), darkWood);
            cl.position.set(lx, 0.215, lz);
            ch.add(cl);
          });
          ch.add(s, b);
          g.add(ch);
        });
      } else if (model === 'kitchen') {
        addBox(w, h - 0.05, d, 0, (h - 0.05) / 2, 0, mainMat);
        addBox(w + 0.02, 0.05, d + 0.02, 0, h - 0.025, 0, new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.15, metalness: 0.08 }));
        addBox(0.58, 0.02, 0.42, -w * 0.25, h + 0.008, 0, chromeMat); // sink basin
        // Curved faucet
        const spout = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 8, 14, Math.PI), chromeMat);
        spout.position.set(-w * 0.25, h + 0.16, -0.14);
        spout.rotation.y = Math.PI / 2;
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.18, 10), chromeMat);
        neck.position.set(-w * 0.25, h + 0.09, -0.22);
        // Induction stove glass on right
        addBox(0.55, 0.012, 0.44, w * 0.22, h + 0.006, 0, new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.08, metalness: 0.2 }));
        g.add(spout, neck);
      } else if (model === 'lamp') {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, h - 0.3, 14), chromeMat);
        pole.position.y = (h - 0.3) / 2;
        pole.castShadow = true;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.035, 20), chromeMat);
        base.position.y = 0.0175;
        const shade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.24, 0.3, 20, 1, true),
          new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#f59e0b', emissiveIntensity: 0.75, side: THREE.DoubleSide, roughness: 0.7 })
        );
        shade.position.y = h - 0.17;
        const bulbLight = new THREE.PointLight(0xffcf87, BIM.State.lightingId === 'night' ? 4.5 : 1.6, 7, 2);
        bulbLight.position.y = h - 0.2;
        g.add(pole, base, shade, bulbLight);
      } else if (model === 'plant') {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.36, 18), whiteMat);
        pot.position.y = 0.18;
        pot.castShadow = true; pot.receiveShadow = true;
        const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 16), darkWood);
        soil.position.y = 0.35;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.55, 8), darkWood);
        trunk.position.y = 0.58;
        g.add(pot, soil, trunk);
        const greens = ['#2f855a', '#276749', '#38a169'];
        [[0, 0.78, 0, 0.22], [0.12, 0.92, 0.08, 0.17], [-0.13, 0.85, -0.06, 0.16], [0.04, 1.05, -0.08, 0.14]].forEach(([lx, ly, lz, r], idx) => {
          const leaf = new THREE.Mesh(
            new THREE.IcosahedronGeometry(r, 1),
            new THREE.MeshStandardMaterial({ color: greens[idx % greens.length], roughness: 0.72 })
          );
          leaf.position.set(lx, ly, lz);
          leaf.castShadow = true;
          g.add(leaf);
        });
      } else if (model === 'rug' || model === 'rug_round') {
        const rugMat = new THREE.MeshStandardMaterial({
          color: color,
          bumpMap: fabricBump,
          bumpScale: 0.015,
          roughness: 0.96
        });
        if (model === 'rug_round') {
          const disc = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.016, 36), rugMat);
          disc.position.y = 0.008;
          disc.receiveShadow = true;
          g.add(disc);
        } else {
          addBox(w, 0.016, d, 0, 0.008, 0, rugMat);
        }
      } else if (model === 'armchair') {
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => addLeg(0.025, 0.015, 0.14, sx * (w * 0.36), sz * (d * 0.36), oakWood));
        addBox(w, 0.14, d * 0.85, 0, 0.21, 0.03, fabricMat);
        const back = addBox(w * 0.86, h * 0.56, 0.16, 0, h * 0.52, -d * 0.34, fabricMat);
        back.rotation.x = -0.14;
        addBox(0.14, h * 0.38, d * 0.82, -w / 2 + 0.07, 0.38, 0.03, fabricMat);
        addBox(0.14, h * 0.38, d * 0.82, w / 2 - 0.07, 0.38, 0.03, fabricMat);
        addBox(w * 0.65, 0.12, d * 0.64, 0, 0.33, 0.06, fabricMat);
      } else if (model === 'ottoman') {
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => addLeg(0.022, 0.014, 0.12, sx * (w * 0.38), sz * (d * 0.36), oakWood));
        addBox(w, h - 0.12, d, 0, (h + 0.12) / 2, 0, fabricMat);
      } else if (model === 'coffee_glass') {
        const glassTop = new THREE.Mesh(
          new THREE.CylinderGeometry(w * 0.48, w * 0.48, 0.024, 32),
          new THREE.MeshPhysicalMaterial ? new THREE.MeshPhysicalMaterial({ color: '#cffafe', transparent: true, opacity: 0.42, roughness: 0.06, clearcoat: 1 }) : mainMat
        );
        glassTop.position.y = h - 0.012; glassTop.castShadow = true;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(w * 0.48, 0.015, 8, 36), chromeMat);
        rim.rotation.x = Math.PI / 2; rim.position.y = h - 0.012;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => addLeg(0.016, 0.016, h - 0.02, sx * w * 0.28, sz * d * 0.28, chromeMat));
        g.add(glassTop, rim);
      } else if (model === 'side_table') {
        const top = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.03, 24), mainMat);
        top.position.y = h - 0.015; top.castShadow = true;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, h - 0.04, 12), metalMat);
        stem.position.y = (h - 0.04) / 2;
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.32, w * 0.34, 0.025, 20), metalMat);
        foot.position.y = 0.0125;
        g.add(top, stem, foot);
      } else if (model === 'display_cabinet' || model === 'bookshelf') {
        addBox(w, 0.04, d, 0, 0.02, 0, darkWood);
        addBox(w, 0.04, d, 0, h - 0.02, 0, darkWood);
        addBox(0.035, h, d, -w / 2 + 0.018, h / 2, 0, darkWood);
        addBox(0.035, h, d, w / 2 - 0.018, h / 2, 0, darkWood);
        addBox(w, h, 0.02, 0, h / 2, -d / 2 + 0.01, mainMat);
        for (let i = 1; i <= 4; i++) {
          const sy = (h / 5) * i;
          addBox(w - 0.06, 0.025, d - 0.03, 0, sy, 0, oakWood);
          // Colorful books / decor on shelf
          if (model === 'bookshelf') {
            ['#ef4444', '#3b82f6', '#eab308', '#10b981'].forEach((bc, bi) => {
              addBox(0.035, 0.2, d * 0.55, -w * 0.28 + bi * 0.05 + (i % 2) * 0.25, sy + 0.11, 0, new THREE.MeshStandardMaterial({ color: bc, roughness: 0.7 }));
            });
          }
        }
        if (model === 'display_cabinet') {
          const glassDoor = new THREE.Mesh(
            new THREE.BoxGeometry(w - 0.06, h - 0.08, 0.015),
            new THREE.MeshStandardMaterial({ color: '#dbeafe', transparent: true, opacity: 0.25, roughness: 0.08 })
          );
          glassDoor.position.set(0, h / 2, d / 2 - 0.01);
          g.add(glassDoor);
        }
      } else if (model === 'fireplace') {
        addBox(w, h, d, 0, h / 2, 0, new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35 }));
        addBox(w + 0.08, 0.07, d + 0.06, 0, h - 0.035, 0, oakWood);
        addBox(w * 0.65, h * 0.58, d * 0.6, 0, h * 0.34, d * 0.22, new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 }));
        const fire = addBox(w * 0.48, 0.16, 0.08, 0, 0.22, d * 0.22, new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 1.4 }));
        const fireLight = new THREE.PointLight(0xff7b29, 2.2, 5, 2);
        fireLight.position.set(0, 0.35, d * 0.45);
        g.add(fire, fireLight);
      } else if (model === 'bunk_bed') {
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => addBox(0.06, h, 0.06, sx * (w / 2 - 0.03), h / 2, sz * (d / 2 - 0.03), metalMat));
        [0.32, 1.25].forEach(by => {
          addBox(w - 0.06, 0.16, d - 0.06, 0, by, 0, whiteMat);
          addBox(w - 0.04, 0.06, d * 0.55, 0, by + 0.1, d * 0.15, mainMat);
          addBox(w * 0.6, 0.1, 0.32, 0, by + 0.12, -d / 2 + 0.25, whiteMat);
        });
        addBox(0.35, h * 0.85, 0.04, w * 0.25, h * 0.45, d / 2, metalMat); // ladder
      } else if (model === 'nightstand') {
        addBox(w, h * 0.68, d, 0, h * 0.34, 0, mainMat);
        addBox(w * 0.88, 0.14, 0.02, 0, h * 0.5, d / 2 + 0.008, oakWood);
        addBox(w * 0.88, 0.14, 0.02, 0, h * 0.22, d / 2 + 0.008, oakWood);
        // Bedside table lamp
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.12, 14), chromeMat);
        base.position.set(0, h * 0.68 + 0.06, 0);
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.15, 16), new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#f59e0b', emissiveIntensity: 0.6 }));
        shade.position.set(0, h * 0.68 + 0.19, 0);
        g.add(base, shade);
      } else if (model === 'wardrobe' || model === 'wardrobe_glass') {
        addBox(w, h, d, 0, h / 2, 0, mainMat);
        const doorMat = model === 'wardrobe_glass'
          ? new THREE.MeshStandardMaterial({ color: '#1e293b', transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.4 })
          : new THREE.MeshStandardMaterial({ color: '#e6ccb2', roughness: 0.5 });
        addBox(w * 0.48, h - 0.08, 0.025, -w * 0.245, h / 2, d / 2 + 0.01, doorMat);
        addBox(w * 0.48, h - 0.08, 0.025, w * 0.245, h / 2, d / 2 + 0.01, doorMat);
        addBox(0.02, 0.28, 0.03, -0.04, h * 0.5, d / 2 + 0.025, chromeMat);
        addBox(0.02, 0.28, 0.03, 0.04, h * 0.5, d / 2 + 0.025, chromeMat);
      } else if (model === 'vanity_mirror') {
        addBox(w, 0.14, d, 0, 0.72, 0, mainMat);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => addLeg(0.02, 0.014, 0.68, sx * (w / 2 - 0.06), sz * (d / 2 - 0.06), oakWood));
        const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 28), new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.96, roughness: 0.05 }));
        mirror.rotation.x = Math.PI / 2;
        mirror.position.set(0, 1.12, -d / 2 + 0.05);
        g.add(mirror);
      } else if (model === 'crib') {
        addBox(w, 0.18, d, 0, 0.25, 0, whiteMat);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => addBox(0.04, h, 0.04, sx * (w / 2 - 0.02), h / 2, sz * (d / 2 - 0.02), mainMat));
        for (let z = -d / 2 + 0.12; z <= d / 2 - 0.12; z += 0.12) {
          addBox(0.018, h * 0.65, 0.018, -w / 2 + 0.02, h * 0.58, z, mainMat);
          addBox(0.018, h * 0.65, 0.018, w / 2 - 0.02, h * 0.58, z, mainMat);
        }
      } else if (model === 'dining_6' || model === 'dining_round') {
        if (model === 'dining_round') {
          const top = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.045, 32), mainMat);
          top.position.y = h - 0.022; top.castShadow = true;
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, h - 0.04, 16), darkWood);
          ped.position.y = (h - 0.04) / 2;
          g.add(top, ped);
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2;
            const ch = new THREE.Group();
            ch.position.set(Math.sin(a) * (w * 0.55), 0, Math.cos(a) * (w * 0.55));
            ch.rotation.y = a + Math.PI;
            const s = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.4), fabricMat); s.position.y = 0.44;
            const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.38, 0.05), darkWood); b.position.set(0, 0.65, -0.18);
            ch.add(s, b); g.add(ch);
          }
        } else {
          addBox(w, 0.045, d, 0, h - 0.022, 0, mainMat);
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => addLeg(0.03, 0.02, h - 0.04, sx * (w / 2 - 0.1), sz * (d / 2 - 0.1), darkWood));
          [-0.58, 0, 0.58].forEach(cx => {
            [-1, 1].forEach(side => {
              const ch = new THREE.Group();
              ch.position.set(cx, 0, side * (d / 2 + 0.18));
              ch.rotation.y = side > 0 ? Math.PI : 0;
              const s = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), fabricMat); s.position.y = 0.44;
              const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.05), darkWood); b.position.set(0, 0.67, -0.19);
              ch.add(s, b); g.add(ch);
            });
          });
        }
      } else if (model === 'kitchen_island' || model === 'bar_set') {
        addBox(w, h - 0.05, d, 0, (h - 0.05) / 2, 0, mainMat);
        addBox(w + 0.06, 0.05, d + 0.14, 0, h - 0.025, 0.04, whiteMat);
        if (model === 'bar_set') {
          [-w * 0.25, w * 0.25].forEach(sx => {
            const stool = new THREE.Group();
            stool.position.set(sx, 0, d * 0.68);
            const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16), darkWood);
            seat.position.y = 0.72;
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 10), metalMat);
            stem.position.y = 0.35;
            const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.02, 16), metalMat);
            base.position.y = 0.01;
            stool.add(seat, stem, base); g.add(stool);
          });
        }
      } else if (model === 'fridge' || model === 'oven_tower') {
        addBox(w, h, d, 0, h / 2, 0, mainMat);
        if (model === 'fridge') {
          addBox(0.02, h - 0.1, 0.02, 0, h / 2, d / 2 + 0.01, new THREE.MeshStandardMaterial({ color: '#1e293b' }));
          addBox(0.025, 0.45, 0.04, -0.06, h * 0.55, d / 2 + 0.025, chromeMat);
          addBox(0.025, 0.45, 0.04, 0.06, h * 0.55, d / 2 + 0.025, chromeMat);
        } else {
          addBox(w * 0.85, 0.48, 0.03, 0, h * 0.52, d / 2 + 0.01, new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15 }));
          addBox(w * 0.85, 0.32, 0.03, 0, h * 0.76, d / 2 + 0.01, new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15 }));
        }
      } else if (model === 'washer') {
        addBox(w, h, d, 0, h / 2, 0, whiteMat);
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.32, w * 0.32, 0.04, 24), new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.2 }));
        drum.rotation.x = Math.PI / 2; drum.position.set(0, h * 0.48, d / 2 + 0.01);
        g.add(drum);
      } else if (model === 'coffee_bar') {
        addBox(w, 0.85, d, 0, 0.425, 0, mainMat);
        addBox(0.32, 0.34, 0.28, -0.2, 1.02, 0, chromeMat); // espresso machine
        addBox(0.22, 0.22, 0.2, 0.22, 0.96, 0, darkWood);
      } else if (model === 'desk_l') {
        addBox(w, 0.04, 0.65, 0, h - 0.02, -d / 2 + 0.325, mainMat);
        addBox(0.65, 0.04, d, w / 2 - 0.325, h - 0.02, 0, mainMat);
        [[-w / 2 + 0.06, -d / 2 + 0.06], [w / 2 - 0.06, -d / 2 + 0.06], [w / 2 - 0.06, d / 2 - 0.06], [-w / 2 + 0.06, -d / 2 + 0.58]].forEach(([lx, lz]) => {
          addBox(0.045, h - 0.04, 0.045, lx, (h - 0.04) / 2, lz, metalMat);
        });
        const monTex = BIM.getScreenArtworkTexture('monitor');
        addBox(0.75, 0.42, 0.03, -0.2, h + 0.28, -d / 2 + 0.2, new THREE.MeshStandardMaterial({ map: monTex, emissiveMap: monTex, emissive: '#ffffff', emissiveIntensity: 0.4 }));
      } else if (model === 'piano') {
        addBox(w, h, d * 0.75, 0, h / 2, -d * 0.1, new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.18, metalness: 0.2 }));
        addBox(w * 0.92, 0.04, 0.2, 0, 0.71, d * 0.22, whiteMat); // keys
        addBox(0.75, 0.45, 0.34, 0, 0.225, d * 0.65, darkWood); // bench
      } else if (model === 'treadmill') {
        addBox(w, 0.12, d, 0, 0.06, 0, new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.7 }));
        addBox(0.06, h * 0.85, 0.08, -w / 2 + 0.06, h * 0.42, -d / 2 + 0.15, metalMat);
        addBox(0.06, h * 0.85, 0.08, w / 2 - 0.06, h * 0.42, -d / 2 + 0.15, metalMat);
        const consoleBox = addBox(w * 0.88, 0.22, 0.35, 0, h * 0.85, -d / 2 + 0.24, mainMat);
        consoleBox.rotation.x = -0.45;
      } else if (model === 'aquarium') {
        addBox(w, 0.75, d, 0, 0.375, 0, darkWood);
        const water = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.04, h - 0.78, d - 0.04),
          new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.35, transparent: true, opacity: 0.55, roughness: 0.08 })
        );
        water.position.set(0, 0.75 + (h - 0.78) / 2, 0);
        const aqLight = new THREE.PointLight(0x38bdf8, 1.8, 4, 2);
        aqLight.position.set(0, h - 0.1, 0);
        g.add(water, aqLight);
      } else if (model === 'toilet') {
        addBox(w * 0.88, 0.42, 0.22, 0, 0.62, -d / 2 + 0.12, whiteMat); // tank
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.45, w * 0.32, 0.4, 20), whiteMat);
        bowl.position.set(0, 0.2, 0.08); bowl.castShadow = true;
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.46, w * 0.46, 0.03, 20), whiteMat);
        lid.position.set(0, 0.41, 0.08);
        g.add(bowl, lid);
      } else if (model === 'vanity') {
        addBox(w, 0.78, d, 0, 0.39, 0, mainMat);
        addBox(w + 0.02, 0.04, d + 0.02, 0, 0.8, 0, whiteMat);
        addBox(0.48, 0.06, 0.34, 0, 0.84, 0, whiteMat); // basin
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.75, 0.03), new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.94, roughness: 0.05 }));
        mirror.position.set(0, 1.32, -d / 2 + 0.02);
        g.add(mirror);
      } else if (model === 'bathtub') {
        const tub = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), whiteMat);
        tub.position.y = h / 2; tub.castShadow = true; tub.receiveShadow = true;
        const inner = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.06, d - 0.16), new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.1 }));
        inner.position.y = h - 0.02;
        g.add(tub, inner);
      } else if (model === 'towel_rack') {
        addBox(0.035, h, 0.035, -w / 2 + 0.04, h / 2, 0, mainMat);
        addBox(0.035, h, 0.035, w / 2 - 0.04, h / 2, 0, mainMat);
        [0.45, 0.72, 0.98].forEach(ry => addBox(w - 0.06, 0.025, 0.025, 0, ry, 0, mainMat));
        addBox(w * 0.65, 0.25, 0.05, 0, 0.85, 0.02, whiteMat);
      } else if (model === 'arc_lamp') {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 24), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.3 }));
        base.position.set(0, 0.02, -d * 0.35);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, h - 0.2, 12), chromeMat);
        pole.position.set(0, (h - 0.2) / 2, -d * 0.35);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, d * 0.75, 12), chromeMat);
        arm.rotation.x = Math.PI / 2 - 0.25;
        arm.position.set(0, h - 0.22, 0);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#f59e0b', emissiveIntensity: 0.55, metalness: 0.4 }));
        dome.position.set(0, h - 0.36, d * 0.32);
        const light = new THREE.PointLight(0xffd28a, BIM.State.lightingId === 'night' ? 4.5 : 1.8, 7, 2);
        light.position.set(0, h - 0.42, d * 0.32);
        g.add(base, pole, arm, dome, light);
      } else if (model === 'plant_tall') {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.42, 18), whiteMat);
        pot.position.y = 0.21; pot.castShadow = true;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, h * 0.68, 8), darkWood);
        trunk.position.y = h * 0.42;
        g.add(pot, trunk);
        [[0, h * 0.65, 0, 0.26], [0.16, h * 0.78, 0.1, 0.22], [-0.15, h * 0.75, -0.08, 0.21], [0.06, h * 0.9, -0.06, 0.18]].forEach(([lx, ly, lz, r], i) => {
          const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#276749' : '#2f855a', roughness: 0.72 }));
          lf.position.set(lx, ly, lz); lf.castShadow = true;
          g.add(lf);
        });
      } else if (model === 'wall_art') {
        addBox(w, h, 0.04, 0, 1.5, 0, darkWood);
        const artTex = BIM.getScreenArtworkTexture('tv');
        const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.5 }));
        canvas.position.set(0, 1.5, 0.022);
        g.add(canvas);
      } else if (model === 'shower') {
        addBox(w, 0.06, d, 0, 0.03, 0, whiteMat);
        const glassMat = new THREE.MeshPhysicalMaterial
          ? new THREE.MeshPhysicalMaterial({ color: '#dbeafe', transparent: true, opacity: 0.3, roughness: 0.05, clearcoat: 1 })
          : new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.32, roughness: 0.1 });
        addBox(w, h, 0.02, 0, h / 2, d / 2, glassMat);
        addBox(0.02, h, d, -w / 2, h / 2, 0, glassMat);
        addBox(w, 0.03, 0.03, 0, h, d / 2, chromeMat);
      } else {
        addBox(w, h, d, 0, h / 2, 0, mainMat);
      }

      return g;
    }
  };

  function guessFallbackModel(name) {
    const s = (name || '').toLowerCase();
    if (s.includes('sofa') || s.includes('couch')) return 'sofa';
    if (s.includes('armchair') || s.includes('lounge') || s.includes('barber')) return 'armchair';
    if (s.includes('chair') || s.includes('stool')) return 'chair';
    if (s.includes('ottoman') || s.includes('bench') || s.includes('pouf')) return 'ottoman';
    if (s.includes('coffee') || s.includes('side table')) return 'coffee_table';
    if (s.includes('table') || s.includes('desk')) return 'desk';
    if (s.includes('bed')) return 'bed';
    if (s.includes('lamp') || s.includes('light') || s.includes('lantern')) return 'lamp';
    if (s.includes('plant') || s.includes('fern') || s.includes('tree') || s.includes('pot') || s.includes('vase')) return 'plant';
    if (s.includes('shelf') || s.includes('bookcase')) return 'bookshelf';
    if (s.includes('cabinet') || s.includes('wardrobe') || s.includes('drawer') || s.includes('dresser')) return 'wardrobe';
    if (s.includes('tv') || s.includes('console')) return 'tv_console';
    if (s.includes('rug') || s.includes('carpet')) return 'rug';
    if (s.includes('toilet')) return 'toilet';
    if (s.includes('tub')) return 'bathtub';
    return 'side_table';
  }

  BIM.Viewport3D = Viewport3D;
})(window);
