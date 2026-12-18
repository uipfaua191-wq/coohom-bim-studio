(function (global) {
  const BIM = (global.BIM = global.BIM || {});

  BIM.OPENING_TYPES = [
    {
      id: 'door_single',
      kind: 'door',
      name: 'ประตูบานเดี่ยว',
      category: 'ประตู',
      icon: '🚪',
      width: 0.9,
      height: 2.1,
      sill: 0,
      price: 4500,
      color: '#8b5e3c',
      desc: '0.90 × 2.10 ม.'
    },
    {
      id: 'door_double',
      kind: 'door',
      name: 'ประตูบานคู่',
      category: 'ประตู',
      icon: '⛩️',
      width: 1.6,
      height: 2.15,
      sill: 0,
      price: 8900,
      color: '#734d30',
      desc: '1.60 × 2.15 ม.'
    },
    {
      id: 'door_sliding',
      kind: 'door',
      name: 'ประตูบานเลื่อนกระจก',
      category: 'ประตู',
      icon: '🪟',
      width: 2.0,
      height: 2.2,
      sill: 0,
      price: 12500,
      color: '#2b303a',
      glass: true,
      desc: '2.00 × 2.20 ม.'
    },
    {
      id: 'window_std',
      kind: 'window',
      name: 'หน้าต่างบานเปิด',
      category: 'หน้าต่าง',
      icon: '🪟',
      width: 1.2,
      height: 1.2,
      sill: 0.9,
      price: 3800,
      color: '#2c333f',
      glass: true,
      desc: '1.20 × 1.20 ม.'
    },
    {
      id: 'window_wide',
      kind: 'window',
      name: 'หน้าต่างบานกว้าง',
      category: 'หน้าต่าง',
      icon: '🖼️',
      width: 2.2,
      height: 1.4,
      sill: 0.8,
      price: 6800,
      color: '#232832',
      glass: true,
      desc: '2.20 × 1.40 ม.'
    },
    {
      id: 'window_tall',
      kind: 'window',
      name: 'หน้าต่างกระจกเต็มบาน',
      category: 'หน้าต่าง',
      icon: '🏙️',
      width: 1.8,
      height: 2.3,
      sill: 0.15,
      price: 9200,
      color: '#1d222b',
      glass: true,
      desc: '1.80 × 2.30 ม.'
    }
  ];

  BIM.FURNITURE_CATALOG = [
    // Living Room (13 items)
    { id: 'sofa_3', category: 'ห้องนั่งเล่น', name: 'โซฟา 3 ที่นั่ง', icon: '🛋️', w: 2.2, d: 0.92, h: 0.82, color: '#6b7280', price: 18900, model: 'sofa' },
    { id: 'sofa_l', category: 'ห้องนั่งเล่น', name: 'โซฟาเข้ามุม L-Shape', icon: '🛋️', w: 2.6, d: 1.65, h: 0.82, color: '#4b5563', price: 29500, model: 'sofa_l' },
    { id: 'sofa_2', category: 'ห้องนั่งเล่น', name: 'โซฟา 2 ที่นั่ง (Loveseat)', icon: '🛋️', w: 1.55, d: 0.88, h: 0.8, color: '#7c8b9e', price: 13900, model: 'sofa' },
    { id: 'armchair', category: 'ห้องนั่งเล่น', name: 'อาร์มแชร์พักผ่อน (Lounge)', icon: '🪑', w: 0.85, d: 0.85, h: 0.82, color: '#c27d5b', price: 8500, model: 'armchair' },
    { id: 'ottoman', category: 'ห้องนั่งเล่น', name: 'สตูลวางเท้า Ottoman', icon: '🛋️', w: 0.65, d: 0.55, h: 0.42, color: '#94a3b8', price: 3200, model: 'ottoman' },
    { id: 'coffee_table', category: 'ห้องนั่งเล่น', name: 'โต๊ะกลางวงรีไม้โอ๊ค', icon: '🪵', w: 1.15, d: 0.68, h: 0.42, color: '#b08968', price: 5400, model: 'coffee_table' },
    { id: 'coffee_glass', category: 'ห้องนั่งเล่น', name: 'โต๊ะกลางกระจกนิรภัย', icon: '🪟', w: 1.0, d: 1.0, h: 0.4, color: '#bae6fd', price: 6800, model: 'coffee_glass' },
    { id: 'side_table', category: 'ห้องนั่งเล่น', name: 'โต๊ะข้างโซฟากลม', icon: '⭕', w: 0.48, d: 0.48, h: 0.55, color: '#d4a373', price: 2400, model: 'side_table' },
    { id: 'tv_console', category: 'ห้องนั่งเล่น', name: 'ชั้นวางทีวี + จอ TV 65"', icon: '📺', w: 2.0, d: 0.45, h: 1.35, color: '#3b332b', price: 24900, model: 'tv_console' },
    { id: 'display_cabinet', category: 'ห้องนั่งเล่น', name: 'ตู้โชว์กระจกบานสูง', icon: '🗄️', w: 0.9, d: 0.4, h: 1.95, color: '#463223', price: 12900, model: 'display_cabinet' },
    { id: 'rug_rect', category: 'ห้องนั่งเล่น', name: 'พรมปูพื้นโมเดิร์นผืนใหญ่', icon: '🧶', w: 2.6, d: 1.8, h: 0.02, color: '#cbd5e1', price: 3200, model: 'rug' },
    { id: 'rug_round', category: 'ห้องนั่งเล่น', name: 'พรมวงกลมถักทอ', icon: '🧶', w: 1.8, d: 1.8, h: 0.02, color: '#e2dcd3', price: 2800, model: 'rug_round' },
    { id: 'fireplace', category: 'ห้องนั่งเล่น', name: 'เตาผิงไฟฟ้าตกแต่ง', icon: '🔥', w: 1.35, d: 0.38, h: 1.05, color: '#334155', price: 18500, model: 'fireplace' },

    // Bedroom (10 items)
    { id: 'bed_king', category: 'ห้องนอน', name: 'เตียงนอน King Size 6 ฟุต', icon: '🛏️', w: 2.0, d: 2.15, h: 1.05, color: '#e2e8f0', price: 26500, model: 'bed' },
    { id: 'bed_queen', category: 'ห้องนอน', name: 'เตียงนอน Queen Size 5 ฟุต', icon: '🛏️', w: 1.65, d: 2.1, h: 1.02, color: '#d8dee9', price: 21500, model: 'bed' },
    { id: 'bed_single', category: 'ห้องนอน', name: 'เตียงเดี่ยว 3.5 ฟุต', icon: '🛏️', w: 1.15, d: 2.05, h: 0.95, color: '#cbd5e1', price: 13500, model: 'bed' },
    { id: 'bed_bunk', category: 'ห้องนอน', name: 'เตียงสองชั้น (Bunk Bed)', icon: '🛏️', w: 1.15, d: 2.05, h: 1.75, color: '#94a3b8', price: 19800, model: 'bunk_bed' },
    { id: 'nightstand', category: 'ห้องนอน', name: 'โต๊ะข้างเตียง + โคมไฟ', icon: '🗄️', w: 0.5, d: 0.42, h: 0.78, color: '#8d6e63', price: 3400, model: 'nightstand' },
    { id: 'wardrobe', category: 'ห้องนอน', name: 'ตู้เสื้อผ้า 2 บาน', icon: '🚪', w: 1.6, d: 0.6, h: 2.2, color: '#d6ccc2', price: 16800, model: 'wardrobe' },
    { id: 'wardrobe_glass', category: 'ห้องนอน', name: 'ตู้เสื้อผ้าบานกระจก LED', icon: '✨', w: 2.0, d: 0.62, h: 2.3, color: '#334155', price: 28900, model: 'wardrobe_glass' },
    { id: 'vanity_mirror', category: 'ห้องนอน', name: 'โต๊ะเครื่องแป้ง + กระจกกลม', icon: '🪞', w: 1.05, d: 0.45, h: 1.42, color: '#e6ccb2', price: 9500, model: 'vanity_mirror' },
    { id: 'bed_bench', category: 'ห้องนอน', name: 'ม้านั่งปลายเตียงบุผ้า', icon: '🛋️', w: 1.3, d: 0.45, h: 0.45, color: '#9ca3af', price: 4800, model: 'ottoman' },
    { id: 'crib', category: 'ห้องนอน', name: 'เตียงเด็กอ่อนไม้บีช', icon: '👶', w: 0.75, d: 1.3, h: 0.9, color: '#e6ccb2', price: 7900, model: 'crib' },

    // Kitchen & Dining (10 items)
    { id: 'dining_set', category: 'ครัวและอาหาร', name: 'ชุดโต๊ะทานข้าว 4 ที่นั่ง', icon: '🍽️', w: 1.5, d: 0.95, h: 0.76, color: '#a47148', price: 15900, model: 'dining' },
    { id: 'dining_6', category: 'ครัวและอาหาร', name: 'ชุดโต๊ะทานข้าว 6 ที่นั่ง', icon: '🍽️', w: 2.0, d: 1.05, h: 0.76, color: '#7f5539', price: 23900, model: 'dining_6' },
    { id: 'dining_round', category: 'ครัวและอาหาร', name: 'โต๊ะทานข้าวกลม + เก้าอี้ 4 ตัว', icon: '⭕', w: 1.2, d: 1.2, h: 0.76, color: '#b08968', price: 14500, model: 'dining_round' },
    { id: 'kitchen_counter', category: 'ครัวและอาหาร', name: 'เคาน์เตอร์ครัว + ซิงค์ + เตา', icon: '🍳', w: 2.2, d: 0.65, h: 0.9, color: '#f1f5f9', price: 32000, model: 'kitchen' },
    { id: 'kitchen_island', category: 'ครัวและอาหาร', name: 'เคาน์เตอร์ Island กลางครัว', icon: '🏝️', w: 1.8, d: 0.9, h: 0.92, color: '#e2e8f0', price: 27500, model: 'kitchen_island' },
    { id: 'bar_counter', category: 'ครัวและอาหาร', name: 'เคาน์เตอร์บาร์ + สตูล 2 ตัว', icon: '🍸', w: 1.6, d: 0.55, h: 1.05, color: '#475569', price: 16500, model: 'bar_set' },
    { id: 'fridge', category: 'ครัวและอาหาร', name: 'ตู้เย็น 2 ประตู Side-by-Side', icon: '❄️', w: 0.9, d: 0.72, h: 1.8, color: '#94a3b8', price: 24500, model: 'fridge' },
    { id: 'oven_tower', category: 'ครัวและอาหาร', name: 'ตู้สูงเตาอบ & ไมโครเวฟ', icon: '♨️', w: 0.65, d: 0.62, h: 2.1, color: '#334155', price: 26000, model: 'oven_tower' },
    { id: 'washer', category: 'ครัวและอาหาร', name: 'เครื่องซักผ้าฝาหน้า', icon: '🫧', w: 0.6, d: 0.62, h: 0.85, color: '#f8fafc', price: 14900, model: 'washer' },
    { id: 'coffee_bar', category: 'ครัวและอาหาร', name: 'มุมชงกาแฟ + เครื่องเอสเพรสโซ', icon: '☕', w: 1.0, d: 0.5, h: 1.15, color: '#6b4f3a', price: 11200, model: 'coffee_bar' },

    // Office & Lifestyle (8 items)
    { id: 'desk_office', category: 'ห้องทำงาน', name: 'โต๊ะทำงาน + จอ Ultrawide', icon: '💻', w: 1.4, d: 0.7, h: 0.75, color: '#a98467', price: 8900, model: 'desk' },
    { id: 'desk_l', category: 'ห้องทำงาน', name: 'โต๊ะทำงานเข้ามุม L-Shape', icon: '🖥️', w: 1.75, d: 1.45, h: 0.75, color: '#475569', price: 14500, model: 'desk_l' },
    { id: 'chair_office', category: 'ห้องทำงาน', name: 'เก้าอี้ทำงาน Ergonomic', icon: '💺', w: 0.62, d: 0.62, h: 1.05, color: '#334155', price: 6500, model: 'chair' },
    { id: 'bookshelf', category: 'ห้องทำงาน', name: 'ชั้นวางหนังสือพร้อมของตกแต่ง', icon: '📚', w: 1.1, d: 0.36, h: 1.95, color: '#7f5539', price: 6800, model: 'bookshelf' },
    { id: 'piano_upright', category: 'ห้องทำงาน', name: 'เปียโนไฟฟ้า + ม้านั่ง', icon: '🎹', w: 1.4, d: 0.48, h: 0.88, color: '#1e293b', price: 28000, model: 'piano' },
    { id: 'treadmill', category: 'ห้องทำงาน', name: 'ลู่วิ่งออกกำลังกายไฟฟ้า', icon: '🏃', w: 0.82, d: 1.75, h: 1.35, color: '#1f2937', price: 22900, model: 'treadmill' },
    { id: 'aquarium', category: 'ห้องทำงาน', name: 'ตู้ปลาพร้อมฐานตู้ตกแต่ง', icon: '🐠', w: 1.2, d: 0.45, h: 1.35, color: '#38bdf8', price: 16500, model: 'aquarium' },
    { id: 'pillar', category: 'ห้องทำงาน', name: 'เสาโครงสร้าง (Column)', icon: '🏛️', w: 0.3, d: 0.3, h: 2.8, color: '#cbd5e1', price: 3500, model: 'pillar' },

    // Bathroom (5 items)
    { id: 'toilet', category: 'ห้องน้ำ', name: 'สุขภัณฑ์ชักโครกโมเดิร์น', icon: '🚽', w: 0.44, d: 0.7, h: 0.78, color: '#f8fafc', price: 6200, model: 'toilet' },
    { id: 'vanity_sink', category: 'ห้องน้ำ', name: 'อ่างล้างหน้า + ตู้ + กระจก', icon: '🚰', w: 0.85, d: 0.5, h: 1.65, color: '#e2e8f0', price: 9900, model: 'vanity' },
    { id: 'shower_box', category: 'ห้องน้ำ', name: 'ตู้อาบน้ำกระจกนิรภัย', icon: '🚿', w: 1.0, d: 1.0, h: 2.1, color: '#bae6fd', price: 14500, model: 'shower' },
    { id: 'bathtub', category: 'ห้องน้ำ', name: 'อ่างอาบน้ำลอยตัว (Freestanding)', icon: '🛁', w: 1.7, d: 0.8, h: 0.6, color: '#ffffff', price: 26500, model: 'bathtub' },
    { id: 'towel_rack', category: 'ห้องน้ำ', name: 'ชั้นวางผ้าเช็ดตัวไม้ไผ่', icon: '🧺', w: 0.65, d: 0.35, h: 1.05, color: '#d4a373', price: 1900, model: 'towel_rack' },

    // Decor & Lighting (6 items)
    { id: 'floor_lamp', category: 'ของตกแต่ง', name: 'โคมไฟตั้งพื้น (ส่องสว่างจริง)', icon: '💡', w: 0.42, d: 0.42, h: 1.65, color: '#eab308', price: 2900, model: 'lamp' },
    { id: 'arc_lamp', category: 'ของตกแต่ง', name: 'โคมไฟโค้งตั้งพื้น (Arc Lamp)', icon: '🏮', w: 0.5, d: 1.2, h: 2.05, color: '#d4af37', price: 4900, model: 'arc_lamp' },
    { id: 'plant_pot', category: 'ของตกแต่ง', name: 'ต้นไม้ในกระถางเซรามิก', icon: '🪴', w: 0.48, d: 0.48, h: 1.25, color: '#2f855a', price: 1450, model: 'plant' },
    { id: 'plant_tall', category: 'ของตกแต่ง', name: 'ต้นไทรใบสักสูงตกแต่งมุมห้อง', icon: '🌿', w: 0.58, d: 0.58, h: 1.85, color: '#276749', price: 2600, model: 'plant_tall' },
    { id: 'wall_art', category: 'ของตกแต่ง', name: 'กรอบรูปศิลปะโมเดิร์น', icon: '🖼️', w: 1.2, d: 0.08, h: 0.85, color: '#b45309', price: 2200, model: 'wall_art' },
    { id: 'shoe_rack', category: 'ของตกแต่ง', name: 'ตู้เก็บรองเท้าหน้าบ้าน', icon: '👞', w: 1.0, d: 0.36, h: 1.05, color: '#a98467', price: 4500, model: 'wardrobe' }
  ];

  BIM.LocalGLBCache = new Map();

  // Verified CORS-enabled Photorealistic .GLB Models (Works on both file:// and http://)
  BIM.GLB_DIRECT_CATALOG = [
    {
      id: 'glb_sheen_chair',
      name: 'เก้าอี้กำมะหยี่ (Sheen Chair 3D)',
      icon: '🪑',
      thumb: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/SheenChair/screenshot/screenshot_small.jpg',
      modelUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/SheenChair/glTF-Binary/SheenChair.glb',
      w: 0.72, d: 0.72, h: 0.85, color: '#be123c', price: 8900,
      categories: ['furniture', 'seating']
    },
    {
      id: 'glb_leather_sofa',
      name: 'โซฟาหนังและไม้ (Wood Leather Sofa)',
      icon: '🛋️',
      thumb: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/SheenWoodLeatherSofa/screenshot/screenshot_small.jpg',
      modelUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/SheenWoodLeatherSofa/glTF-Binary/SheenWoodLeatherSofa.glb',
      w: 2.1, d: 0.95, h: 0.82, color: '#78350f', price: 32900,
      categories: ['furniture', 'sofa']
    },
    {
      id: 'glb_tiffany_lamp',
      name: 'โคมไฟตั้งโต๊ะคริสตัล (Tiffany Lamp)',
      icon: '💡',
      thumb: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/IridescenceLamp/screenshot/screenshot_small.jpg',
      modelUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/IridescenceLamp/glTF-Binary/IridescenceLamp.glb',
      w: 0.45, d: 0.45, h: 0.65, color: '#eab308', price: 6500,
      categories: ['lighting', 'decor']
    },
    {
      id: 'glb_barn_lamp',
      name: 'โคมไฟทองแดงวินเทจ (Barn Lamp)',
      icon: '🏮',
      thumb: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/AnisotropyBarnLamp/screenshot/screenshot_small.jpg',
      modelUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/AnisotropyBarnLamp/glTF-Binary/AnisotropyBarnLamp.glb',
      w: 0.4, d: 0.4, h: 0.45, color: '#b45309', price: 4200,
      categories: ['lighting', 'decor']
    }
  ];

  function classifyOnlineModel(name, cats) {
    const s = ((name || '') + ' ' + (cats || []).join(' ')).toLowerCase();
    if (/(chair|sofa|couch|armchair|stool|bench|ottoman|pouf|seating|barber)/.test(s)) return '🪑 เก้าอี้ & โซฟา';
    if (/(table|desk|cabinet|commode|shelf|shelves|drawer|nightstand|console|wardrobe|bookcase|stand)/.test(s)) return '🪵 โต๊ะ & ตู้';
    if (/(lamp|lantern|light|chandelier|candle|sconce)/.test(s)) return '💡 โคมไฟ & แสง';
    if (/(plant|fern|tree|pot|vase|flower|succulent|potted|bush)/.test(s)) return '🪴 ต้นไม้ & แจกัน';
    return '🏺 ของตกแต่ง & อื่นๆ';
  }

  // Live CC0 3D Model Registry via Poly Haven Public API (CORS-enabled)
  BIM.PolyHaven = {
    cache: null,
    fileCache: new Map(),
    _proxyReady: null,

    isLocalServer() {
      return location.protocol.startsWith('http') && (location.hostname === 'localhost' || location.hostname === '127.0.0.1');
    },

    async checkLocalProxy() {
      if (!this.isLocalServer()) return false;
      if (this._proxyReady !== null) return this._proxyReady;
      try {
        const res = await fetch('/proxy-check', { cache: 'no-store' });
        this._proxyReady = res.ok;
      } catch (e) {
        this._proxyReady = false;
      }
      return this._proxyReady;
    },

    wrapProxy(url) {
      if (!url) return url;
      if (this._proxyReady && /^https?:\/\//i.test(url)) {
        return `/proxy?url=${encodeURIComponent(url)}`;
      }
      return url;
    },

    async fetchCatalog() {
      if (this.cache) return this.cache;
      await this.checkLocalProxy();
      const endpoint = this.wrapProxy('https://api.polyhaven.com/assets?t=models');
      const res = await fetch(endpoint);
      if (!res.ok) throw new Error('Poly Haven API error ' + res.status);
      const data = await res.json();
      const wantedCats = ['furniture', 'props', 'appliances', 'decor', 'indoor', 'seating', 'tables', 'lighting'];
      const list = BIM.GLB_DIRECT_CATALOG.map(m => ({
        ...m,
        uiGroup: classifyOnlineModel(m.name, m.categories)
      }));
      Object.keys(data).forEach(id => {
        const item = data[id];
        const cats = (item.categories || []).map(c => c.toLowerCase());
        const match = cats.some(c => wantedCats.includes(c));
        if (match) {
          const name = item.name || id.replace(/_/g, ' ');
          list.push({
            id: 'ph_' + id,
            phId: id,
            name,
            categories: item.categories || [],
            uiGroup: classifyOnlineModel(name, item.categories),
            thumb: `https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?width=256`,
            w: 1.0,
            d: 1.0,
            h: 1.0,
            color: '#94a3b8',
            price: 6500,
            isExternalGLTF: true
          });
        }
      });
      // Keep direct GLB models on top, then furniture, then rest
      list.sort((a, b) => {
        const ad = a.modelUrl ? 0 : 1;
        const bd = b.modelUrl ? 0 : 1;
        if (ad !== bd) return ad - bd;
        const af = a.categories.includes('furniture') ? 0 : 1;
        const bf = b.categories.includes('furniture') ? 0 : 1;
        return af - bf || a.name.localeCompare(b.name);
      });
      this.cache = list;
      return list;
    },

    async resolveModelInfo(phId) {
      if (this.fileCache.has(phId)) return this.fileCache.get(phId);
      await this.checkLocalProxy();
      const endpoint = this.wrapProxy(`https://api.polyhaven.com/files/${phId}`);
      const res = await fetch(endpoint);
      if (!res.ok) throw new Error('Files API error ' + res.status);
      const files = await res.json();

      // Prefer GLB if Poly Haven has it, otherwise 1k/2k glTF + include map
      const glbRes = files.glb && (files.glb['1k'] || files.glb['2k'] || Object.values(files.glb)[0]);
      if (glbRes && glbRes.glb && glbRes.glb.url) {
        const info = { url: glbRes.glb.url, include: {} };
        this.fileCache.set(phId, info);
        return info;
      }

      const gltfRes = files.gltf && (files.gltf['1k'] || files.gltf['2k'] || Object.values(files.gltf)[0]);
      const entry = gltfRes && gltfRes.gltf;
      if (!entry || !entry.url) throw new Error('No glTF URL available');
      const include = {};
      if (entry.include) {
        Object.keys(entry.include).forEach(relPath => {
          if (entry.include[relPath] && entry.include[relPath].url) {
            include[relPath] = entry.include[relPath].url;
          }
        });
      }
      const info = { url: entry.url, include };
      this.fileCache.set(phId, info);
      return info;
    },

    async resolveModelUrl(phId) {
      const info = await this.resolveModelInfo(phId);
      return info.url;
    }
  };

  BIM.FLOOR_MATERIALS = [
    { id: 'oak_wood', name: 'ไม้โอ๊คธรรมชาติ', color: '#c89b6e', pattern: 'wood', pricePerSqm: 950 },
    { id: 'herringbone', name: 'ปาร์เก้ก้างปลา', color: '#b58456', pattern: 'herringbone', pricePerSqm: 1450 },
    { id: 'marble_white', name: 'หินอ่อนขาวคาร์รารา', color: '#edeff2', pattern: 'marble', pricePerSqm: 1850 },
    { id: 'concrete_loft', name: 'ปูนเปลือยลอฟท์', color: '#9ca3af', pattern: 'concrete', pricePerSqm: 650 },
    { id: 'tile_dark', name: 'กระเบื้องเทาด้าน', color: '#64748b', pattern: 'tile', pricePerSqm: 780 },
    { id: 'walnut_wood', name: 'ไม้วอลนัทเข้ม', color: '#7c5338', pattern: 'wood', pricePerSqm: 1150 }
  ];

  BIM.WALL_MATERIALS = [
    { id: 'wall_white', name: 'ขาวนวล (Warm White)', color: '#f3f2ee', pricePerSqm: 180 },
    { id: 'wall_beige', name: 'เบจครีม (Sand Beige)', color: '#e6dccf', pricePerSqm: 190 },
    { id: 'wall_sage', name: 'เขียวพาสเทล (Sage)', color: '#cad8cc', pricePerSqm: 220 },
    { id: 'wall_slate', name: 'เทาโมเดิร์น (Slate)', color: '#9aa5b4', pricePerSqm: 210 },
    { id: 'wall_navy', name: 'น้ำเงินคราม (Accent)', color: '#3b4d6b', pricePerSqm: 240 },
    { id: 'wall_terracotta', name: 'อิฐอบอุ่น (Terracotta)', color: '#c97a63', pricePerSqm: 260 }
  ];

  BIM.LIGHTING_PRESETS = [
    {
      id: 'daylight',
      name: 'กลางวันสว่าง (Daylight)',
      desc: 'แสงธรรมชาติสดใส คมชัด เหมาะกับตรวจแบบ',
      sky: '#dbe7f5',
      ambient: 0.72,
      sunColor: '#fffaf0',
      sunIntensity: 1.15,
      sunPos: [8, 14, 9]
    },
    {
      id: 'sunset',
      name: 'แสงเย็นอบอุ่น (Golden Hour)',
      desc: 'โทนอุ่นนุ่มนวล เหมาะกับโชว์งานตกแต่งภายใน',
      sky: '#f3d5b5',
      ambient: 0.52,
      sunColor: '#ffbe7b',
      sunIntensity: 1.25,
      sunPos: [-11, 7, 10]
    },
    {
      id: 'night',
      name: 'กลางคืน (Cozy Night)',
      desc: 'บรรยากาศแสงไฟในห้อง อบอุ่นผ่อนคลาย',
      sky: '#111622',
      ambient: 0.28,
      sunColor: '#8aa8ff',
      sunIntensity: 0.45,
      sunPos: [6, 12, -8]
    }
  ];

  BIM.TEMPLATES = [
    {
      id: 'rect_room_2',
      name: 'Rectangle Room 2',
      desc: 'ห้องสี่เหลี่ยมผืนผ้ามาตรฐาน 6.0 × 4.5 ม. พร้อมเฟอร์นิเจอร์รับแขกและทำงาน (ตรงตามโปรเจกต์ตัวอย่าง)',
      meta: '27.0 ตร.ม. • 1 ห้อง • พร้อมตกแต่ง',
      data: {
        name: 'Rectangle Room 2',
        floors: [
          {
            id: 'f1',
            name: 'ชั้น 1',
            height: 2.8,
            wallThickness: 0.15,
            floorMaterial: 'oak_wood',
            roomName: 'ห้องนั่งเล่น & ทำงาน',
            walls: [
              { id: 'w1', x1: -3.0, y1: -2.25, x2: 3.0, y2: -2.25, thickness: 0.15, height: 2.8, color: '#f3f2ee' },
              { id: 'w2', x1: 3.0, y1: -2.25, x2: 3.0, y2: 2.25, thickness: 0.15, height: 2.8, color: '#e6dccf' },
              { id: 'w3', x1: 3.0, y1: 2.25, x2: -3.0, y2: 2.25, thickness: 0.15, height: 2.8, color: '#f3f2ee' },
              { id: 'w4', x1: -3.0, y1: 2.25, x2: -3.0, y2: -2.25, thickness: 0.15, height: 2.8, color: '#cad8cc' }
            ],
            openings: [
              { id: 'o1', wallId: 'w3', typeId: 'door_single', t: 0.22, width: 0.9, height: 2.1, sill: 0, flip: false },
              { id: 'o2', wallId: 'w1', typeId: 'window_wide', t: 0.5, width: 2.4, height: 1.4, sill: 0.8, flip: false },
              { id: 'o3', wallId: 'w2', typeId: 'window_std', t: 0.5, width: 1.2, height: 1.2, sill: 0.9, flip: false }
            ],
            furniture: [
              { id: 'fu1', catalogId: 'rug_rect', name: 'พรมปูพื้นโมเดิร์น', x: -0.4, z: -0.1, rot: 0, w: 2.4, d: 1.6, h: 0.02, color: '#d8dee9' },
              { id: 'fu2', catalogId: 'sofa_3', name: 'โซฟา 3 ที่นั่ง', x: -0.4, z: -1.35, rot: 0, w: 2.2, d: 0.92, h: 0.82, color: '#5c6675' },
              { id: 'fu3', catalogId: 'coffee_table', name: 'โต๊ะกลางห้องรับแขก', x: -0.4, z: -0.1, rot: 0, w: 1.1, d: 0.65, h: 0.42, color: '#b08968' },
              { id: 'fu4', catalogId: 'tv_console', name: 'ชั้นวางทีวี + จอ TV 65"', x: -0.4, z: 1.65, rot: 180, w: 2.0, d: 0.45, h: 1.35, color: '#3b332b' },
              { id: 'fu5', catalogId: 'plant_pot', name: 'ต้นไม้ตกแต่งในกระถาง', x: -2.35, z: -1.65, rot: 0, w: 0.48, d: 0.48, h: 1.25, color: '#2f855a' },
              { id: 'fu6', catalogId: 'floor_lamp', name: 'โคมไฟตั้งพื้น', x: 1.05, z: -1.65, rot: 0, w: 0.42, d: 0.42, h: 1.65, color: '#eab308' },
              { id: 'fu7', catalogId: 'desk_office', name: 'โต๊ะทำงาน + จอมอนิเตอร์', x: 2.15, z: 0.1, rot: 90, w: 1.4, d: 0.7, h: 0.75, color: '#a98467' },
              { id: 'fu8', catalogId: 'chair_office', name: 'เก้าอี้ทำงาน Ergonomic', x: 1.5, z: 0.1, rot: -90, w: 0.62, d: 0.62, h: 1.05, color: '#334155' }
            ]
          }
        ]
      }
    },
    {
      id: 'condo_1br',
      name: 'คอนโด 1 ห้องนอน (1-Bedroom Condo)',
      desc: 'แปลนคอนโด 8.0 × 5.5 ม. แบ่งโซนห้องนั่งเล่น ครัว ห้องนอน และห้องน้ำครบชุด',
      meta: '44.0 ตร.ม. • 4 โซน • พร้อมอยู่',
      data: {
        name: '1-Bedroom Modern Condo',
        floors: [
          {
            id: 'f1',
            name: 'ชั้น 1',
            height: 2.7,
            wallThickness: 0.15,
            floorMaterial: 'herringbone',
            roomName: 'คอนโด 1 ห้องนอน',
            walls: [
              { id: 'w1', x1: -4.0, y1: -2.75, x2: 4.0, y2: -2.75, thickness: 0.15, height: 2.7, color: '#f3f2ee' },
              { id: 'w2', x1: 4.0, y1: -2.75, x2: 4.0, y2: 2.75, thickness: 0.15, height: 2.7, color: '#f3f2ee' },
              { id: 'w3', x1: 4.0, y1: 2.75, x2: -4.0, y2: 2.75, thickness: 0.15, height: 2.7, color: '#f3f2ee' },
              { id: 'w4', x1: -4.0, y1: 2.75, x2: -4.0, y2: -2.75, thickness: 0.15, height: 2.7, color: '#e6dccf' },
              // partition wall between living & bedroom
              { id: 'w5', x1: 0.3, y1: -2.75, x2: 0.3, y2: 0.9, thickness: 0.12, height: 2.7, color: '#e6dccf' },
              { id: 'w6', x1: 0.3, y1: 0.9, x2: 4.0, y2: 0.9, thickness: 0.12, height: 2.7, color: '#cad8cc' }
            ],
            openings: [
              { id: 'o1', wallId: 'w3', typeId: 'door_single', t: 0.16, width: 0.9, height: 2.1, sill: 0, flip: false },
              { id: 'o2', wallId: 'w1', typeId: 'door_sliding', t: 0.28, width: 2.0, height: 2.2, sill: 0, flip: false },
              { id: 'o3', wallId: 'w1', typeId: 'window_wide', t: 0.77, width: 2.0, height: 1.4, sill: 0.8, flip: false },
              { id: 'o4', wallId: 'w5', typeId: 'door_single', t: 0.75, width: 0.85, height: 2.1, sill: 0, flip: true },
              { id: 'o5', wallId: 'w6', typeId: 'door_single', t: 0.3, width: 0.8, height: 2.1, sill: 0, flip: false }
            ],
            furniture: [
              { id: 'fu1', catalogId: 'sofa_l', name: 'โซฟาเข้ามุม L-Shape', x: -2.2, z: -0.9, rot: -90, w: 2.6, d: 1.65, h: 0.82, color: '#4b5563' },
              { id: 'fu2', catalogId: 'tv_console', name: 'ชั้นวางทีวี + จอ TV 65"', x: -0.1, z: -1.0, rot: 90, w: 2.0, d: 0.45, h: 1.35, color: '#3b332b' },
              { id: 'fu3', catalogId: 'kitchen_counter', name: 'เคาน์เตอร์ครัว + ซิงค์', x: -2.4, z: 2.25, rot: 180, w: 2.2, d: 0.65, h: 0.9, color: '#f1f5f9' },
              { id: 'fu4', catalogId: 'dining_set', name: 'ชุดโต๊ะทานข้าว 4 ที่นั่ง', x: -1.0, z: 1.0, rot: 0, w: 1.5, d: 0.95, h: 0.76, color: '#a47148' },
              { id: 'fu5', catalogId: 'bed_king', name: 'เตียงนอน King Size', x: 2.35, z: -1.4, rot: 0, w: 2.0, d: 2.15, h: 1.05, color: '#e2e8f0' },
              { id: 'fu6', catalogId: 'wardrobe', name: 'ตู้เสื้อผ้า 2 บาน', x: 3.55, z: -0.2, rot: 90, w: 1.6, d: 0.6, h: 2.2, color: '#d6ccc2' },
              { id: 'fu7', catalogId: 'toilet', name: 'สุขภัณฑ์ชักโครก', x: 2.3, z: 2.25, rot: 180, w: 0.44, d: 0.7, h: 0.78, color: '#f8fafc' },
              { id: 'fu8', catalogId: 'vanity_sink', name: 'อ่างล้างหน้าพร้อมตู้', x: 1.4, z: 2.35, rot: 180, w: 0.8, d: 0.5, h: 0.85, color: '#e2e8f0' },
              { id: 'fu9', catalogId: 'shower_box', name: 'ตู้อาบน้ำกระจก', x: 3.35, z: 2.1, rot: 0, w: 1.0, d: 1.0, h: 2.1, color: '#bae6fd' }
            ]
          }
        ]
      }
    },
    {
      id: 'l_shape_house',
      name: 'บ้านโมเดิร์นรูปตัว L (L-Shape Villa)',
      desc: 'แปลนอาคารรูปตัว L เหมาะสำหรับห้องนั่งเล่นเปิดโล่งเชื่อมต่อโซนทานข้าว',
      meta: '49.5 ตร.ม. • ผนัง 6 ด้าน • โมเดิร์น',
      data: {
        name: 'L-Shape Modern Villa',
        floors: [
          {
            id: 'f1',
            name: 'ชั้น 1',
            height: 3.0,
            wallThickness: 0.15,
            floorMaterial: 'marble_white',
            roomName: 'โถงรับแขก & ทานอาหาร',
            walls: [
              { id: 'w1', x1: -4.5, y1: -3.0, x2: 4.5, y2: -3.0, thickness: 0.15, height: 3.0, color: '#f3f2ee' },
              { id: 'w2', x1: 4.5, y1: -3.0, x2: 4.5, y2: 3.0, thickness: 0.15, height: 3.0, color: '#f3f2ee' },
              { id: 'w3', x1: 4.5, y1: 3.0, x2: 0.0, y2: 3.0, thickness: 0.15, height: 3.0, color: '#9aa5b4' },
              { id: 'w4', x1: 0.0, y1: 3.0, x2: 0.0, y2: 0.5, thickness: 0.15, height: 3.0, color: '#f3f2ee' },
              { id: 'w5', x1: 0.0, y1: 0.5, x2: -4.5, y2: 0.5, thickness: 0.15, height: 3.0, color: '#f3f2ee' },
              { id: 'w6', x1: -4.5, y1: 0.5, x2: -4.5, y2: -3.0, thickness: 0.15, height: 3.0, color: '#e6dccf' }
            ],
            openings: [
              { id: 'o1', wallId: 'w5', typeId: 'door_double', t: 0.5, width: 1.6, height: 2.2, sill: 0, flip: false },
              { id: 'o2', wallId: 'w1', typeId: 'window_tall', t: 0.25, width: 2.0, height: 2.3, sill: 0.15, flip: false },
              { id: 'o3', wallId: 'w1', typeId: 'window_tall', t: 0.72, width: 2.0, height: 2.3, sill: 0.15, flip: false },
              { id: 'o4', wallId: 'w4', typeId: 'door_sliding', t: 0.5, width: 1.8, height: 2.2, sill: 0, flip: false }
            ],
            furniture: [
              { id: 'fu1', catalogId: 'sofa_l', name: 'โซฟาเข้ามุม L-Shape', x: -2.2, z: -1.6, rot: 0, w: 2.6, d: 1.65, h: 0.82, color: '#6b7280' },
              { id: 'fu2', catalogId: 'coffee_table', name: 'โต๊ะกลางห้องรับแขก', x: -2.0, z: -0.45, rot: 0, w: 1.1, d: 0.65, h: 0.42, color: '#b08968' },
              { id: 'fu3', catalogId: 'dining_set', name: 'ชุดโต๊ะทานข้าว 4 ที่นั่ง', x: 2.2, z: 1.5, rot: 0, w: 1.5, d: 0.95, h: 0.76, color: '#a47148' },
              { id: 'fu4', catalogId: 'kitchen_counter', name: 'เคาน์เตอร์ครัว + ซิงค์', x: 2.3, z: -2.5, rot: 0, w: 2.4, d: 0.65, h: 0.9, color: '#f1f5f9' },
              { id: 'fu5', catalogId: 'fridge', name: 'ตู้เย็น 2 ประตู', x: 3.9, z: -2.4, rot: 0, w: 0.75, d: 0.72, h: 1.78, color: '#94a3b8' },
              { id: 'fu6', catalogId: 'plant_pot', name: 'ต้นไม้ตกแต่งในกระถาง', x: 0.55, z: 2.45, rot: 0, w: 0.48, d: 0.48, h: 1.25, color: '#2f855a' }
            ]
          }
        ]
      }
    },
    {
      id: 'blank',
      name: 'ห้องเปล่า (เริ่มวาดใหม่)',
      desc: 'พื้นที่ว่างเปล่าสำหรับวาดแปลนผนังด้วยตนเองตั้งแต่เริ่มต้น',
      meta: '0 ตร.ม. • กำหนดเองทั้งหมด',
      data: {
        name: 'โปรเจกต์ใหม่',
        floors: [
          {
            id: 'f1',
            name: 'ชั้น 1',
            height: 2.8,
            wallThickness: 0.15,
            floorMaterial: 'oak_wood',
            roomName: 'พื้นที่ออกแบบ',
            walls: [],
            openings: [],
            furniture: []
          }
        ]
      }
    }
  ];

  // Procedural PBR Canvas Texture Generators (Cached for performance & offline support)
  const _texCache = new Map();

  function makeCanvasTex(canvas, repeatX, repeatY, isSRGB) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (isSRGB) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  BIM.createFloorMaterialSet = function (materialId, repeatX = 4, repeatY = 4) {
    const key = `floor_${materialId}_${repeatX}_${repeatY}`;
    if (_texCache.has(key)) return _texCache.get(key);

    const matDef = BIM.FLOOR_MATERIALS.find(m => m.id === materialId) || BIM.FLOOR_MATERIALS[0];
    const size = 1024;
    const diffC = document.createElement('canvas');
    diffC.width = size; diffC.height = size;
    const dCtx = diffC.getContext('2d');

    const bumpC = document.createElement('canvas');
    bumpC.width = size; bumpC.height = size;
    const bCtx = bumpC.getContext('2d');

    dCtx.fillStyle = matDef.color;
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);

    if (matDef.pattern === 'wood' || matDef.pattern === 'herringbone') {
      const plankH = matDef.pattern === 'herringbone' ? 96 : 128;
      const cols = matDef.pattern === 'herringbone' ? 4 : 2;
      const plankW = size / cols;
      for (let row = 0; row * plankH < size; row++) {
        const y = row * plankH;
        const offset = (row % 2) * (plankW * 0.5);
        for (let col = -1; col <= cols; col++) {
          const x = col * plankW + offset;
          const toneShift = (((row * 7 + col * 13) % 7) - 3) * 5;
          dCtx.fillStyle = shadeColor(matDef.color, toneShift);
          dCtx.fillRect(x + 2, y + 2, plankW - 4, plankH - 4);

          bCtx.fillStyle = `rgb(${155 + toneShift * 2},${155 + toneShift * 2},${155 + toneShift * 2})`;
          bCtx.fillRect(x + 2, y + 2, plankW - 4, plankH - 4);

          // Organic wood grain fibers
          for (let g = 0; g < 18; g++) {
            const gy = y + 6 + (g * (plankH - 12)) / 18;
            const alpha = 0.04 + ((g * 17 + row * 5) % 6) * 0.015;
            dCtx.strokeStyle = `rgba(38, 18, 6, ${alpha})`;
            dCtx.lineWidth = 1 + (g % 2) * 0.6;
            dCtx.beginPath();
            dCtx.moveTo(x + 3, gy);
            dCtx.bezierCurveTo(
              x + plankW * 0.33, gy + Math.sin(g + row) * 5,
              x + plankW * 0.66, gy - Math.cos(g + col) * 5,
              x + plankW - 3, gy
            );
            dCtx.stroke();

            bCtx.strokeStyle = `rgba(210, 210, 210, ${alpha * 1.4})`;
            bCtx.lineWidth = 1;
            bCtx.beginPath();
            bCtx.moveTo(x + 3, gy);
            bCtx.lineTo(x + plankW - 3, gy);
            bCtx.stroke();
          }
          // Plank seams
          dCtx.fillStyle = 'rgba(20, 10, 4, 0.28)';
          dCtx.fillRect(x, y, plankW, 3);
          dCtx.fillRect(x, y, 3, plankH);
          bCtx.fillStyle = '#202020';
          bCtx.fillRect(x, y, plankW, 3);
          bCtx.fillRect(x, y, 3, plankH);
        }
      }
    } else if (matDef.pattern === 'marble') {
      // Soft cloudy stone base
      for (let i = 0; i < 40; i++) {
        const rx = (i * 197) % size;
        const ry = (i * 313) % size;
        const grad = dCtx.createRadialGradient(rx, ry, 10, rx, ry, 180);
        grad.addColorStop(0, 'rgba(210, 214, 222, 0.16)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        dCtx.fillStyle = grad;
        dCtx.fillRect(0, 0, size, size);
      }
      // Realistic marble veins
      for (let i = 0; i < 16; i++) {
        dCtx.strokeStyle = i % 3 === 0 ? 'rgba(110, 120, 136, 0.28)' : 'rgba(150, 160, 175, 0.16)';
        dCtx.lineWidth = i % 3 === 0 ? 2.6 : 1.2;
        dCtx.beginPath();
        const sx = (i * 89) % size;
        dCtx.moveTo(sx, 0);
        dCtx.bezierCurveTo(sx + 110, size * 0.3, sx - 90, size * 0.65, (sx + 180) % size, size);
        dCtx.stroke();
      }
      // Subtle tile joints (2x2 large format slab)
      dCtx.strokeStyle = 'rgba(100, 110, 125, 0.22)';
      dCtx.lineWidth = 3;
      bCtx.strokeStyle = '#303030';
      bCtx.lineWidth = 4;
      for (let p = 0; p <= size; p += 512) {
        dCtx.beginPath(); dCtx.moveTo(p, 0); dCtx.lineTo(p, size); dCtx.stroke();
        dCtx.beginPath(); dCtx.moveTo(0, p); dCtx.lineTo(size, p); dCtx.stroke();
        bCtx.beginPath(); bCtx.moveTo(p, 0); bCtx.lineTo(p, size); bCtx.stroke();
        bCtx.beginPath(); bCtx.moveTo(0, p); bCtx.lineTo(size, p); bCtx.stroke();
      }
    } else if (matDef.pattern === 'tile') {
      for (let y = 0; y < size; y += 256) {
        for (let x = 0; x < size; x += 256) {
          const shift = (((x + y) / 256) % 3 - 1) * 4;
          dCtx.fillStyle = shadeColor(matDef.color, shift);
          dCtx.fillRect(x + 3, y + 3, 250, 250);
          bCtx.fillStyle = '#c8c8c8';
          bCtx.fillRect(x + 3, y + 3, 250, 250);
        }
      }
      dCtx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      dCtx.lineWidth = 5;
      bCtx.strokeStyle = '#262626';
      bCtx.lineWidth = 6;
      for (let i = 0; i <= size; i += 256) {
        dCtx.beginPath(); dCtx.moveTo(i, 0); dCtx.lineTo(i, size); dCtx.stroke();
        dCtx.beginPath(); dCtx.moveTo(0, i); dCtx.lineTo(size, i); dCtx.stroke();
        bCtx.beginPath(); bCtx.moveTo(i, 0); bCtx.lineTo(i, size); bCtx.stroke();
        bCtx.beginPath(); bCtx.moveTo(0, i); bCtx.lineTo(size, i); bCtx.stroke();
      }
    } else if (matDef.pattern === 'concrete') {
      for (let i = 0; i < 3500; i++) {
        const px = (i * 173) % size;
        const py = (i * 293) % size;
        const r = 1 + (i % 5);
        dCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
        dCtx.fillRect(px, py, r, r);
        bCtx.fillStyle = i % 2 === 0 ? 'rgba(220,220,220,0.12)' : 'rgba(40,40,40,0.12)';
        bCtx.fillRect(px, py, r, r);
      }
    }

    const res = {
      map: makeCanvasTex(diffC, repeatX, repeatY, true),
      bumpMap: makeCanvasTex(bumpC, repeatX, repeatY, false)
    };
    _texCache.set(key, res);
    return res;
  };

  BIM.createFloorTexture = function (materialId, repeatX = 4, repeatY = 4) {
    return BIM.createFloorMaterialSet(materialId, repeatX, repeatY).map;
  };

  BIM.getWallBumpTexture = function () {
    if (_texCache.has('wall_bump')) return _texCache.get('wall_bump');
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect((i * 67) % 256, (i * 113) % 256, 2, 2);
    }
    const tex = makeCanvasTex(c, 6, 3, false);
    _texCache.set('wall_bump', tex);
    return tex;
  };

  BIM.getFabricBumpTexture = function () {
    if (_texCache.has('fabric_bump')) return _texCache.get('fabric_bump');
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 128; i += 4) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    const tex = makeCanvasTex(c, 6, 6, false);
    _texCache.set('fabric_bump', tex);
    return tex;
  };

  BIM.getSoftShadowTexture = function () {
    if (_texCache.has('soft_shadow')) return _texCache.get('soft_shadow');
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
    grad.addColorStop(0, 'rgba(10, 14, 22, 0.42)');
    grad.addColorStop(0.55, 'rgba(10, 14, 22, 0.16)');
    grad.addColorStop(1, 'rgba(10, 14, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    _texCache.set('soft_shadow', tex);
    return tex;
  };

  BIM.getScreenArtworkTexture = function (variant) {
    const key = 'screen_' + (variant || 'tv');
    if (_texCache.has(key)) return _texCache.get(key);
    const c = document.createElement('canvas');
    c.width = 512; c.height = 288;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 512, 288);
    if (variant === 'monitor') {
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.5, '#1e3a8a');
      grad.addColorStop(1, '#0f766e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 288);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(28, 24, 210, 240);
      ctx.fillRect(256, 24, 228, 140);
      ctx.fillStyle = 'rgba(96, 165, 250, 0.35)';
      ctx.fillRect(256, 178, 228, 86);
    } else {
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.45, '#be7c4d');
      grad.addColorStop(0.75, '#e8b88a');
      grad.addColorStop(1, '#2b3a4a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 288);
      // Artistic horizon & sun glow
      const sun = ctx.createRadialGradient(340, 130, 8, 340, 130, 120);
      sun.addColorStop(0, 'rgba(255, 244, 214, 0.95)');
      sun.addColorStop(1, 'rgba(255, 180, 100, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, 512, 288);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, 215);
      ctx.quadraticCurveTo(140, 170, 280, 210);
      ctx.quadraticCurveTo(400, 240, 512, 190);
      ctx.lineTo(512, 288);
      ctx.lineTo(0, 288);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    _texCache.set(key, tex);
    return tex;
  };

  function shadeColor(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.min(255, Math.max(0, (num >> 16) + percent));
    const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + percent));
    const b = Math.min(255, Math.max(0, (num & 0x0000ff) + percent));
    return `rgb(${r},${g},${b})`;
  }
})(window);
