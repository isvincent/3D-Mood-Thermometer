/**
 * Three.js 3D 溫馨客廳場景、幾何模型、多層次光源、動態電器與可互動人物模組
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class LivingRoomScene {
  constructor(container, displays, callbacks = {}) {
    this.container = container;
    this.displays = displays;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdbeafe);
    this.scene.fog = new THREE.FogExp2(0xdbeafe, 0.014);

    // 鏡頭設定
    this.camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      120
    );
    this.camera.position.set(6.4, 4.6, 7.6);

    // 渲染器設定
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // 軌道控制器（完整支援桌面滑鼠拖曳旋轉、滾輪縮放、手機單指旋轉與雙指縮放）
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1.35, -0.4);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 2.2;
    this.controls.maxDistance = 15.5;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI * 0.485; // 防止鏡頭穿入地板下方
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN
    };

    // 平滑鏡頭動畫目標
    this.cameraTween = null;

    // 互動偵測
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.interactiveObjects = [];
    this.hoveredInteractive = null;
    this.pointerDownPos = { x: 0, y: 0 };

    // 動態元件參照
    this.lights = {};
    this.outdoor = {};
    this.thermo3D = {};
    this.fanBlades = null;
    this.curtains = { left: null, right: null };
    this.robotVacuum = { group: null, vx: 0.55, vz: 0.38, radar: null, ledMat: null, homePos: new THREE.Vector3(4.3, 0.06, -3.5) };
    this.diffuser = { group: null, particles: [], ringMat: null };
    this.vinyl = { platter: null, arm: null, notes: [] };
    this.teaSteam = [];
    this.characters = { user: null, counselor: null, pet: null };
    this.bouncyPillows = [];

    this.clock = new THREE.Clock();

    this.buildProceduralTextures();
    this.buildLighting();
    this.buildArchitectureAndOutdoor();
    this.buildFurniture();
    this.buildWallThermometerAndTV();
    this.buildAppliances();
    this.buildCharactersAndPet();
    this.bindEvents();
    this.handleResize();
    if (container.clientWidth / Math.max(1, container.clientHeight) < 0.85) {
      this.camera.position.set(7.6, 5.4, 9.4);
    }
  }

  buildProceduralTextures() {
    // 溫潤橡木地板紋理
    const woodCanvas = document.createElement('canvas');
    woodCanvas.width = 512;
    woodCanvas.height = 512;
    const wctx = woodCanvas.getContext('2d');
    wctx.fillStyle = '#c89d74';
    wctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      wctx.fillStyle = y % 128 === 0 ? '#c3966c' : '#cea47c';
      wctx.fillRect(0, y, 512, 62);
      wctx.fillStyle = 'rgba(92, 58, 33, 0.18)';
      wctx.fillRect(0, y + 62, 512, 2);
      // 木板交錯接縫
      const offset = (y / 64) % 2 === 0 ? 120 : 280;
      wctx.fillRect(offset, y, 2, 64);
      // 細木紋線
      wctx.strokeStyle = 'rgba(110, 70, 40, 0.09)';
      wctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        wctx.beginPath();
        wctx.moveTo(0, y + 8 + i * 9);
        wctx.bezierCurveTo(170, y + 4 + i * 9, 340, y + 14 + i * 9, 512, y + 8 + i * 9);
        wctx.stroke();
      }
    }
    this.woodFloorTex = new THREE.CanvasTexture(woodCanvas);
    this.woodFloorTex.wrapS = THREE.RepeatWrapping;
    this.woodFloorTex.wrapT = THREE.RepeatWrapping;
    this.woodFloorTex.repeat.set(4, 4);
    this.woodFloorTex.colorSpace = THREE.SRGBColorSpace;

    // 編織溫暖地毯紋理
    const rugCanvas = document.createElement('canvas');
    rugCanvas.width = 256;
    rugCanvas.height = 256;
    const rctx = rugCanvas.getContext('2d');
    rctx.fillStyle = '#e7dfd3';
    rctx.fillRect(0, 0, 256, 256);
    rctx.strokeStyle = '#d5c7b4';
    rctx.lineWidth = 3;
    rctx.strokeRect(14, 14, 228, 228);
    rctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    rctx.lineWidth = 1;
    for (let i = 0; i < 256; i += 8) {
      rctx.beginPath();
      rctx.moveTo(i, 0);
      rctx.lineTo(i, 256);
      rctx.stroke();
    }
    this.rugTex = new THREE.CanvasTexture(rugCanvas);
    this.rugTex.colorSpace = THREE.SRGBColorSpace;

    // 牆面療癒插畫海報紋理
    const artCanvas = document.createElement('canvas');
    artCanvas.width = 256;
    artCanvas.height = 320;
    const actx = artCanvas.getContext('2d');
    actx.fillStyle = '#fef3c7';
    actx.fillRect(0, 0, 256, 320);
    actx.fillStyle = '#f59e0b';
    actx.beginPath();
    actx.arc(128, 120, 52, 0, Math.PI * 2);
    actx.fill();
    actx.fillStyle = '#0f766e';
    actx.beginPath();
    actx.moveTo(20, 260);
    actx.quadraticCurveTo(128, 175, 236, 260);
    actx.lineTo(236, 320);
    actx.lineTo(20, 320);
    actx.fill();
    actx.fillStyle = '#1e293b';
    actx.font = 'bold 22px "Microsoft JhengHei", sans-serif';
    actx.textAlign = 'center';
    actx.fillText('深呼吸・放慢腳步', 128, 294);
    this.posterTex = new THREE.CanvasTexture(artCanvas);
    this.posterTex.colorSpace = THREE.SRGBColorSpace;
  }

  buildLighting() {
    // 環境半球光
    this.lights.hemi = new THREE.HemisphereLight(0xfffbeb, 0x94a3b8, 0.72);
    this.scene.add(this.lights.hemi);

    // 窗外自然陽光／月光平行光
    this.lights.sun = new THREE.DirectionalLight(0xfff5e0, 1.35);
    this.lights.sun.position.set(-10, 9.5, 4.5);
    this.lights.sun.castShadow = true;
    this.lights.sun.shadow.mapSize.set(2048, 2048);
    this.lights.sun.shadow.camera.near = 1;
    this.lights.sun.shadow.camera.far = 28;
    this.lights.sun.shadow.camera.left = -8;
    this.lights.sun.shadow.camera.right = 8;
    this.lights.sun.shadow.camera.top = 8;
    this.lights.sun.shadow.camera.bottom = -8;
    this.lights.sun.shadow.bias = -0.0005;
    this.scene.add(this.lights.sun);

    // 客廳中央吊扇暖白主燈
    this.lights.ceiling = new THREE.PointLight(0xffedd5, 1.15, 16, 1.4);
    this.lights.ceiling.position.set(0, 3.85, 0);
    this.lights.ceiling.castShadow = true;
    this.scene.add(this.lights.ceiling);

    // 沙發角落溫馨閱讀立燈
    this.lights.floorLamp = new THREE.SpotLight(0xfde68a, 1.6, 9, Math.PI * 0.38, 0.55, 1.3);
    this.lights.floorLamp.position.set(-3.3, 2.15, 1.6);
    this.lights.floorLamp.target.position.set(-1.6, 0, 1.4);
    this.lights.floorLamp.castShadow = true;
    this.scene.add(this.lights.floorLamp);
    this.scene.add(this.lights.floorLamp.target);

    // 牆面心情溫度計環境背光
    this.lights.thermoGlow = new THREE.PointLight(0x10b981, 0.9, 5.5, 1.6);
    this.lights.thermoGlow.position.set(-3.0, 2.2, -4.0);
    this.scene.add(this.lights.thermoGlow);
  }

  registerInteractive(mesh, meta) {
    mesh.userData.interactive = meta;
    this.interactiveObjects.push(mesh);
  }

  buildArchitectureAndOutdoor() {
    const archGroup = new THREE.Group();

    // 地板 11m x 9m
    const floorGeo = new THREE.BoxGeometry(11.4, 0.2, 9.4);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.woodFloorTex,
      roughness: 0.62,
      metalness: 0.05
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -0.1, 0);
    floor.receiveShadow = true;
    archGroup.add(floor);

    // 後方電視與溫度計主牆（鼠尾草暖灰綠跳色牆）
    const backWallMat = new THREE.MeshStandardMaterial({ color: 0xdce5df, roughness: 0.88 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.4, 4.5, 0.25), backWallMat);
    backWall.position.set(0, 2.25, -4.6);
    backWall.receiveShadow = true;
    archGroup.add(backWall);

    // 木格柵裝飾背板（電視後方質感造型）
    const slatMat = new THREE.MeshStandardMaterial({ color: 0x9c7248, roughness: 0.55 });
    for (let i = 0; i < 16; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.3, 0.08), slatMat);
      slat.position.set(-1.35 + i * 0.18, 2.15, -4.44);
      slat.castShadow = true;
      archGroup.add(slat);
    }

    // 左側牆面（中間挖空作為大型觀景落地窗）
    const sideWallMat = new THREE.MeshStandardMaterial({ color: 0xf5f2eb, roughness: 0.85 });
    // 左牆下段窗台
    const sillWall = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.75, 9.4), sideWallMat);
    sillWall.position.set(-5.6, 0.375, 0);
    sillWall.receiveShadow = true;
    archGroup.add(sillWall);
    // 左牆上段眉樑
    const topWall = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.85, 9.4), sideWallMat);
    topWall.position.set(-5.6, 4.075, 0);
    archGroup.add(topWall);
    // 左牆前後柱
    const frontPillar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.9, 2.1), sideWallMat);
    frontPillar.position.set(-5.6, 2.2, 3.65);
    archGroup.add(frontPillar);
    const backPillar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.9, 2.1), sideWallMat);
    backPillar.position.set(-5.6, 2.2, -3.65);
    archGroup.add(backPillar);

    // 落地窗黑鐵窗框與清透玻璃
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      transmission: 0.65
    });
    const windowGlass = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.9), glassMat);
    windowGlass.rotation.y = Math.PI / 2;
    windowGlass.position.set(-5.58, 2.2, 0);
    archGroup.add(windowGlass);

    [-2.6, 0, 2.6].forEach((zPos) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.95, 0.08), frameMat);
      bar.position.set(-5.55, 2.2, zPos);
      archGroup.add(bar);
    });

    // 電動雙開柔和亞麻窗簾（可開合移動！）
    const curtainMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.9,
      side: THREE.DoubleSide
    });
    const curtainRail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 5.8, 12), frameMat);
    curtainRail.rotation.x = Math.PI / 2;
    curtainRail.position.set(-5.35, 3.72, 0);
    archGroup.add(curtainRail);

    const makeCurtainWing = (zCenter) => {
      const wing = new THREE.Group();
      for (let i = 0; i < 7; i++) {
        const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.55, 12), curtainMat);
        fold.scale.set(0.55, 1, 1.35);
        fold.position.set(0, 0, (i - 3) * 0.19);
        fold.castShadow = true;
        wing.add(fold);
      }
      wing.position.set(-5.34, 1.92, zCenter);
      this.registerInteractive(wing.children[3], {
        type: 'curtain',
        label: '電動採光窗簾（點擊開合）'
      });
      return wing;
    };
    this.curtains.left = makeCurtainWing(-2.15);
    this.curtains.right = makeCurtainWing(2.15);
    archGroup.add(this.curtains.left, this.curtains.right);

    // 右側矮半牆書架隔間（保留開放視角不擋鏡頭）
    const rightLowWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.3, 9.4), sideWallMat);
    rightLowWall.position.set(5.6, 0.65, 0);
    rightLowWall.receiveShadow = true;
    archGroup.add(rightLowWall);

    // 天花板木質裝飾橫樑（承載中央吊扇）
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.18, 0.6),
      new THREE.MeshStandardMaterial({ color: 0xa47551, roughness: 0.65 })
    );
    beam.position.set(0, 4.42, 0);
    archGroup.add(beam);

    // 踢腳板
    const baseboard = new THREE.Mesh(
      new THREE.BoxGeometry(11.3, 0.14, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })
    );
    baseboard.position.set(0, 0.07, -4.46);
    archGroup.add(baseboard);

    // 窗外庭院自然景觀（草地、療癒樹木、太陽／月亮與雲朵）
    const outdoorGroup = new THREE.Group();
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 30),
      new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.95 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(-14, -0.15, 0);
    outdoorGroup.add(lawn);

    const makeTree = (x, z, scale = 1) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18 * scale, 0.26 * scale, 1.8 * scale, 10),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
      );
      trunk.position.y = 0.9 * scale;
      const crown1 = new THREE.Mesh(
        new THREE.SphereGeometry(1.1 * scale, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 })
      );
      crown1.position.y = 2.2 * scale;
      const crown2 = new THREE.Mesh(
        new THREE.SphereGeometry(0.85 * scale, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.8 })
      );
      crown2.position.set(0.4 * scale, 2.8 * scale, 0.3 * scale);
      tree.add(trunk, crown1, crown2);
      tree.position.set(x, -0.1, z);
      return tree;
    };
    outdoorGroup.add(makeTree(-9.2, -2.2, 1.15), makeTree(-10.8, 1.8, 1.35), makeTree(-8.6, 4.2, 0.9));

    // 太陽／月亮發光球體
    this.outdoor.celestialMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    this.outdoor.celestial = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 24), this.outdoor.celestialMat);
    this.outdoor.celestial.position.set(-16, 6.2, -1.5);
    outdoorGroup.add(this.outdoor.celestial);

    // 飄浮雲朵
    this.outdoor.clouds = [];
    for (let c = 0; c < 3; c++) {
      const cloud = new THREE.Group();
      const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      [-0.5, 0, 0.55].forEach((ox, idx) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(idx === 1 ? 0.58 : 0.42, 14, 14), cMat);
        puff.position.set(ox, idx === 1 ? 0.15 : 0, 0);
        cloud.add(puff);
      });
      cloud.position.set(-13.5, 4.6 + c * 0.65, -4 + c * 4.2);
      this.outdoor.clouds.push(cloud);
      outdoorGroup.add(cloud);
    }

    this.scene.add(archGroup, outdoorGroup);
  }

  buildFurniture() {
    const furnGroup = new THREE.Group();

    // 1. 客廳中央溫暖編織地毯
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.03, 3.8),
      new THREE.MeshStandardMaterial({ map: this.rugTex, roughness: 0.95 })
    );
    rug.position.set(0, 0.015, 0.55);
    rug.receiveShadow = true;
    furnGroup.add(rug);

    // 2. 舒適 L 型布藝大沙發（面向電視與茶几，放在 z = 2.35）
    const sofaGroup = new THREE.Group();
    const sofaFabric = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
    const sofaWood = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });

    // 主底座
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.36, 1.05), sofaFabric);
    sofaBase.position.set(-0.3, 0.26, 2.35);
    sofaBase.castShadow = true;
    sofaBase.receiveShadow = true;
    sofaGroup.add(sofaBase);

    // 貴妃躺椅延伸段
    const chaise = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.36, 1.75), sofaFabric);
    chaise.position.set(-1.52, 0.26, 1.95);
    chaise.castShadow = true;
    chaise.receiveShadow = true;
    sofaGroup.add(chaise);

    // 沙發椅背
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.68, 0.24), sofaFabric);
    sofaBack.position.set(-0.3, 0.68, 2.76);
    sofaBack.castShadow = true;
    sofaGroup.add(sofaBack);

    // 左右扶手
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 1.78), sofaFabric);
    leftArm.position.set(-2.08, 0.46, 1.96);
    leftArm.castShadow = true;
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 1.05), sofaFabric);
    rightArm.position.set(1.48, 0.46, 2.35);
    rightArm.castShadow = true;
    sofaGroup.add(leftArm, rightArm);

    // 彩色療癒抱枕（點擊可彈跳互動！）
    const pillowColors = [0xf59e0b, 0x34d399, 0xfda4af];
    [-1.55, -0.55, 1.05].forEach((px, idx) => {
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, 0.18),
        new THREE.MeshStandardMaterial({ color: pillowColors[idx], roughness: 0.78 })
      );
      pillow.position.set(px, 0.64, 2.52);
      pillow.rotation.z = (idx - 1) * 0.14;
      pillow.rotation.x = 0.2;
      pillow.castShadow = true;
      pillow.userData.baseY = 0.64;
      pillow.userData.bounceTime = -10;
      this.bouncyPillows.push(pillow);
      this.registerInteractive(pillow, {
        type: 'pillow',
        pillowRef: pillow,
        label: '柔軟減壓抱枕（點擊抱一抱放鬆）'
      });
      sofaGroup.add(pillow);
    });
    furnGroup.add(sofaGroup);

    // 3. 單人溫馨暖黃扶手椅（心理陪伴師座位，斜向面對沙發）
    const chairGroup = new THREE.Group();
    const chairMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.82 });
    const cSeat = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.36, 0.98), chairMat);
    cSeat.position.y = 0.28;
    cSeat.castShadow = true;
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.72, 0.22), chairMat);
    cBack.position.set(0, 0.68, 0.38);
    cBack.rotation.x = -0.1;
    cBack.castShadow = true;
    const cArmL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.92), chairMat);
    cArmL.position.set(-0.48, 0.48, 0);
    const cArmR = cArmL.clone();
    cArmR.position.x = 0.48;
    chairGroup.add(cSeat, cBack, cArmL, cArmR);
    chairGroup.position.set(2.55, 0, 1.15);
    chairGroup.rotation.y = -Math.PI * 0.65;
    furnGroup.add(chairGroup);

    // 4. 客廳中央圓角實木茶几
    const tableGroup = new THREE.Group();
    const tableWood = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.48 });
    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 36), tableWood);
    tableTop.scale.set(1.35, 1, 0.82);
    tableTop.position.y = 0.48;
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    tableGroup.add(tableTop);

    [
      [-0.75, -0.4],
      [0.75, -0.4],
      [-0.75, 0.4],
      [0.75, 0.4]
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.025, 0.46, 12), sofaWood);
      leg.position.set(lx, 0.23, lz);
      leg.castShadow = true;
      tableGroup.add(leg);
    });

    // 茶几上的「3D 互動智慧平板顯示器」（傾斜立架，方便點擊填答量表）
    const tabletStand = new THREE.Group();
    const tabBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.4, 0.025),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.6 })
    );
    const tabScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.51, 0.35),
      new THREE.MeshBasicMaterial({ map: this.displays.tabletTexture })
    );
    tabScreen.position.z = 0.014;
    tabletStand.add(tabBody, tabScreen);
    tabletStand.position.set(-0.32, 0.65, 0.14);
    tabletStand.rotation.x = -0.58;
    this.registerInteractive(tabBody, {
      type: 'tablet',
      label: '心情溫度計互動平板（點擊聚焦填答）'
    });
    this.registerInteractive(tabScreen, {
      type: 'tablet',
      label: '心情溫度計互動平板（點擊聚焦填答）'
    });
    tableGroup.add(tabletStand);

    // 茶几上的暖心洋甘菊熱茶杯（帶飄動蒸氣）
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.065, 0.14, 18),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 })
    );
    mug.position.set(0.52, 0.59, 0.18);
    mug.castShadow = true;
    tableGroup.add(mug);

    for (let s = 0; s < 4; s++) {
      const steamPuff = new THREE.Mesh(
        new THREE.SphereGeometry(0.025, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })
      );
      steamPuff.position.set(0.52, 0.68 + s * 0.08, 0.18);
      steamPuff.userData.offset = s * 0.25;
      this.teaSteam.push(steamPuff);
      tableGroup.add(steamPuff);
    }

    tableGroup.position.set(0, 0, 0.48);
    furnGroup.add(tableGroup);

    // 5. 沙發旁弧形溫暖閱讀立燈
    const lampGroup = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3 });
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 24), metalMat);
    lampBase.position.y = 0.025;
    const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.1, 12), metalMat);
    lampPole.position.y = 1.05;
    this.lampShadeMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.7,
      roughness: 0.5
    });
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.34, 24, 1, true), this.lampShadeMat);
    lampShade.position.set(0.18, 2.1, -0.05);
    lampShade.rotation.z = -0.25;
    this.registerInteractive(lampShade, {
      type: 'floorLamp',
      label: '角落閱讀暖光立燈（點擊開關）'
    });
    lampGroup.add(lampBase, lampPole, lampShade);
    lampGroup.position.set(-3.45, 0, 1.75);
    furnGroup.add(lampGroup);

    // 6. 右側復古音樂與綠植邊櫃
    const credenza = new THREE.Group();
    const credBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.82, 2.3),
      new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.55 })
    );
    credBody.position.y = 0.48;
    credBody.castShadow = true;
    credBody.receiveShadow = true;
    credenza.add(credBody);

    // 邊櫃上的「環境身心頻譜電子鐘（第 4 組 3D 顯示器）」
    const clockBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.28, 0.54),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
    );
    clockBody.position.set(0, 1.03, -0.58);
    const clockScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.24),
      new THREE.MeshBasicMaterial({ map: this.displays.clockTexture })
    );
    clockScreen.rotation.y = -Math.PI / 2;
    clockScreen.position.set(-0.072, 1.03, -0.58);
    this.registerInteractive(clockBody, {
      type: 'clock',
      label: '環境與音訊頻譜顯示器（點擊切換光影氛圍）'
    });
    credenza.add(clockBody, clockScreen);

    credenza.position.set(4.55, 0, -0.6);
    furnGroup.add(credenza);

    // 7. 室內大型療癒龜背芋盆栽
    const plantGroup = new THREE.Group();
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.22, 0.48, 20),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    pot.position.y = 0.24;
    pot.castShadow = true;
    plantGroup.add(pot);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55, side: THREE.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const stemCurve = new THREE.Group();
      const angle = (i / 7) * Math.PI * 2;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.75, 8), leafMat);
      stem.position.y = 0.55;
      stem.rotation.z = 0.28;
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.24, 14), leafMat);
      leaf.scale.set(1.25, 0.85, 1);
      leaf.position.set(0.18, 0.92, 0);
      leaf.rotation.x = Math.PI / 2.4;
      stemCurve.add(stem, leaf);
      stemCurve.rotation.y = angle;
      plantGroup.add(stemCurve);
    }
    plantGroup.position.set(3.55, 0, -3.65);
    furnGroup.add(plantGroup);

    // 8. 牆面溫暖插畫掛框
    const posterFrame = new THREE.Group();
    const frameBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.2, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.5 })
    );
    const posterPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 1.08),
      new THREE.MeshStandardMaterial({ map: this.posterTex, roughness: 0.6 })
    );
    posterPlane.position.z = 0.028;
    posterFrame.add(frameBox, posterPlane);
    posterFrame.position.set(3.25, 2.45, -4.44);
    this.registerInteractive(posterPlane, {
      type: 'poster',
      label: '正向語錄掛畫（點擊抽取溫暖心情小卡）'
    });
    furnGroup.add(posterFrame);

    this.scene.add(furnGroup);
  }

  buildWallThermometerAndTV() {
    const mediaGroup = new THREE.Group();

    // 1. 現代實木電視長櫃
    const tvStand = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.52, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.52 })
    );
    tvStand.position.set(0.2, 0.26, -4.12);
    tvStand.castShadow = true;
    tvStand.receiveShadow = true;
    mediaGroup.add(tvStand);

    // Soundbar 音響條
    const soundbar = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.08, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.35 })
    );
    soundbar.position.set(0.2, 0.57, -3.98);
    mediaGroup.add(soundbar);

    // 2. 65 吋客廳智慧電視主螢幕（第 1 組大型 3D 動態顯示器）
    const tvFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.72, 1.58, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.7 })
    );
    tvFrame.position.set(0.2, 1.78, -4.34);
    tvFrame.castShadow = true;

    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.46),
      new THREE.MeshBasicMaterial({ map: this.displays.tvTexture })
    );
    tvScreen.position.set(0.2, 1.78, -4.305);
    this.registerInteractive(tvScreen, {
      type: 'tv',
      label: '65 吋身心健康智慧電視（點擊聚焦或切換）'
    });
    mediaGroup.add(tvFrame, tvScreen);

    // 3. 牆面大型 3D 實體「智慧立體心情溫度計裝置」＋ 數位面板（第 2 組 3D 顯示器）
    const thermoStation = new THREE.Group();
    thermoStation.position.set(-3.15, 2.05, -4.38);

    // 背板底座
    const backBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 2.35, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
    );
    backBoard.castShadow = true;
    thermoStation.add(backBoard);

    // 左側：立體玻璃水銀／LED 發光溫度計本體
    const tubeX = -0.62;
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.35,
      roughness: 0.1,
      transmission: 0.7
    });
    const outerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.62, 24), glassMat);
    outerTube.position.set(tubeX, 0.16, 0.1);
    thermoStation.add(outerTube);

    // 底部球泡（Bulb）
    this.thermo3D.bulbMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.75,
      roughness: 0.25
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 24), this.thermo3D.bulbMat);
    bulb.position.set(tubeX, -0.72, 0.1);
    thermoStation.add(bulb);

    // 內部隨分數動態升降的發光液柱（高度透過 scale.y 動態插值）
    const columnGeo = new THREE.CylinderGeometry(0.078, 0.078, 1.48, 20);
    columnGeo.translate(0, 0.74, 0); // 將錨點設於底部，方便往上長高！
    this.thermo3D.column = new THREE.Mesh(columnGeo, this.thermo3D.bulbMat);
    this.thermo3D.column.position.set(tubeX, -0.62, 0.1);
    this.thermo3D.column.scale.y = 0.15;
    this.thermo3D.targetRatio = 0.15;
    this.thermo3D.currentColor = new THREE.Color(0x10b981);
    this.thermo3D.targetColor = new THREE.Color(0x10b981);
    thermoStation.add(this.thermo3D.column);

    // 溫度計旁 5 段色階刻度燈粒
    const scaleColors = [0x34d399, 0x84cc16, 0xeab308, 0xf97316, 0xef4444];
    scaleColors.forEach((col, i) => {
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.035, 0.04),
        new THREE.MeshBasicMaterial({ color: col })
      );
      tick.position.set(tubeX - 0.22, -0.45 + i * 0.34, 0.08);
      thermoStation.add(tick);
    });

    // 右側：心情溫度計數位面板（CanvasTexture）
    const wallPanelMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 1.88),
      new THREE.MeshBasicMaterial({ map: this.displays.wallTexture })
    );
    wallPanelMesh.position.set(0.32, 0.0, 0.05);
    this.registerInteractive(wallPanelMesh, {
      type: 'wallThermo',
      label: '牆面立體心情溫度計（點擊近距離檢視）'
    });
    this.registerInteractive(outerTube, {
      type: 'wallThermo',
      label: '牆面立體心情溫度計（點擊近距離檢視）'
    });
    thermoStation.add(wallPanelMesh);

    mediaGroup.add(thermoStation);
    this.scene.add(mediaGroup);
  }

  buildAppliances() {
    // 1. 客廳天花板旋轉吊扇主燈
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, 4.22, 0.2);
    const motorMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 });
    const downrod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 12), motorMat);
    downrod.position.y = 0.05;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.12, 24), motorMat);
    hub.position.y = -0.12;
    const lightGlobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde68a, emissiveIntensity: 0.9 })
    );
    lightGlobe.position.y = -0.22;

    this.fanBlades = new THREE.Group();
    this.fanBlades.position.y = -0.12;
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.5 });
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.02, 0.18), bladeMat);
      blade.position.x = 0.62;
      blade.rotation.x = 0.12;
      blade.castShadow = true;
      pivot.add(blade);
      pivot.rotation.y = (i * Math.PI) / 2;
      this.fanBlades.add(pivot);
    }
    this.registerInteractive(hub, {
      type: 'fan',
      label: '微風循環吊扇主燈（點擊切換轉速／開關）'
    });
    fanGroup.add(downrod, hub, lightGlobe, this.fanBlades);
    this.scene.add(fanGroup);

    // 2. 茶几上的「療癒水氧香氛機」（飄散 3D 水霧粒子）
    const diffGroup = new THREE.Group();
    diffGroup.position.set(0.22, 0.52, 0.35);
    const diffBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.13, 0.2, 24),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    diffBody.position.y = 0.1;
    diffBody.castShadow = true;
    this.diffuser.ringMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const diffRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 12, 28), this.diffuser.ringMat);
    diffRing.rotation.x = Math.PI / 2;
    diffRing.position.y = 0.09;
    this.registerInteractive(diffBody, {
      type: 'diffuser',
      label: '正念水氧香氛機（點擊開關舒緩水霧與白噪音）'
    });
    diffGroup.add(diffBody, diffRing);

    // 建立 14 顆循環上升水霧粒子
    for (let i = 0; i < 14; i++) {
      const pMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.0 });
      const pMesh = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), pMat);
      pMesh.userData = {
        age: (i / 14) * 1.8,
        driftX: (Math.random() - 0.5) * 0.14,
        driftZ: (Math.random() - 0.5) * 0.14
      };
      this.diffuser.particles.push(pMesh);
      diffGroup.add(pMesh);
    }
    this.diffuser.group = diffGroup;
    this.scene.add(diffGroup);

    // 3. 邊櫃上的「復古黑膠唱機」（旋轉唱盤＋擺動唱臂）
    const vinylGroup = new THREE.Group();
    vinylGroup.position.set(4.55, 0.91, 0.25);
    const baseBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.08, 0.54),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45 })
    );
    baseBox.castShadow = true;

    this.vinyl.platter = new THREE.Group();
    this.vinyl.platter.position.set(-0.02, 0.055, 0.03);
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.012, 32),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.22, metalness: 0.4 })
    );
    const labelCenter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.015, 24),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    const whiteDot = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.018, 0.015),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    whiteDot.position.x = 0.11;
    this.vinyl.platter.add(disc, labelCenter, whiteDot);

    // 唱臂樞紐
    this.vinyl.arm = new THREE.Group();
    this.vinyl.arm.position.set(0.16, 0.08, -0.18);
    const armBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
    );
    armBar.rotation.x = Math.PI / 2;
    armBar.position.z = 0.14;
    this.vinyl.arm.add(armBar);

    this.registerInteractive(baseBox, {
      type: 'vinyl',
      label: '復古黑膠唱機（點擊播放／暫停療癒電鋼琴旋律）'
    });
    this.registerInteractive(disc, {
      type: 'vinyl',
      label: '復古黑膠唱機（點擊播放／暫停療癒電鋼琴旋律）'
    });
    vinylGroup.add(baseBox, this.vinyl.platter, this.vinyl.arm);
    this.scene.add(vinylGroup);

    // 4. 地板巡航「智慧掃地機器人」＋ 牆角充電座
    const dock = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.14, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
    );
    dock.position.set(4.3, 0.07, -4.35);
    this.scene.add(dock);

    const vacGroup = new THREE.Group();
    const vacBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.25, 0.09, 28),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.15 })
    );
    vacBody.position.y = 0.045;
    vacBody.castShadow = true;

    const vacBumper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.252, 0.252, 0.04, 20, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
      new THREE.MeshStandardMaterial({ color: 0x334155 })
    );
    vacBumper.position.y = 0.04;

    this.robotVacuum.radar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.035, 16),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.4, roughness: 0.3 })
    );
    this.robotVacuum.radar.position.y = 0.105;

    this.robotVacuum.ledMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const vacLed = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.09, 20), this.robotVacuum.ledMat);
    vacLed.rotation.x = -Math.PI / 2;
    vacLed.position.y = 0.092;

    this.registerInteractive(vacBody, {
      type: 'vacuum',
      label: '智慧掃地機器人（點擊切換巡航清掃／待機）'
    });
    vacGroup.add(vacBody, vacBumper, this.robotVacuum.radar, vacLed);
    vacGroup.position.set(2.8, 0.01, -2.2);
    this.robotVacuum.group = vacGroup;
    this.scene.add(vacGroup);
  }

  buildCharactersAndPet() {
    // 共用材質
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfcd5b5, roughness: 0.65 });
    const hairDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const hairWarm = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.75 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    // === 人物 A：坐在主沙發上的「小安（自我探索者）」===
    const userChar = new THREE.Group();
    const shirtUser = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.75 });
    const pantsUser = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });

    const uTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 12, 16), shirtUser);
    uTorso.position.set(0, 0.78, 0);
    uTorso.castShadow = true;

    const uHeadGroup = new THREE.Group();
    uHeadGroup.position.set(0, 1.18, 0.02);
    const uHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 22), skinMat);
    uHead.castShadow = true;
    const uHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.192, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairDark
    );
    uHair.position.y = 0.02;
    uHair.rotation.x = -0.18;

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), eyeMat);
    eyeL.position.set(-0.06, 0.02, -0.165);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.06;

    // 微笑弧線
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.008, 8, 16, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xe11d48 })
    );
    smile.position.set(0, -0.04, -0.165);
    smile.rotation.z = Math.PI;
    uHeadGroup.add(uHead, uHair, eyeL, eyeR, smile);

    // 坐姿大腿與小腿（面向 -Z 茶几方向）
    [-0.1, 0.1].forEach((lx) => {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 8, 12), pantsUser);
      thigh.rotation.x = Math.PI / 2;
      thigh.position.set(lx, 0.5, -0.18);
      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.28, 8, 12), pantsUser);
      calf.position.set(lx, 0.26, -0.35);
      userChar.add(thigh, calf);
    });

    // 雙臂自然擺放
    [-0.23, 0.23].forEach((ax, idx) => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.3, 8, 12), shirtUser);
      arm.position.set(ax, 0.74, -0.08);
      arm.rotation.x = 0.5;
      arm.rotation.z = idx === 0 ? 0.2 : -0.2;
      userChar.add(arm);
    });

    // 頭頂心情光環（隨心情溫度計顏色溫和變化）
    const auraMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.55 });
    const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.018, 12, 32), auraMat);
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.set(0, 1.48, 0);

    userChar.add(uTorso, uHeadGroup, auraRing);
    userChar.position.set(0.25, 0.02, 2.28);

    this.registerInteractive(uTorso, {
      type: 'characterUser',
      label: '小安（測量者化身｜點擊查看身心狀態獨白）'
    });
    this.registerInteractive(uHead, {
      type: 'characterUser',
      label: '小安（測量者化身｜點擊查看身心狀態獨白）'
    });
    this.characters.user = { group: userChar, head: uHeadGroup, torso: uTorso, smile, auraMat, auraRing };
    this.scene.add(userChar);

    // === 人物 B：坐在單人扶手椅的「暖心陪伴師 林老師（心理關懷與親友代表）」===
    const counselor = new THREE.Group();
    const cardiganMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.78 });
    const beigePants = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.8 });

    const cTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.35, 12, 16), cardiganMat);
    cTorso.position.set(0, 0.8, 0);
    cTorso.castShadow = true;

    const cHeadGroup = new THREE.Group();
    cHeadGroup.position.set(0, 1.2, 0);
    const cHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 22), skinMat);
    cHead.castShadow = true;
    const cHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.196, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairWarm
    );
    cHair.position.y = 0.02;
    cHair.rotation.x = 0.15;

    // 知性溫柔圓框眼鏡
    const glassRimMat = new THREE.MeshStandardMaterial({ color: 0x92400e, metalness: 0.6, roughness: 0.3 });
    [-0.065, 0.065].forEach((gx) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 8, 20), glassRimMat);
      rim.position.set(gx, 0.02, 0.168);
      const cEye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), eyeMat);
      cEye.position.set(gx, 0.02, 0.165);
      cHeadGroup.add(rim, cEye);
    });
    const cSmile = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.008, 8, 16, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xe11d48 })
    );
    cSmile.position.set(0, -0.045, 0.166);
    cSmile.rotation.z = Math.PI;
    cHeadGroup.add(cHead, cHair, cSmile);

    // 揮手互動右手臂
    const waveArmPivot = new THREE.Group();
    waveArmPivot.position.set(0.23, 0.94, 0.04);
    const waveArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 8, 12), cardiganMat);
    waveArm.position.set(0.06, -0.14, 0.08);
    waveArm.rotation.x = -0.5;
    waveArmPivot.add(waveArm);

    // 左手持關懷筆記板
    const leftArmC = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 8, 12), cardiganMat);
    leftArmC.position.set(-0.22, 0.76, 0.12);
    leftArmC.rotation.x = -0.65;
    const clipboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.28, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 })
    );
    clipboard.position.set(-0.18, 0.72, 0.28);
    clipboard.rotation.x = -0.5;

    [-0.1, 0.1].forEach((lx) => {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 8, 12), beigePants);
      thigh.rotation.x = Math.PI / 2;
      thigh.position.set(lx, 0.52, 0.18);
      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.28, 8, 12), beigePants);
      calf.position.set(lx, 0.26, 0.34);
      counselor.add(thigh, calf);
    });

    counselor.add(cTorso, cHeadGroup, waveArmPivot, leftArmC, clipboard);
    counselor.position.set(2.52, 0.02, 1.15);
    counselor.rotation.y = -Math.PI * 0.65;

    this.registerInteractive(cTorso, {
      type: 'characterCounselor',
      label: '暖心陪伴師 林老師（點擊展開溫暖關懷對話）'
    });
    this.registerInteractive(cHead, {
      type: 'characterCounselor',
      label: '暖心陪伴師 林老師（點擊展開溫暖關懷對話）'
    });
    this.characters.counselor = { group: counselor, head: cHeadGroup, waveArm: waveArmPivot, waveTimer: 0 };
    this.scene.add(counselor);

    // === 療癒寵物「暖暖（可愛小柴犬）」趴坐在地毯邊搖尾巴 ===
    const petGroup = new THREE.Group();
    const shibaFur = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.8 });
    const shibaCream = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.85 });

    const pBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.26, 10, 14), shibaFur);
    pBody.rotation.x = Math.PI / 2;
    pBody.position.y = 0.18;
    pBody.castShadow = true;

    const pHead = new THREE.Group();
    pHead.position.set(0, 0.32, 0.2);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 18), shibaFur);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 14), shibaCream);
    snout.position.set(0, -0.03, 0.11);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), eyeMat);
    nose.position.set(0, -0.01, 0.18);

    [-0.08, 0.08].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.11, 10), shibaFur);
      ear.position.set(ex, 0.13, 0);
      ear.rotation.z = ex < 0 ? 0.22 : -0.22;
      const pEye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), eyeMat);
      pEye.position.set(ex * 0.68, 0.02, 0.125);
      pHead.add(ear, pEye);
    });
    pHead.add(skull, snout, nose);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.24, -0.2);
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.032, 10, 16, Math.PI * 1.25), shibaFur);
    tail.rotation.y = Math.PI / 2;
    tailPivot.add(tail);

    petGroup.add(pBody, pHead, tailPivot);
    petGroup.position.set(-1.35, 0.02, 0.55);
    petGroup.rotation.y = Math.PI * 0.25;

    this.registerInteractive(pBody, {
      type: 'pet',
      label: '療癒柴犬「暖暖」（點擊摸摸頭獲得陪伴能量）'
    });
    this.registerInteractive(skull, {
      type: 'pet',
      label: '療癒柴犬「暖暖」（點擊摸摸頭獲得陪伴能量）'
    });
    this.characters.pet = { group: petGroup, head: pHead, tail: tailPivot, jumpTimer: -10 };
    this.scene.add(petGroup);
  }

  bindEvents() {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos.x = e.clientX;
      this.pointerDownPos.y = e.clientY;
    });

    dom.addEventListener('pointermove', (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactiveObjects, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData.interactive;
        dom.style.cursor = 'pointer';
        if (this.hoveredInteractive !== meta) {
          this.hoveredInteractive = meta;
          if (this.callbacks.onHover) this.callbacks.onHover(meta, e.clientX, e.clientY);
        } else if (this.callbacks.onHoverMove) {
          this.callbacks.onHoverMove(e.clientX, e.clientY);
        }
      } else {
        dom.style.cursor = 'grab';
        if (this.hoveredInteractive !== null) {
          this.hoveredInteractive = null;
          if (this.callbacks.onHover) this.callbacks.onHover(null, 0, 0);
        }
      }
    });

    dom.addEventListener('pointerup', (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      // 區分「點擊互動」與「拖曳旋轉鏡頭」
      if (Math.hypot(dx, dy) > 7) return;

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactiveObjects, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData.interactive;
        if (meta.type === 'pillow' && meta.pillowRef) {
          meta.pillowRef.userData.bounceTime = this.clock.getElapsedTime();
        }
        if (meta.type === 'pet') {
          this.characters.pet.jumpTimer = this.clock.getElapsedTime();
        }
        if (meta.type === 'characterCounselor') {
          this.characters.counselor.waveTimer = this.clock.getElapsedTime();
        }
        if (this.callbacks.onObjectClick) {
          this.callbacks.onObjectClick(meta);
        }
      }
    });

    window.addEventListener('resize', () => this.handleResize());
  }

  handleResize() {
    if (!this.container) return;
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    // RWD 3D 鏡頭自適應：手機直向時自動放寬垂直視野角 (FOV)，確保客廳全景不裁切
    this.camera.fov = aspect < 0.85 ? 56 : aspect < 1.2 ? 50 : 46;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  }

  /**
   * 切換預設鏡頭視角（含一鍵「回到全景」，並依手機直橫向自動調整最佳觀看距離）
   */
  flyToPreset(presetName) {
    const isPortrait = this.container.clientWidth / Math.max(1, this.container.clientHeight) < 0.85;
    const presets = {
      panorama: {
        pos: isPortrait ? new THREE.Vector3(7.6, 5.4, 9.4) : new THREE.Vector3(6.4, 4.6, 7.6),
        target: new THREE.Vector3(0, 1.35, -0.4)
      },
      tv: {
        pos: new THREE.Vector3(0.2, 1.85, isPortrait ? 0.35 : -0.9),
        target: new THREE.Vector3(0.2, 1.75, -4.3)
      },
      thermometer: {
        pos: new THREE.Vector3(-3.05, 2.05, isPortrait ? -0.55 : -1.35),
        target: new THREE.Vector3(-3.15, 2.05, -4.35)
      },
      tablet: {
        pos: new THREE.Vector3(-0.32, 1.72, isPortrait ? 2.05 : 1.65),
        target: new THREE.Vector3(-0.32, 0.62, 0.48)
      },
      counselor: {
        pos: new THREE.Vector3(0.65, 1.65, 2.65),
        target: new THREE.Vector3(2.2, 1.05, 1.2)
      },
      cozyCorner: {
        pos: new THREE.Vector3(2.0, 1.85, 1.95),
        target: new THREE.Vector3(4.5, 0.95, -0.2)
      }
    };

    const p = presets[presetName] || presets.panorama;
    this.cameraTween = {
      startPos: this.camera.position.clone(),
      endPos: p.pos,
      startTarget: this.controls.target.clone(),
      endTarget: p.target,
      progress: 0
    };
  }

  setLightingMode(mode) {
    if (mode === 'day') {
      this.scene.background.setHex(0xdbeafe);
      this.scene.fog.color.setHex(0xdbeafe);
      this.lights.sun.color.setHex(0xfff5e0);
      this.lights.sun.intensity = 1.35;
      this.lights.hemi.intensity = 0.72;
      this.lights.ceiling.intensity = 1.0;
      this.outdoor.celestialMat.color.setHex(0xfde047);
    } else if (mode === 'sunset') {
      this.scene.background.setHex(0xfed7aa);
      this.scene.fog.color.setHex(0xfed7aa);
      this.lights.sun.color.setHex(0xfb923c);
      this.lights.sun.intensity = 1.15;
      this.lights.hemi.intensity = 0.55;
      this.lights.ceiling.intensity = 1.35;
      this.outdoor.celestialMat.color.setHex(0xf97316);
    } else if (mode === 'night') {
      this.scene.background.setHex(0x0f172a);
      this.scene.fog.color.setHex(0x0f172a);
      this.lights.sun.color.setHex(0x60a5fa);
      this.lights.sun.intensity = 0.32;
      this.lights.hemi.intensity = 0.28;
      this.lights.ceiling.intensity = 1.65;
      this.outdoor.celestialMat.color.setHex(0xe2e8f0);
    }
  }

  triggerCounselorWave() {
    if (this.characters.counselor) {
      this.characters.counselor.waveTimer = this.clock.getElapsedTime();
    }
  }

  update(state) {
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.getElapsedTime();

    // 1. 平滑鏡頭動畫
    if (this.cameraTween) {
      this.cameraTween.progress += dt * 1.65;
      const t = Math.min(1, this.cameraTween.progress);
      // Smoothstep 緩動
      const ease = t * t * (3 - 2 * t);
      this.camera.position.lerpVectors(this.cameraTween.startPos, this.cameraTween.endPos, ease);
      this.controls.target.lerpVectors(this.cameraTween.startTarget, this.cameraTween.endTarget, ease);
      if (t >= 1) this.cameraTween = null;
    }
    this.controls.update();

    // 2. 更新牆面 3D 實體心情溫度計液柱與光色
    const evalRes = state.evalResult;
    this.thermo3D.targetRatio = evalRes.thermoRatio;
    this.thermo3D.targetColor.set(evalRes.themeColor);

    this.thermo3D.column.scale.y += (this.thermo3D.targetRatio - this.thermo3D.column.scale.y) * dt * 4.5;
    this.thermo3D.currentColor.lerp(this.thermo3D.targetColor, dt * 4.0);
    this.thermo3D.bulbMat.color.copy(this.thermo3D.currentColor);
    this.thermo3D.bulbMat.emissive.copy(this.thermo3D.currentColor);
    this.lights.thermoGlow.color.copy(this.thermo3D.currentColor);

    // 3. 吊扇旋轉運轉
    if (state.appliances.fanOn && this.fanBlades) {
      this.fanBlades.rotation.y += dt * 4.2;
    }

    // 4. 電動窗簾平滑開合
    const targetCurtainZ = state.appliances.curtainsOpen ? 2.45 : 1.12;
    const targetScaleZ = state.appliances.curtainsOpen ? 0.45 : 1.22;
    if (this.curtains.left && this.curtains.right) {
      this.curtains.left.position.z += (-targetCurtainZ - this.curtains.left.position.z) * dt * 3.5;
      this.curtains.right.position.z += (targetCurtainZ - this.curtains.right.position.z) * dt * 3.5;
      this.curtains.left.scale.z += (targetScaleZ - this.curtains.left.scale.z) * dt * 3.5;
      this.curtains.right.scale.z += (targetScaleZ - this.curtains.right.scale.z) * dt * 3.5;
    }

    // 5. 角落立燈開關
    this.lights.floorLamp.intensity += ((state.appliances.floorLampOn ? 1.65 : 0) - this.lights.floorLamp.intensity) * dt * 6;
    this.lampShadeMat.emissiveIntensity = state.appliances.floorLampOn ? 0.75 : 0.05;

    // 6. 水氧香氛機 3D 水霧粒子動畫
    this.diffuser.particles.forEach((p) => {
      if (!state.appliances.diffuserOn) {
        p.material.opacity = Math.max(0, p.material.opacity - dt * 1.5);
        return;
      }
      p.userData.age += dt * 0.85;
      if (p.userData.age > 1.8) {
        p.userData.age = 0;
      }
      const prog = p.userData.age / 1.8;
      p.position.y = 0.2 + prog * 0.75;
      p.position.x = Math.sin(elapsed * 2 + prog * 4) * 0.05 + p.userData.driftX * prog;
      p.position.z = Math.cos(elapsed * 1.8 + prog * 4) * 0.05 + p.userData.driftZ * prog;
      const sc = 0.6 + prog * 1.9;
      p.scale.set(sc, sc, sc);
      p.material.opacity = Math.sin(prog * Math.PI) * 0.42;
    });
    if (this.diffuser.ringMat) {
      this.diffuser.ringMat.color.set(state.breathing.active ? 0x38bdf8 : evalRes.themeColor);
    }

    // 熱茶杯蒸氣輕飄
    this.teaSteam.forEach((st, idx) => {
      const cyc = (elapsed * 0.45 + st.userData.offset) % 1;
      st.position.y = 0.66 + cyc * 0.28;
      st.position.x = 0.52 + Math.sin(elapsed * 2.5 + idx) * 0.02;
      st.material.opacity = Math.sin(cyc * Math.PI) * 0.28;
    });

    // 7. 黑膠唱機旋轉與唱臂定位
    const targetArmRot = state.appliances.vinylOn ? -0.36 : 0.0;
    this.vinyl.arm.rotation.y += (targetArmRot - this.vinyl.arm.rotation.y) * dt * 4;
    if (state.appliances.vinylOn) {
      this.vinyl.platter.rotation.y -= dt * 2.4;
    }

    // 8. 智慧掃地機器人自動巡航與避障移動
    const vac = this.robotVacuum;
    if (state.appliances.vacuumOn) {
      vac.radar.rotation.y += dt * 6;
      vac.ledMat.color.setHex(0x10b981);
      // 在電視櫃與茶几之間的安全走廊平滑巡航（X: -4.2 ~ 3.6, Z: -3.4 ~ -1.3）
      vac.group.position.x += vac.vx * dt;
      vac.group.position.z += vac.vz * dt;
      if (vac.group.position.x > 3.5 || vac.group.position.x < -4.2) {
        vac.vx *= -1;
      }
      if (vac.group.position.z > -1.35 || vac.group.position.z < -3.45) {
        vac.vz *= -1;
      }
      const targetAngle = Math.atan2(vac.vx, vac.vz);
      vac.group.rotation.y = targetAngle;
    } else {
      vac.ledMat.color.setHex(0xf59e0b);
    }

    // 9. 人物與療癒寵物生動呼吸與互動動畫
    if (this.characters.user) {
      const u = this.characters.user;
      const breathRate = state.breathing.active ? 1.6 : 2.2;
      u.torso.scale.y = 1 + Math.sin(elapsed * breathRate) * 0.025;
      // 分數較高時稍微低頭沉思，開啟呼吸或正常範圍時抬頭輕鬆微笑
      const targetNod = evalRes.mainScore >= 10 && !state.breathing.active ? 0.16 : Math.sin(elapsed * 0.9) * 0.05;
      u.head.rotation.x += (targetNod - u.head.rotation.x) * dt * 3;
      u.head.rotation.y = Math.sin(elapsed * 0.55) * 0.18;
      u.auraMat.color.copy(this.thermo3D.currentColor);
      u.auraRing.position.y = 1.48 + Math.sin(elapsed * 2) * 0.03;
    }

    if (this.characters.counselor) {
      const c = this.characters.counselor;
      c.head.rotation.x = Math.sin(elapsed * 1.8) * 0.05; // 溫柔點頭傾聽
      c.head.rotation.y = Math.sin(elapsed * 0.6) * 0.1;
      const sinceWave = elapsed - c.waveTimer;
      if (sinceWave >= 0 && sinceWave < 2.2) {
        c.waveArm.rotation.z = -1.8 + Math.sin(sinceWave * 10) * 0.35;
      } else {
        c.waveArm.rotation.z += (0 - c.waveArm.rotation.z) * dt * 4;
      }
    }

    if (this.characters.pet) {
      const pet = this.characters.pet;
      pet.tail.rotation.z = Math.sin(elapsed * 7.5) * 0.42;
      pet.head.rotation.z = Math.sin(elapsed * 1.7) * 0.08;
      const sinceJump = elapsed - pet.jumpTimer;
      if (sinceJump >= 0 && sinceJump < 0.9) {
        pet.group.position.y = 0.02 + Math.abs(Math.sin((sinceJump / 0.9) * Math.PI * 2)) * 0.28;
      } else {
        pet.group.position.y = 0.02;
      }
    }

    // 抱枕彈跳回彈
    this.bouncyPillows.forEach((pl) => {
      const t = elapsed - pl.userData.bounceTime;
      if (t >= 0 && t < 0.7) {
        pl.position.y = pl.userData.baseY + Math.sin((t / 0.7) * Math.PI) * 0.16;
      } else {
        pl.position.y = pl.userData.baseY;
      }
    });

    // 戶外雲朵緩慢飄動
    this.outdoor.clouds.forEach((cl, idx) => {
      cl.position.z += dt * (0.18 + idx * 0.05);
      if (cl.position.z > 7) cl.position.z = -7;
    });

    // 10. 更新 4 組 3D 實體顯示器畫面
    this.displays.updateAll(state, elapsed);

    this.renderer.render(this.scene, this.camera);
  }
}
