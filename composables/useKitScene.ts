import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Ref } from 'vue'
import type { DigitalKit, KitDecal, KitFinish, KitPart, KitPiece, KitPlacedDecal, KitProgress, KitRunner, KitShape, KitStage, KitVec3 } from '~/types/digitalKit'
import { computeKitGateSegment, gateKey, getKitPaint, isPartFree } from '~/utils/digitalKit'
import { createKitDecalCanvas } from '~/utils/kitDecalArt'

// 數位套件的 3D 畫面（Three.js，只在瀏覽器端建立）：組裝階段可切換板件／模型，其他階段顯示模型
// 畫面只負責呈現與回報點擊、拖曳，進度的判斷與儲存由工作台元件（components/DigitalKit/Workshop.vue）處理

// 說明書一步的對照圖：這一步的零件、裝好後的樣子（data URL）
export interface KitStepImages { parts: string, after: string }

export interface KitSceneHandlers {
    onGateCut?: (key: string) => void
    onRunnerPartPick?: (partId: string) => void // 點到板件上的零件本體（不是湯口）
    onGhostPick?: (partId: string) => void
    onPartPick?: (partId: string | null, zone: string | null) => void
    onSurfacePick?: (hit: KitSurfaceHit) => void
    onDecalPick?: (uid: string | null) => void
    onNubPick?: (partId: string) => void
    onPoseDrag?: (partId: string, angle: number | null) => void // 拖動關節中（每一格畫面最多一次），只給面板即時顯示角度、不用存；放開時 null
    onPoseChange?: (partId: string, angle: number) => void // 拖動關節放開時回報一次最後的角度
    onDecalMove?: (uid: string, hit: KitSurfaceHit) => void // 拖動選取中的水貼到模型表面的新位置
    onRender?: () => void // 畫面重畫後（鏡頭轉動、模型變化），給工作台更新疊在畫面上的把手位置
}

export type KitSurfaceHit = { partId: string, piece: number, position: KitVec3, normal: KitVec3 }

// 選取中水貼在畫面上的位置（容器座標，像素）：中心、外框半徑、水貼上方在畫面上的方向（度，0 是朝右、順時針為正）；轉到背面時 null
export interface KitDecalScreen { x: number, y: number, radius: number, upAngle: number }

export interface KitSceneState {
    stage: KitStage
    progress: KitProgress
    view?: 'runner' | 'model' // 組裝階段顯示板件或模型，其他階段一律是模型
    focusPart?: string | null // 引導下一步要剪的零件：板件上整個零件有光暈外框並呼吸發光、上方有浮動箭頭，湯口閃爍
    selectedPart: string | null // 組裝：顯示安裝位置的零件；上色、擺姿勢：選取的零件
    selectedZone?: string | null // 上色時選取的塗裝區，null 是整個零件
    selectedDecal: string | null
    placingDecal?: boolean // 已選好新水貼紙、等著點模型貼上：這時按住舊水貼不會拖動它
    showGhost: boolean // 組裝階段要不要顯示選取零件的安裝位置（零件可以裝時才顯示）
    autoRotate?: boolean // 完成階段要不要自動旋轉（公開展示頁轉，工作台的拍照模式不轉，讓使用者自己喬角度）
}

// 拖動中的水貼：offset 是按住位置到水貼中心的距離；pending 是還沒換算的最新指標位置，frame 是排定的畫面更新
interface DecalDrag { uid: string, pointerId: number, startX: number, startY: number, offsetX: number, offsetY: number, moved: boolean, pending: { clientX: number, clientY: number } | null, frame: number }

const DEG = Math.PI / 180
// 水貼只留下大致面向貼上方向的面：跟投影方向幾乎平行的側面（例如部位的厚度邊緣）貼上去會變成拉長的條紋
const DECAL_MIN_FACING = 0.2
function keepFacingTriangles(geometry: THREE.BufferGeometry, direction: THREE.Vector3) {
    const position = geometry.getAttribute('position')
    const normal = geometry.getAttribute('normal')
    const uv = geometry.getAttribute('uv')
    if (!position || !normal || !uv) return geometry
    const keep: number[] = []
    const facing = new THREE.Vector3()
    for (let start = 0; start + 2 < position.count; start += 3) {
        facing.set(0, 0, 0)
        for (let offset = 0; offset < 3; offset++) facing.add(new THREE.Vector3().fromBufferAttribute(normal, start + offset))
        if (facing.normalize().dot(direction) >= DECAL_MIN_FACING) keep.push(start, start + 1, start + 2)
    }
    if (keep.length === position.count) return geometry
    const pick = (attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
        const values = new Float32Array(keep.length * attribute.itemSize)
        keep.forEach((index, row) => {
            for (let item = 0; item < attribute.itemSize; item++) values[row * attribute.itemSize + item] = attribute.getComponent(index, item)
        })
        return new THREE.Float32BufferAttribute(values, attribute.itemSize)
    }
    const filtered = new THREE.BufferGeometry()
    filtered.setAttribute('position', pick(position))
    filtered.setAttribute('normal', pick(normal))
    filtered.setAttribute('uv', pick(uv))
    geometry.dispose()
    return filtered
}
const TAP_MAX_MOVE = 6
const DECAL_HIT_TOLERANCE = 0.02
const BAR_THICKNESS = 0.12
const GATE_RADIUS = 0.05
const GATE_HIT_RADIUS = 0.3
const NUB_RADIUS = 0.045
const NUB_HIT_RADIUS = 0.16
const HIGHLIGHT = 0xf0c419
// 下一步要剪的零件用橘紅色標示（跟黃色湯口、零件編號區隔）：內圈清楚的外框＋外圈較淡的光暈（往外撐的厚度），上方再加浮動箭頭
const FOCUS_GLOW = 0xff5a1f
const GLOW_LAYERS = [{ thickness: 0.09, soft: false }, { thickness: 0.24, soft: true }] as const
const ANIMATION_MS = 480
const POSE_DEGREES_PER_PIXEL = 0.5
const GHOST_DROP_MARGIN = 48 // 拖曳零件放開時，離安裝位置多近（像素）算放對
// 呼吸、閃爍、浮動箭頭與自動旋轉最多每秒重畫 30 次；使用者停手一段時間後呼吸停在最亮，有操作再恢復
const AMBIENT_FRAME_MS = 1000 / 30
const AMBIENT_IDLE_MS = 8000
const USER_CONTROL_SETTLE_MS = 1000 // 鏡頭放手後慣性還在滑的時間，這段時間照常每格重畫
const THUMBNAIL_BATCH = 4 // 零件縮圖每次閒置時畫幾張
// 完成圖的背景：跟工作台 3D 畫面的漸層相同（tailwind 的 steel-800 → steel-900 → earth-950）
const CAPTURE_GRADIENT = ['#3a424b', '#2f363d', '#241a10']

const FINISH_SETTINGS: Record<KitFinish | 'plastic', Partial<THREE.MeshPhysicalMaterialParameters>> = {
    plastic: { roughness: 0.55, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.6 },
    matte: { roughness: 0.85, metalness: 0, clearcoat: 0, clearcoatRoughness: 1 },
    gloss: { roughness: 0.25, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 },
    metal: { roughness: 0.32, metalness: 0.85, clearcoat: 0.3, clearcoatRoughness: 0.2 },
}

interface Tween {
    start: number
    duration: number
    update: (t: number) => void
    done?: () => void
}

interface ModelPart {
    group: THREE.Group
    materials: Map<string, THREE.MeshPhysicalMaterial> // 塗裝區 id → 材質（沒有分區的零件用 ''）
    meshes: THREE.Mesh[]
}

const easeOut = (t: number) => 1 - (1 - t) ** 3
const toRadians = (rotation?: KitVec3) => new THREE.Euler(...(rotation ?? [0, 0, 0]).map(value => value * DEG) as KitVec3)
const zoneOf = (piece: KitPiece) => piece.fixedColor ? null : piece.zone ?? ''

export class KitScene {
    private renderer: THREE.WebGLRenderer
    private scene = new THREE.Scene()
    private snapScene = new THREE.Scene() // 零件縮圖、說明書插圖用的另一個場景
    private camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200)
    private snapCamera = new THREE.PerspectiveCamera(30, 1, 0.1, 200)
    private controls: OrbitControls
    private raycaster = new THREE.Raycaster()
    private pointer = new THREE.Vector2()
    private resizeObserver: ResizeObserver
    private frame = 0
    private dirty = true
    private tweens: Tween[] = []
    private dropping = new Set<string>() // 正在從板件掉下來的零件（動畫結束才隱藏）
    private attaching = new Set<string>() // 正在飛到安裝位置的零件
    private reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    private intersectionObserver: IntersectionObserver | null = null
    private inView = true // 畫面捲出視窗外時不重畫
    private lastFrameAt = 0
    private lastRenderAt = 0
    private lastPulseAt = 0
    private lastActivityAt = performance.now()
    private pulseResting = false // 停手太久，呼吸已停在最亮
    private cameraChanged = false
    private userControlling = false
    private userControlEndAt = 0
    private disposables: { dispose: () => void }[] = []
    private geometryCache = new Map<string, THREE.BufferGeometry>()
    private decalTextures = new Map<string, THREE.Texture>()
    private imageCache = new Map<string, string>()

    private runnerRoot = new THREE.Group()
    private modelRoot = new THREE.Group()
    private runnerGroups = new Map<string, THREE.Group>()
    private runnerParts = new Map<string, THREE.Group>()
    private gates = new Map<string, { visual: THREE.Mesh, hit: THREE.Mesh, stub: THREE.Mesh, runner: KitRunner, cutPoint: THREE.Vector3 }>()
    private modelParts = new Map<string, ModelPart>()
    private placements = new Map<string, { position: THREE.Vector3, quaternion: THREE.Quaternion }>()
    private decalMeshes = new Map<string, { mesh: THREE.Mesh, signature: string, partId: string }>()
    private nubs = new Map<string, THREE.Group>() // 組裝後零件上的湯口痕（沒打磨時顯示）
    private ghost: { partId: string, group: THREE.Group, material: THREE.MeshBasicMaterial, arrow: THREE.Group, arrowY: number } | null = null
    private ghostHot = false
    private ground: THREE.Mesh

    private state: KitSceneState | null = null
    private view: 'runner' | 'model' | null = null
    private stacked: boolean | null = null
    // 疊在 3D 畫面上下方的工具列高度（px）：取景時扣掉，讓板件、模型不被引導列與零件列蓋住
    private insets = { top: 0, bottom: 0 }
    private userMoved = false // 使用者自己轉動、移動、縮放過鏡頭（工具列高度改變時就不重新取景）
    private panBounds = new THREE.Box3() // 鏡頭中心可以移動的範圍（目前畫面的板件或模型範圍），板件不會被拖出畫面
    private hoveredGate: string | null = null
    private focusGates = new Set<string>()
    private pointerDown: { x: number, y: number } | null = null
    // frame 是排定回報給面板的畫面更新（拖動中每一格畫面最多一次）
    private poseDrag: { partId: string, pointerId: number, startX: number, startY: number, startAngle: number, angle: number, frame: number } | null = null
    // pending 是還沒送出的最新指標位置：拖動時每一格畫面最多換算一次（每次移動都會重建水貼網格），放開時補送最後的位置
    private decalDrag: DecalDrag | null = null
    private plasticMaterials = new Map<string, THREE.MeshPhysicalMaterial>()
    private highlightMaterial = new THREE.MeshStandardMaterial({ color: HIGHLIGHT, emissive: HIGHLIGHT, emissiveIntensity: 0.4 })
    private focusMaterial = new THREE.MeshStandardMaterial({ color: HIGHLIGHT, emissive: HIGHLIGHT, emissiveIntensity: 0.6 })
    // 下一步要剪的零件：外面套一層稍大的背面外殼當光暈外框，零件本身換成會發光的材質（都跟著呼吸明暗）
    private glowMaterial = new THREE.MeshBasicMaterial({ color: FOCUS_GLOW, side: THREE.BackSide, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false })
    private glowSoftMaterial = new THREE.MeshBasicMaterial({ color: FOCUS_GLOW, side: THREE.BackSide, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    private arrowMaterial = new THREE.MeshBasicMaterial({ color: FOCUS_GLOW, toneMapped: false })
    private focusArrowGeometry = { head: new THREE.ConeGeometry(0.26, 0.42, 24), shaft: new THREE.CylinderGeometry(0.09, 0.09, 0.4, 16) }
    private focusGlow: { partId: string, hull: THREE.Group, arrow: THREE.Group, arrowY: number, body: THREE.MeshPhysicalMaterial, meshes: { mesh: THREE.Mesh, material: THREE.Material | THREE.Material[] }[] } | null = null
    private stepMaterial = new THREE.MeshPhysicalMaterial({ color: HIGHLIGHT, emissive: 0x6b4f00, emissiveIntensity: 0.6, roughness: 0.45 })

    constructor(private container: HTMLElement, private kit: DigitalKit, private handlers: KitSceneHandlers) {
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
        this.renderer.outputColorSpace = THREE.SRGBColorSpace
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping
        this.renderer.shadowMap.enabled = true
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
        this.renderer.domElement.style.touchAction = 'none'
        this.renderer.domElement.style.display = 'block'
        container.appendChild(this.renderer.domElement)

        const pmrem = new THREE.PMREMGenerator(this.renderer)
        const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
        this.scene.environment = environment
        this.snapScene.environment = environment
        this.disposables.push(environment, pmrem, this.stepMaterial, this.focusMaterial)

        this.scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3226, 0.6))
        const sun = new THREE.DirectionalLight(0xffffff, 1.6)
        sun.position.set(4, 9, 6)
        sun.castShadow = true
        sun.shadow.mapSize.set(1024, 1024)
        sun.shadow.camera.left = -4
        sun.shadow.camera.right = 4
        sun.shadow.camera.top = 6
        sun.shadow.camera.bottom = -2
        this.scene.add(sun)
        const snapSun = new THREE.DirectionalLight(0xffffff, 1.5)
        snapSun.position.set(4, 9, 6)
        this.snapScene.add(new THREE.HemisphereLight(0xffffff, 0x3a3226, 0.8), snapSun)

        this.ground = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), new THREE.ShadowMaterial({ opacity: 0.28 }))
        this.ground.rotation.x = -Math.PI / 2
        this.ground.receiveShadow = true
        this.modelRoot.add(this.ground)

        this.scene.add(this.runnerRoot, this.modelRoot)
        this.buildRunners()
        this.buildModel()
        this.applyPlacements({})

        this.controls = new OrbitControls(this.camera, this.renderer.domElement)
        this.controls.enableDamping = !this.reducedMotion
        this.controls.minDistance = 3
        this.controls.maxDistance = 40
        this.controls.autoRotateSpeed = 1.6
        this.controls.addEventListener('change', () => {
            this.clampPan()
            this.cameraChanged = true
        })
        this.controls.addEventListener('start', () => {
            this.userMoved = true
            this.userControlling = true
        })
        this.controls.addEventListener('end', () => {
            this.userControlling = false
            this.userControlEndAt = performance.now()
        })

        const canvas = this.renderer.domElement
        //擺姿勢的拖曳要比鏡頭控制先判斷，所以掛在外層容器的捕獲階段
        container.addEventListener('pointerdown', this.handlePointerDown, true)
        canvas.addEventListener('pointerup', this.handlePointerUp)
        canvas.addEventListener('pointercancel', this.handlePointerUp)
        canvas.addEventListener('pointermove', this.handlePointerMove)
        canvas.addEventListener('pointerleave', this.handlePointerLeave)
        //有指標或鍵盤操作就恢復呼吸動畫（停手太久會停）
        window.addEventListener('pointerdown', this.markActivity, { passive: true })
        window.addEventListener('pointermove', this.markActivity, { passive: true })
        window.addEventListener('wheel', this.markActivity, { passive: true })
        window.addEventListener('keydown', this.markActivity)
        this.resizeObserver = new ResizeObserver(() => this.resize())
        this.resizeObserver.observe(container)
        //捲出視窗外（例如公開展示頁往下捲）就不重畫，回來時補畫一次
        if (typeof IntersectionObserver !== 'undefined') {
            this.intersectionObserver = new IntersectionObserver(([entry]) => {
                this.inView = !!entry?.isIntersecting
                if (this.inView) this.dirty = true
            })
            this.intersectionObserver.observe(container)
        }
        this.resize()
        this.loop()
    }

    // ---------- 建立物件 ----------

    private geometryFor(shape: KitShape): THREE.BufferGeometry {
        const key = JSON.stringify(shape)
        const cached = this.geometryCache.get(key)
        if (cached) return cached
        let geometry: THREE.BufferGeometry
        switch (shape.kind) {
            case 'box':
                geometry = shape.radius
                    ? new RoundedBoxGeometry(shape.size[0], shape.size[1], shape.size[2], 4, Math.min(shape.radius, Math.min(...shape.size) / 2 - 0.001))
                    : new THREE.BoxGeometry(...shape.size)
                break
            case 'cylinder':
                geometry = new THREE.CylinderGeometry(shape.radiusTop, shape.radiusBottom, shape.height, 32)
                break
            case 'sphere':
                geometry = new THREE.SphereGeometry(shape.radius, 32, 18)
                break
            case 'capsule':
                geometry = new THREE.CapsuleGeometry(shape.radius, shape.length, 8, 18)
                break
        }
        this.geometryCache.set(key, geometry)
        return geometry
    }

    private fixedMaterial(piece: KitPiece) {
        const material = new THREE.MeshPhysicalMaterial({
            color: piece.fixedColor,
            roughness: 0.35,
            clearcoat: 0.5,
            emissive: piece.glow ? piece.fixedColor : 0x000000,
            emissiveIntensity: piece.glow ? 0.9 : 0,
        })
        this.disposables.push(material)
        return material
    }

    private plasticMaterial(runner: KitRunner) {
        const existing = this.plasticMaterials.get(runner.id)
        if (existing) return existing
        const material = new THREE.MeshPhysicalMaterial({ color: runner.color, ...FINISH_SETTINGS.plastic })
        this.plasticMaterials.set(runner.id, material)
        this.disposables.push(material)
        return material
    }

    private runnerOf(part: KitPart) {
        return this.kit.runners.find(item => item.id === part.runner) ?? this.kit.runners[0]!
    }

    // 依零件的形狀組出一組網格；paintMaterial 依塗裝區決定可上色部分用哪個材質，fixedColor 的部分用固定顏色
    private buildPartGroup(part: KitPart, paintMaterial: (zone: string) => THREE.Material) {
        const group = new THREE.Group()
        const meshes: THREE.Mesh[] = []
        part.pieces.forEach((piece, index) => {
            const zone = zoneOf(piece)
            const mesh = new THREE.Mesh(this.geometryFor(piece.shape), zone === null ? this.fixedMaterial(piece) : paintMaterial(zone))
            mesh.position.set(...(piece.position ?? [0, 0, 0]))
            mesh.rotation.copy(toRadians(piece.rotation))
            mesh.castShadow = true
            mesh.userData = { partId: part.id, piece: index, zone }
            group.add(mesh)
            meshes.push(mesh)
        })
        return { group, meshes }
    }

    private buildRunners() {
        for (const runner of this.kit.runners) {
            const group = new THREE.Group()
            const material = this.plasticMaterial(runner)
            const [width, height] = runner.size
            const bar = (length: number, horizontal: boolean, x: number, y: number) => {
                const mesh = new THREE.Mesh(
                    new THREE.BoxGeometry(horizontal ? length + BAR_THICKNESS : BAR_THICKNESS, horizontal ? BAR_THICKNESS : length + BAR_THICKNESS, BAR_THICKNESS),
                    material,
                )
                this.disposables.push(mesh.geometry)
                mesh.position.set(x, y, 0)
                group.add(mesh)
            }
            bar(width, true, 0, height / 2)
            bar(width, true, 0, -height / 2)
            bar(height, false, -width / 2, 0)
            bar(height, false, width / 2, 0)
            for (const inner of runner.bars) {
                if (inner.axis === 'h') bar(width, true, 0, inner.at)
                else bar(height, false, inner.at, 0)
            }
            group.add(this.createLabel(runner.id, 0.7, new THREE.Vector3(-width / 2 + 0.05, height / 2 + 0.42, 0), '#f2f1ec'))

            for (const part of this.kit.parts.filter(item => item.runner === runner.id)) {
                const { group: partGroup } = this.buildPartGroup(part, () => material)
                partGroup.position.set(part.runnerPosition[0], part.runnerPosition[1], 0)
                partGroup.rotation.copy(toRadians(part.runnerRotation))
                group.add(partGroup)
                this.runnerParts.set(part.id, partGroup)
                //零件編號放在零件左上角，上方空間不夠（會壓到外框）時改放左下角
                const box = new THREE.Box3().setFromObject(partGroup)
                const labelY = box.max.y + 0.3 < height / 2 ? box.max.y + 0.14 : box.min.y - 0.14
                group.add(this.createLabel(part.code, 0.32, new THREE.Vector3(box.min.x - 0.05, labelY, 0.2), '#f0c419'))

                part.gates.forEach((gate, index) => {
                    const { from, to } = computeKitGateSegment(runner, part, gate)
                    const start = new THREE.Vector3(from[0], from[1], 0)
                    const end = new THREE.Vector3(to[0], to[1], 0)
                    const visual = this.cylinderBetween(start, end, GATE_RADIUS, material)
                    //點擊判定用的粗圓柱不畫出來（材質 visible: false 不進繪製，Raycaster 不看材質照樣點得到）
                    const hitMaterial = new THREE.MeshBasicMaterial({ visible: false })
                    this.disposables.push(hitMaterial)
                    const hit = this.cylinderBetween(start, end, GATE_HIT_RADIUS, hitMaterial)
                    const key = gateKey(part.id, index)
                    hit.userData = { gateKey: key }
                    //剪斷後留在料架上的一小截湯口
                    const direction = start.clone().sub(end).normalize()
                    const stub = this.cylinderBetween(end, end.clone().add(direction.multiplyScalar(0.12)), GATE_RADIUS * 1.2, material)
                    stub.visible = false
                    group.add(visual, hit, stub)
                    this.gates.set(key, { visual, hit, stub, runner, cutPoint: start.clone() })
                })
            }
            this.runnerRoot.add(group)
            this.runnerGroups.set(runner.id, group)
        }
    }

    private cylinderBetween(start: THREE.Vector3, end: THREE.Vector3, radius: number, material: THREE.Material) {
        const length = Math.max(0.01, start.distanceTo(end))
        const geometry = new THREE.CylinderGeometry(radius, radius, length, 12)
        this.disposables.push(geometry)
        const mesh = new THREE.Mesh(geometry, material)
        mesh.position.copy(start).add(end).multiplyScalar(0.5)
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize())
        return mesh
    }

    private createLabel(text: string, height: number, position: THREE.Vector3, color: string) {
        const canvas = document.createElement('canvas')
        canvas.width = 128
        canvas.height = 64
        const ctx = canvas.getContext('2d')
        if (ctx) {
            ctx.font = '700 44px Arial, sans-serif'
            ctx.textBaseline = 'middle'
            ctx.lineWidth = 8
            ctx.strokeStyle = 'rgba(20,20,20,0.85)'
            ctx.strokeText(text, 8, 34)
            ctx.fillStyle = color
            ctx.fillText(text, 8, 34)
        }
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        const material = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true })
        this.disposables.push(texture, material)
        const sprite = new THREE.Sprite(material)
        sprite.center.set(0, 0.5)
        sprite.scale.set(height * 2, height, 1)
        sprite.position.copy(position)
        sprite.renderOrder = 10
        return sprite
    }

    private buildModel() {
        for (const part of this.kit.parts) {
            const color = this.runnerOf(part).color
            const materials = new Map<string, THREE.MeshPhysicalMaterial>()
            const materialFor = (zone: string) => {
                let material = materials.get(zone)
                if (!material) {
                    material = new THREE.MeshPhysicalMaterial({ color, ...FINISH_SETTINGS.plastic })
                    this.disposables.push(material)
                    materials.set(zone, material)
                }
                return material
            }
            const { group, meshes } = this.buildPartGroup(part, materialFor)
            group.visible = false
            //湯口痕跟零件的主要顏色（第一個塗裝區）
            group.add(this.buildNubs(part, materials.values().next().value ?? materialFor('')))
            this.modelRoot.add(group)
            this.modelParts.set(part.id, { group, materials, meshes })
        }
    }

    // 湯口痕：湯口在板件上的位置換回零件座標（板件上的旋轉反過來），各放一個小凸點；另外放較大、不畫出來的球方便點
    private buildNubs(part: KitPart, material: THREE.Material) {
        const group = new THREE.Group()
        const inverse = new THREE.Quaternion().setFromEuler(toRadians(part.runnerRotation)).invert()
        const visualGeometry = new THREE.SphereGeometry(NUB_RADIUS, 12, 8)
        const hitGeometry = new THREE.SphereGeometry(NUB_HIT_RADIUS, 8, 6)
        const hitMaterial = new THREE.MeshBasicMaterial({ visible: false })
        this.disposables.push(visualGeometry, hitGeometry, hitMaterial)
        for (const gate of part.gates) {
            const position = new THREE.Vector3(gate.at[0], gate.at[1], 0).applyQuaternion(inverse)
            const visual = new THREE.Mesh(visualGeometry, material)
            const hit = new THREE.Mesh(hitGeometry, hitMaterial)
            visual.position.copy(position)
            hit.position.copy(position)
            hit.userData = { nubPart: part.id }
            group.add(visual, hit)
        }
        this.nubs.set(part.id, group)
        return group
    }

    // ---------- 擺姿勢：每個零件實際的位置 = 往上各層關節的旋轉 × 組裝位置 ----------

    private jointMatrix(part: KitPart, angle: number) {
        const joint = part.joint!
        const [px, py, pz] = joint.pivot ?? part.attach.position
        const axis = new THREE.Vector3(...joint.axis).normalize()
        return new THREE.Matrix4().makeTranslation(px, py, pz)
            .multiply(new THREE.Matrix4().makeRotationAxis(axis, angle * DEG))
            .multiply(new THREE.Matrix4().makeTranslation(-px, -py, -pz))
    }

    private placementMatrix(part: KitPart, poses: Record<string, number>) {
        const chain: KitPart[] = []
        let current: KitPart | undefined = part
        while (current && chain.length <= this.kit.parts.length) {
            chain.unshift(current)
            const parentId: string | null = current.attach.parent
            current = parentId ? this.kit.parts.find(item => item.id === parentId) : undefined
        }
        const matrix = new THREE.Matrix4()
        for (const item of chain) {
            const angle = poses[item.id] ?? 0
            if (item.joint && angle) matrix.multiply(this.jointMatrix(item, angle))
        }
        const rest = new THREE.Matrix4().compose(
            new THREE.Vector3(...part.attach.position),
            new THREE.Quaternion().setFromEuler(toRadians(part.attach.rotation)),
            new THREE.Vector3(1, 1, 1),
        )
        return matrix.multiply(rest)
    }

    private currentPoses(): Record<string, number> {
        const poses = { ...(this.state?.progress.poses ?? {}) }
        if (this.poseDrag) poses[this.poseDrag.partId] = this.poseDrag.angle
        return poses
    }

    private applyPlacements(poses: Record<string, number>) {
        for (const part of this.kit.parts) {
            const position = new THREE.Vector3()
            const quaternion = new THREE.Quaternion()
            this.placementMatrix(part, poses).decompose(position, quaternion, new THREE.Vector3())
            this.placements.set(part.id, { position, quaternion })
            const group = this.modelParts.get(part.id)?.group
            if (!group) continue
            group.quaternion.copy(quaternion)
            if (!this.attaching.has(part.id)) group.position.copy(position)
        }
        if (this.ghost) this.placeAt(this.ghost.group, this.ghost.partId)
        this.dirty = true
    }

    private placeAt(group: THREE.Object3D, partId: string) {
        const placement = this.placements.get(partId)
        if (!placement) return
        group.position.copy(placement.position)
        group.quaternion.copy(placement.quaternion)
    }

    // ---------- 依狀態更新 ----------

    update(state: KitSceneState) {
        const previous = this.state
        this.state = state
        this.markActivity()
        const animate = !!previous && !this.reducedMotion
        const view = state.stage === 'build' ? state.view ?? 'model' : 'model'
        this.applyPlacements(this.currentPoses())
        if (view !== this.view) {
            this.view = view
            this.runnerRoot.visible = view === 'runner'
            this.modelRoot.visible = view === 'model'
            this.applyControlMode()
            this.fitView()
        }

        const cut = new Set(state.progress.cutGates)
        const wasCut = new Set(previous?.progress.cutGates ?? state.progress.cutGates)
        for (const [key, gate] of this.gates) {
            const isCut = cut.has(key)
            if (isCut && !wasCut.has(key) && animate && view === 'runner') this.animateGateCut(gate)
            gate.visual.visible = !isCut
            gate.hit.visible = !isCut
            gate.stub.visible = isCut
        }
        if (this.hoveredGate && cut.has(this.hoveredGate)) this.hoveredGate = null
        const focus = state.stage === 'build' && state.focusPart ? this.kit.parts.find(part => part.id === state.focusPart) : null
        this.focusGates = new Set(focus ? focus.gates.map((_, index) => gateKey(focus.id, index)).filter(key => !cut.has(key)) : [])
        this.refreshGateMaterials()
        this.syncFocusGlow(focus && !isPartFree(focus, cut) ? focus : null)

        for (const part of this.kit.parts) {
            const runnerPart = this.runnerParts.get(part.id)
            if (runnerPart) {
                const free = isPartFree(part, cut)
                const wasFree = previous ? isPartFree(part, previous.progress.cutGates) : free
                if (free && !wasFree && animate && view === 'runner') this.animateDrop(runnerPart)
                else if (!this.dropping.has(runnerPart.uuid)) runnerPart.visible = !free
            }
            const model = this.modelParts.get(part.id)
            if (model) {
                const assembled = state.progress.assembled.includes(part.id)
                const wasAssembled = previous?.progress.assembled.includes(part.id) ?? assembled
                if (assembled && !wasAssembled && animate) this.animateAttach(part, model.group)
                model.group.visible = assembled
                const nubs = this.nubs.get(part.id)
                if (nubs) nubs.visible = !(state.progress.sanded ?? []).includes(part.id)
                this.applyPaint(part, model, state)
            }
        }

        this.syncGhost(state)
        this.syncDecals(state)
        this.controls.autoRotate = state.stage === 'done' && state.autoRotate !== false && !this.reducedMotion
        this.dirty = true
    }

    private applyPaint(part: KitPart, model: ModelPart, state: KitSceneState) {
        const runnerColor = this.runnerOf(part).color
        const partSelected = (state.stage === 'paint' || state.stage === 'pose') && state.selectedPart === part.id
        for (const [zone, material] of model.materials) {
            const paint = getKitPaint(state.progress.paints, part.id, zone || null)
            const color = paint ? this.kit.palette.find(item => item.id === paint.color)?.hex : null
            material.color.set(color ?? runnerColor)
            material.setValues(FINISH_SETTINGS[paint ? paint.finish : 'plastic'])
            const selected = partSelected && (state.stage === 'pose' || !state.selectedZone || state.selectedZone === zone)
            material.emissive.set(selected ? 0x4a3a10 : 0x000000)
            material.needsUpdate = true
        }
    }

    private syncFocusGlow(part: KitPart | null) {
        if ((this.focusGlow?.partId ?? null) === (part?.id ?? null)) return
        if (this.focusGlow) {
            for (const { mesh, material } of this.focusGlow.meshes) mesh.material = material
            this.focusGlow.hull.removeFromParent()
            this.focusGlow.arrow.removeFromParent()
            this.focusGlow.body.dispose()
            this.focusGlow = null
        }
        const group = part ? this.runnerParts.get(part.id) : null
        if (!part || !group) return
        const body = this.plasticMaterial(this.runnerOf(part)).clone()
        body.emissive.set(FOCUS_GLOW)
        body.emissiveIntensity = 0.35
        const hull = new THREE.Group()
        const meshes: { mesh: THREE.Mesh, material: THREE.Material | THREE.Material[] }[] = []
        for (const child of group.children) {
            if (!(child instanceof THREE.Mesh)) continue
            // 只有板件塑膠色的部分換成發光材質，固定顏色的部分（眼睛、護目鏡、燈）維持原色
            if (child.userData.zone !== null) {
                meshes.push({ mesh: child, material: child.material })
                child.material = body
            }
            // 外殼往外撐固定厚度（依各軸尺寸換算縮放），細長零件的光暈也一樣粗
            const geometry = child.geometry as THREE.BufferGeometry
            if (!geometry.boundingBox) geometry.computeBoundingBox()
            const size = geometry.boundingBox!.getSize(new THREE.Vector3())
            for (const layer of GLOW_LAYERS) {
                const shell = new THREE.Mesh(geometry, layer.soft ? this.glowSoftMaterial : this.glowMaterial)
                shell.position.copy(child.position)
                shell.rotation.copy(child.rotation)
                const grow = (length: number) => 1 + layer.thickness * 2 / Math.max(length, 0.01)
                shell.scale.set(grow(size.x), grow(size.y), grow(size.z))
                shell.renderOrder = layer.soft ? -2 : -1
                shell.raycast = () => {} // 光暈不擋點擊湯口
                hull.add(shell)
            }
        }
        group.add(hull)
        // 箭頭放在板件上（不跟零件一起旋轉，永遠朝下指），位置在零件正上方
        const runnerGroup = group.parent!
        runnerGroup.updateMatrixWorld(true)
        const box = new THREE.Box3().setFromObject(group)
        const top = runnerGroup.worldToLocal(new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, box.max.z))
        const arrow = this.createFocusArrow()
        const arrowY = top.y + 0.18
        arrow.position.set(top.x, arrowY, top.z + 0.15)
        runnerGroup.add(arrow)
        this.focusGlow = { partId: part.id, hull, arrow, arrowY, body, meshes }
        this.dirty = true
    }

    // 朝下的箭頭（三角錐＋短柄），尖端在原點；不參與點擊判定
    private createFocusArrow() {
        const arrow = new THREE.Group()
        const head = new THREE.Mesh(this.focusArrowGeometry.head, this.arrowMaterial)
        head.rotation.x = Math.PI
        head.position.y = 0.21
        const shaft = new THREE.Mesh(this.focusArrowGeometry.shaft, this.arrowMaterial)
        shaft.position.y = 0.6
        for (const mesh of [head, shaft]) {
            mesh.raycast = () => {}
            mesh.renderOrder = 2
            arrow.add(mesh)
        }
        return arrow
    }

    private refreshGateMaterials() {
        for (const [key, gate] of this.gates) {
            gate.visual.material = key === this.hoveredGate
                ? this.highlightMaterial
                : this.focusGates.has(key) ? this.focusMaterial : this.plasticMaterial(gate.runner)
        }
        this.dirty = true
    }

    private syncGhost(state: KitSceneState) {
        const partId = state.stage === 'build' && state.showGhost ? state.selectedPart : null
        if (this.ghost?.partId === partId) return
        if (this.ghost) {
            this.modelRoot.remove(this.ghost.group)
            this.ghost.arrow.removeFromParent()
            this.ghost.material.dispose()
            this.ghost = null
        }
        const part = partId ? this.kit.parts.find(item => item.id === partId) : null
        if (!part) return
        const material = new THREE.MeshBasicMaterial({ color: HIGHLIGHT, transparent: true, opacity: 0.45, depthWrite: false })
        const { group, meshes } = this.buildPartGroup(part, () => material)
        for (const mesh of meshes) {
            mesh.material = material
            mesh.castShadow = false
            mesh.userData = { ghost: part.id }
        }
        this.placeAt(group, part.id)
        group.renderOrder = 5
        this.modelRoot.add(group)
        // 安裝位置上方也放浮動箭頭（跟板件上要剪的零件同一種），一眼看出要點、要拖到哪裡
        this.modelRoot.updateMatrixWorld(true)
        const box = new THREE.Box3().setFromObject(group)
        const top = this.modelRoot.worldToLocal(new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2))
        const arrow = this.createFocusArrow()
        const arrowY = top.y + 0.2
        arrow.position.set(top.x, arrowY, top.z)
        this.modelRoot.add(arrow)
        this.ghost = { partId: part.id, group, material, arrow, arrowY }
    }

    private decalTexture(decal: KitDecal) {
        const cached = this.decalTextures.get(decal.id)
        if (cached) return cached
        const texture = new THREE.CanvasTexture(createKitDecalCanvas(decal))
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        this.decalTextures.set(decal.id, texture)
        return texture
    }

    // 水貼掛在零件底下，擺姿勢時跟著零件動
    private syncDecals(state: KitSceneState) {
        const wanted = new Map(state.progress.decals.map(decal => [decal.uid, decal]))
        for (const [uid, entry] of this.decalMeshes) {
            const decal = wanted.get(uid)
            if (!decal || JSON.stringify(decal) !== entry.signature) {
                entry.mesh.removeFromParent()
                entry.mesh.geometry.dispose()
                ;(entry.mesh.material as THREE.Material).dispose()
                this.decalMeshes.delete(uid)
            }
        }
        this.modelRoot.updateMatrixWorld(true)
        for (const decal of wanted.values()) {
            if (!this.decalMeshes.has(decal.uid)) {
                const created = this.createDecalMesh(decal)
                if (created) this.decalMeshes.set(decal.uid, { mesh: created, signature: JSON.stringify(decal), partId: decal.partId })
            }
            const entry = this.decalMeshes.get(decal.uid)
            if (entry) {
                const material = entry.mesh.material as THREE.MeshStandardMaterial
                const selected = state.stage === 'decal' && state.selectedDecal === decal.uid
                material.emissive.set(selected ? 0x554400 : 0x000000)
            }
        }
    }

    private createDecalMesh(placed: KitPlacedDecal) {
        const decal = this.kit.decals.find(item => item.id === placed.decalId)
        const model = this.modelParts.get(placed.partId)
        const target = model?.meshes[placed.piece]
        if (!decal || !model || !target) return null
        const position = model.group.localToWorld(new THREE.Vector3(...placed.position))
        const normal = new THREE.Vector3(...placed.normal).transformDirection(model.group.matrixWorld).normalize()
        const helper = new THREE.Object3D()
        helper.position.copy(position)
        helper.lookAt(position.clone().add(normal))
        helper.rotateZ(placed.angle * DEG)
        const depth = Math.min(placed.size * 0.6, 0.5)
        const size = new THREE.Vector3(placed.size * decal.aspect, placed.size, depth)
        //像實體水貼一樣整張貼上去：投影到這個零件的所有部位（例如胸口徽章旁的胸甲側片、胸口本體），不會只剩點到的那一塊、超出的部分被裁掉或被旁邊的部位擋住
        //只投影到同一個零件，擺姿勢時水貼跟著零件動
        const pieces = model.meshes
            .map(mesh => keepFacingTriangles(new DecalGeometry(mesh, position, helper.rotation, size), normal))
            .filter((piece) => {
                if (piece.getAttribute('position').count) return true
                piece.dispose()
                return false
            })
        const geometry = (pieces.length > 1 ? mergeGeometries(pieces) : pieces[0]) ?? new DecalGeometry(target, position, helper.rotation, size)
        if (pieces.length > 1) for (const piece of pieces) piece.dispose()
        //DecalGeometry 產生的是世界座標，換成零件座標後掛到零件底下
        geometry.applyMatrix4(model.group.matrixWorld.clone().invert())
        const material = new THREE.MeshStandardMaterial({
            map: this.decalTexture(decal),
            transparent: true,
            depthTest: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -4,
            roughness: 0.4,
        })
        const mesh = new THREE.Mesh(geometry, material)
        mesh.userData = { decalUid: placed.uid }
        mesh.renderOrder = 2
        model.group.add(mesh)
        return mesh
    }

    // ---------- 動畫 ----------

    private animateDrop(group: THREE.Group) {
        const startY = group.position.y
        const startZ = group.position.z
        const update = (t: number) => {
            group.position.y = startY - easeOut(t) * 1.4
            group.position.z = startZ + easeOut(t) * 1.2
            group.scale.setScalar(1 - t * 0.35)
        }
        this.dropping.add(group.uuid)
        this.tweens.push({
            start: performance.now(),
            duration: ANIMATION_MS,
            update,
            done: () => {
                this.dropping.delete(group.uuid)
                group.visible = false
                group.position.y = startY
                group.position.z = startZ
                group.scale.setScalar(1)
            },
        })
    }

    // 剪斷湯口：剪口冒出火花，被剪下的那截湯口彈飛淡出
    private animateGateCut(gate: { visual: THREE.Mesh, cutPoint: THREE.Vector3 }) {
        const parent = gate.visual.parent
        if (!parent) return
        const pieceMaterial = (gate.visual.material as THREE.Material).clone()
        pieceMaterial.transparent = true
        const piece = new THREE.Mesh(gate.visual.geometry, pieceMaterial)
        piece.position.copy(gate.visual.position)
        piece.quaternion.copy(gate.visual.quaternion)
        const sparkMaterial = new THREE.MeshBasicMaterial({ color: HIGHLIGHT, transparent: true, depthTest: false })
        const sparkGeometry = new THREE.OctahedronGeometry(0.05)
        const flash = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 10), sparkMaterial)
        flash.position.copy(gate.cutPoint)
        flash.renderOrder = 11
        const sparks = Array.from({ length: 8 }, (_, index) => {
            const spark = new THREE.Mesh(sparkGeometry, sparkMaterial)
            spark.position.copy(gate.cutPoint)
            spark.renderOrder = 11
            const angle = (index / 8) * Math.PI * 2 + Math.random() * 0.4
            return { spark, velocity: new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0.6).multiplyScalar(0.5 + Math.random() * 0.4) }
        })
        parent.add(piece, flash, ...sparks.map(item => item.spark))
        const start = piece.position.clone()
        const startQuaternion = piece.quaternion.clone()
        const spin = (Math.random() - 0.5) * 6
        this.tweens.push({
            start: performance.now(),
            duration: 620,
            update: (t) => {
                piece.position.set(start.x + t * 0.35, start.y + t * 0.5 - t * t * 1.6, start.z + t * 0.9)
                piece.quaternion.copy(startQuaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin * t))
                pieceMaterial.opacity = 1 - t
                flash.scale.setScalar(1 + t * 3)
                sparkMaterial.opacity = 1 - easeOut(t)
                for (const { spark, velocity } of sparks) spark.position.copy(gate.cutPoint).addScaledVector(velocity, easeOut(t))
            },
            done: () => {
                parent.remove(piece, flash, ...sparks.map(item => item.spark))
                pieceMaterial.dispose()
                sparkMaterial.dispose()
                sparkGeometry.dispose()
                flash.geometry.dispose()
            },
        })
    }

    private animateAttach(part: KitPart, group: THREE.Group) {
        const target = () => this.placements.get(part.id)?.position ?? new THREE.Vector3(...part.attach.position)
        const from = target().clone().add(new THREE.Vector3(0, 1.4, 2.2))
        this.attaching.add(part.id)
        this.tweens.push({
            start: performance.now(),
            duration: ANIMATION_MS,
            update: (t) => {
                group.position.lerpVectors(from, target(), easeOut(t))
                group.scale.setScalar(0.7 + 0.3 * easeOut(t))
            },
            done: () => {
                this.attaching.delete(part.id)
                group.position.copy(target())
                group.scale.setScalar(1)
            },
        })
    }

    // ---------- 畫面大小與鏡頭 ----------

    private layoutRunners() {
        const stacked = this.camera.aspect < 1.1
        if (stacked === this.stacked) return false
        this.stacked = stacked
        const gap = 0.9
        const runners = this.kit.runners
        const total = runners.reduce((sum, runner) => sum + (stacked ? runner.size[1] : runner.size[0]), 0) + gap * (runners.length - 1)
        let cursor = -total / 2
        for (const runner of runners) {
            const group = this.runnerGroups.get(runner.id)
            const span = stacked ? runner.size[1] : runner.size[0]
            if (group) group.position.set(stacked ? 0 : cursor + span / 2, stacked ? -(cursor + span / 2) : 0, 0)
            cursor += span + gap
        }
        return true
    }

    // 整個模型（含還沒裝上的零件）的範圍，鏡頭依這個對焦，組裝過程中畫面不會一直跳
    private modelBox() {
        const box = new THREE.Box3()
        for (const part of this.kit.parts) {
            const group = this.modelParts.get(part.id)?.group
            if (!group) continue
            const wasVisible = group.visible
            group.visible = true
            box.expandByObject(group)
            group.visible = wasVisible
        }
        return box
    }

    // 板件是平的：單指（左鍵）拖曳改成移動畫面、不旋轉，往上滑就能看到下面的板件；模型照常旋轉
    private applyControlMode() {
        const flat = this.view === 'runner'
        this.controls.enableRotate = !flat
        this.controls.touches.ONE = flat ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE
        this.controls.mouseButtons.LEFT = flat ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE
    }

    // 鏡頭的投影往上／下偏移，讓畫面中心落在上下工具列之間的可見區域
    private applyViewOffset() {
        const width = this.container.clientWidth
        const height = this.container.clientHeight
        if (!width || !height) return
        const shift = (this.insets.bottom - this.insets.top) / 2
        if (shift) this.camera.setViewOffset(width, height, 0, shift, width, height)
        else this.camera.clearViewOffset()
        this.camera.updateProjectionMatrix()
        this.dirty = true
    }

    // 移動畫面時鏡頭中心不超出範圍：超出就把鏡頭和中心一起拉回來（角度、距離不變）
    private clampPan() {
        if (this.panBounds.isEmpty()) return
        const target = this.controls.target
        const clamped = this.panBounds.clampPoint(target, new THREE.Vector3())
        if (clamped.equals(target)) return
        const delta = clamped.sub(target)
        target.add(delta)
        this.camera.position.add(delta)
    }

    setInsets(top: number, bottom: number) {
        const height = this.container.clientHeight
        //工具列加起來太高（畫面很矮）時不扣，避免取景縮成一點
        const next = height && top + bottom < height * 0.7 ? { top: Math.max(0, top), bottom: Math.max(0, bottom) } : { top: 0, bottom: 0 }
        if (Math.abs(next.top - this.insets.top) + Math.abs(next.bottom - this.insets.bottom) < 1) return
        this.insets = next
        this.applyViewOffset()
        //使用者還沒自己調過鏡頭才重新取景，不打斷正在看的角度
        if (!this.userMoved) this.fitView()
    }

    private fitView() {
        const box = new THREE.Box3()
        if (this.view === 'runner') {
            for (const group of this.runnerGroups.values()) box.expandByObject(group)
        } else {
            box.copy(this.modelBox())
        }
        if (box.isEmpty()) return
        this.panBounds.copy(box)
        const center = box.getCenter(new THREE.Vector3())
        const size = box.getSize(new THREE.Vector3())
        const halfFov = (this.camera.fov * DEG) / 2
        //上下工具列蓋住的部分不算可見高度
        const height = this.container.clientHeight
        const visible = height ? Math.max(0.3, (height - this.insets.top - this.insets.bottom) / height) : 1
        const distance = Math.max(size.y / 2 / (Math.tan(halfFov) * visible), size.x / 2 / (Math.tan(halfFov) * this.camera.aspect)) * 1.12 + size.z / 2
        const direction = this.view === 'runner' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0.45, 0.28, 1).normalize()
        this.camera.position.copy(center).add(direction.multiplyScalar(distance))
        this.controls.target.copy(center)
        this.controls.update()
        this.userMoved = false
        this.dirty = true
    }

    private resize() {
        const width = this.container.clientWidth
        const height = this.container.clientHeight
        if (!width || !height) return
        this.renderer.setSize(width, height, false)
        this.renderer.domElement.style.width = '100%'
        this.renderer.domElement.style.height = '100%'
        this.camera.aspect = width / height
        this.applyViewOffset()
        this.layoutRunners()
        this.fitView()
    }

    resetView() {
        this.fitView()
    }

    // ---------- 點擊與拖曳 ----------

    private setPointer(clientX: number, clientY: number) {
        const rect = this.renderer.domElement.getBoundingClientRect()
        this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
        this.raycaster.setFromCamera(this.pointer, this.camera)
    }

    private intersect(event: { clientX: number, clientY: number }, objects: THREE.Object3D[]) {
        this.setPointer(event.clientX, event.clientY)
        return this.raycaster.intersectObjects(objects, true).filter(hit => this.isShown(hit.object))
    }

    private isShown(object: THREE.Object3D) {
        let current: THREE.Object3D | null = object
        while (current) {
            if (!current.visible) return false
            current = current.parent
        }
        return true
    }

    // 指標下的模型表面：零件、形狀與零件座標的位置、法線（貼水貼、移動水貼用）
    private surfaceAt(event: { clientX: number, clientY: number }): KitSurfaceHit | null {
        const hit = this.intersect(event, this.modelMeshes())[0]
        const partId = hit?.object.userData.partId as string | undefined
        const model = partId ? this.modelParts.get(partId) : null
        if (!hit || !partId || !model || !hit.face) return null
        const local = model.group.worldToLocal(hit.point.clone())
        const worldNormal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
        const localNormal = worldNormal.transformDirection(model.group.matrixWorld.clone().invert()).normalize()
        const round = (value: number) => Math.round(value * 10000) / 10000
        return {
            partId,
            piece: hit.object.userData.piece as number,
            position: [round(local.x), round(local.y), round(local.z)],
            normal: [round(localNormal.x), round(localNormal.y), round(localNormal.z)],
        }
    }

    // 選取中水貼在畫面上的位置，給工作台畫縮放、旋轉的把手；水貼轉到背面或不存在時 null
    getDecalScreen(uid: string): KitDecalScreen | null {
        const placed = this.state?.progress.decals.find(decal => decal.uid === uid)
        const decal = placed ? this.kit.decals.find(item => item.id === placed.decalId) : null
        const model = placed ? this.modelParts.get(placed.partId) : null
        if (!placed || !decal || !model) return null
        const center = model.group.localToWorld(new THREE.Vector3(...placed.position))
        const normal = new THREE.Vector3(...placed.normal).transformDirection(model.group.matrixWorld).normalize()
        if (normal.dot(this.camera.position.clone().sub(center)) <= 0) return null
        const helper = new THREE.Object3D()
        helper.position.copy(center)
        helper.lookAt(center.clone().add(normal))
        helper.rotateZ(placed.angle * DEG)
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(helper.quaternion)
        const edge = center.clone().addScaledVector(up, (placed.size * Math.max(decal.aspect, 1)) / 2)
        const size = this.renderer.getSize(new THREE.Vector2())
        const toScreen = (point: THREE.Vector3) => {
            const ndc = point.clone().project(this.camera)
            return { x: (ndc.x + 1) / 2 * size.x, y: (1 - ndc.y) / 2 * size.y }
        }
        const c = toScreen(center)
        const e = toScreen(edge)
        return { x: c.x, y: c.y, radius: Math.max(14, Math.hypot(e.x - c.x, e.y - c.y)), upAngle: Math.atan2(e.y - c.y, e.x - c.x) / DEG }
    }

    // 指標下看得到的水貼：被模型擋住（貼在背面）的不算；水貼網格跟模型表面同一個平面，距離容許一點誤差
    private visibleDecalAt(event: { clientX: number, clientY: number }) {
        const decalHit = this.intersect(event, [...this.decalMeshes.values()].map(entry => entry.mesh))[0]
        if (!decalHit) return null
        const modelHit = this.intersect(event, this.modelMeshes())[0]
        if (modelHit && modelHit.distance < decalHit.distance - DECAL_HIT_TOLERANCE) return null
        return decalHit.object.userData.decalUid as string
    }

    private modelMeshes() {
        return [...this.modelParts.values()].flatMap(model => model.meshes)
    }

    // 擺姿勢：點到的零件自己沒有關節時，往上找最近有關節的零件（例如拖步槍會帶動手臂）
    private jointPartAt(event: { clientX: number, clientY: number }) {
        const hit = this.intersect(event, this.modelMeshes())[0]
        let part = this.kit.parts.find(item => item.id === hit?.object.userData.partId)
        while (part && !part.joint) {
            const parentId: string | null = part.attach.parent
            part = parentId ? this.kit.parts.find(item => item.id === parentId) : undefined
        }
        return part ?? null
    }

    private handlePointerDown = (event: PointerEvent) => {
        if (event.target !== this.renderer.domElement) return
        this.pointerDown = { x: event.clientX, y: event.clientY }
        if (this.startDecalDrag(event)) return
        if (this.state?.stage !== 'pose' || this.poseDrag || !event.isPrimary) return
        const part = this.jointPartAt(event)
        if (!part) return
        const angle = this.state.progress.poses[part.id] ?? 0
        this.poseDrag = { partId: part.id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, startAngle: angle, angle, frame: 0 }
        //先關掉鏡頭控制，這次拖曳只轉關節
        this.controls.enabled = false
        this.renderer.domElement.setPointerCapture(event.pointerId)
        this.renderer.domElement.style.cursor = 'grabbing'
    }

    // 水貼：按住選取中的水貼拖動就移動位置（這次拖曳不轉鏡頭）
    private startDecalDrag(event: PointerEvent) {
        const state = this.state
        if (state?.stage !== 'decal' || !state.selectedDecal || state.placingDecal || this.decalDrag || !event.isPrimary) return false
        if (this.visibleDecalAt(event) !== state.selectedDecal) return false
        // 記住按住的位置跟水貼中心的距離，拖動時水貼不會跳到手指正下方
        const screen = this.getDecalScreen(state.selectedDecal)
        const rect = this.renderer.domElement.getBoundingClientRect()
        const offsetX = screen ? rect.left + screen.x - event.clientX : 0
        const offsetY = screen ? rect.top + screen.y - event.clientY : 0
        this.decalDrag = { uid: state.selectedDecal, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, offsetX, offsetY, moved: false, pending: null, frame: 0 }
        this.controls.enabled = false
        this.renderer.domElement.setPointerCapture(event.pointerId)
        this.renderer.domElement.style.cursor = 'grabbing'
        return true
    }

    private endDecalDrag(event: PointerEvent) {
        const drag = this.decalDrag
        if (!drag || drag.pointerId !== event.pointerId) return false
        cancelAnimationFrame(drag.frame)
        this.flushDecalMove(drag)
        this.decalDrag = null
        this.controls.enabled = true
        this.renderer.domElement.style.cursor = ''
        if (this.renderer.domElement.hasPointerCapture(event.pointerId)) this.renderer.domElement.releasePointerCapture(event.pointerId)
        if (!drag.moved) return false
        this.pointerDown = null
        return true
    }

    private flushDecalMove(drag: DecalDrag) {
        const pending = drag.pending
        drag.pending = null
        const hit = pending ? this.surfaceAt(pending) : null
        if (hit) this.handlers.onDecalMove?.(drag.uid, hit)
    }

    private handlePointerUp = (event: PointerEvent) => {
        if (this.endDecalDrag(event)) return
        const drag = this.poseDrag
        if (drag && drag.pointerId === event.pointerId) {
            cancelAnimationFrame(drag.frame)
            this.poseDrag = null
            this.controls.enabled = true
            this.renderer.domElement.style.cursor = ''
            if (this.renderer.domElement.hasPointerCapture(event.pointerId)) this.renderer.domElement.releasePointerCapture(event.pointerId)
            this.handlers.onPoseDrag?.(drag.partId, null)
            if (drag.angle !== drag.startAngle) {
                this.handlers.onPoseChange?.(drag.partId, drag.angle)
                this.pointerDown = null
                return
            }
        }
        const down = this.pointerDown
        this.pointerDown = null
        if (event.type === 'pointercancel' || !down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > TAP_MAX_MOVE) return
        this.handleTap(event)
    }

    private handlePointerMove = (event: PointerEvent) => {
        const decalDrag = this.decalDrag
        if (decalDrag && decalDrag.pointerId === event.pointerId) {
            if (!decalDrag.moved && Math.hypot(event.clientX - decalDrag.startX, event.clientY - decalDrag.startY) <= TAP_MAX_MOVE) return
            decalDrag.moved = true
            decalDrag.pending = { clientX: event.clientX + decalDrag.offsetX, clientY: event.clientY + decalDrag.offsetY }
            if (!decalDrag.frame) {
                decalDrag.frame = requestAnimationFrame(() => {
                    decalDrag.frame = 0
                    this.flushDecalMove(decalDrag)
                })
            }
            return
        }
        const drag = this.poseDrag
        if (drag && drag.pointerId === event.pointerId) {
            const part = this.kit.parts.find(item => item.id === drag.partId)
            const joint = part?.joint
            if (!joint) return
            //繞垂直軸的關節左右拖，其他上下拖
            const vertical = Math.abs(joint.axis[1]) >= Math.max(Math.abs(joint.axis[0]), Math.abs(joint.axis[2]))
            const delta = vertical ? event.clientX - drag.startX : drag.startY - event.clientY
            const angle = Math.round(Math.min(joint.max, Math.max(joint.min, drag.startAngle + delta * POSE_DEGREES_PER_PIXEL)) * 10) / 10
            //拖動中只在畫面裡套用；面板顯示的角度每一格畫面最多更新一次，放開時才回報存檔
            if (angle !== drag.angle) {
                drag.angle = angle
                this.applyPlacements(this.currentPoses())
                if (!drag.frame) {
                    drag.frame = requestAnimationFrame(() => {
                        drag.frame = 0
                        if (this.poseDrag === drag) this.handlers.onPoseDrag?.(drag.partId, drag.angle)
                    })
                }
            }
            return
        }
        if (event.pointerType !== 'mouse' || this.pointerDown) return
        if (this.view === 'runner' && this.state?.stage === 'build') {
            const hit = this.intersect(event, [...this.gates.values()].map(gate => gate.hit))[0]
            this.setHoveredGate((hit?.object.userData.gateKey as string | undefined) ?? null)
        } else if (this.state?.stage === 'pose') {
            this.renderer.domElement.style.cursor = this.jointPartAt(event) ? 'grab' : ''
        }
    }

    private handlePointerLeave = () => {
        if (!this.poseDrag) this.setHoveredGate(null)
    }

    private setHoveredGate(key: string | null) {
        if (key === this.hoveredGate) return
        this.hoveredGate = key
        this.refreshGateMaterials()
        this.renderer.domElement.style.cursor = key ? 'pointer' : ''
    }

    private handleTap(event: PointerEvent) {
        const state = this.state
        if (!state) return
        if (state.stage === 'build' && this.view === 'runner') {
            const hit = this.intersect(event, [...this.gates.values()].map(gate => gate.hit))[0]
            const key = hit?.object.userData.gateKey as string | undefined
            if (key) {
                this.handlers.onGateCut?.(key)
                return
            }
            const partHit = this.intersect(event, [...this.runnerParts.values()])[0]
            const partId = partHit?.object.userData.partId as string | undefined
            if (partId) this.handlers.onRunnerPartPick?.(partId)
            return
        }
        //組裝後的階段：點到湯口痕就打磨（優先於其他操作）
        if (state.stage === 'build' || state.stage === 'paint' || state.stage === 'decal') {
            const nubHit = this.intersect(event, [...this.nubs.values()])[0]
            const nubPart = nubHit?.object.userData.nubPart as string | undefined
            if (nubPart) {
                this.handlers.onNubPick?.(nubPart)
                return
            }
        }
        switch (state.stage) {
            case 'build': {
                const hit = this.ghost ? this.intersect(event, [this.ghost.group])[0] : undefined
                if (hit && this.ghost) this.handlers.onGhostPick?.(this.ghost.partId)
                break
            }
            case 'paint':
            case 'pose': {
                const hit = this.intersect(event, this.modelMeshes())[0]
                if (state.stage === 'pose') {
                    const part = this.jointPartAt(event)
                    this.handlers.onPartPick?.(part?.id ?? null, null)
                    break
                }
                this.handlers.onPartPick?.((hit?.object.userData.partId as string | undefined) ?? null, (hit?.object.userData.zone as string | null | undefined) || null)
                break
            }
            case 'decal': {
                const decalUid = this.visibleDecalAt(event)
                if (decalUid) {
                    this.handlers.onDecalPick?.(decalUid)
                    break
                }
                const surface = this.surfaceAt(event)
                if (surface) this.handlers.onSurfacePick?.(surface)
                else this.handlers.onDecalPick?.(null)
                break
            }
        }
    }

    // 從畫面外（零件列）拖零件進來：游標是否在安裝位置附近（螢幕上安裝位置的範圍再放寬一些）
    isNearGhost(clientX: number, clientY: number) {
        if (!this.ghost || this.view !== 'model') return false
        if (this.intersect({ clientX, clientY }, [this.ghost.group]).length) return true
        const box = new THREE.Box3().setFromObject(this.ghost.group)
        if (box.isEmpty()) return false
        const rect = this.renderer.domElement.getBoundingClientRect()
        let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity]
        for (const x of [box.min.x, box.max.x]) {
            for (const y of [box.min.y, box.max.y]) {
                for (const z of [box.min.z, box.max.z]) {
                    const point = new THREE.Vector3(x, y, z).project(this.camera)
                    const screenX = rect.left + (point.x + 1) / 2 * rect.width
                    const screenY = rect.top + (1 - point.y) / 2 * rect.height
                    left = Math.min(left, screenX)
                    right = Math.max(right, screenX)
                    top = Math.min(top, screenY)
                    bottom = Math.max(bottom, screenY)
                }
            }
        }
        return clientX >= left - GHOST_DROP_MARGIN && clientX <= right + GHOST_DROP_MARGIN && clientY >= top - GHOST_DROP_MARGIN && clientY <= bottom + GHOST_DROP_MARGIN
    }

    // 拖曳中游標靠近安裝位置時，安裝位置變亮提示「放開就會裝上」
    setGhostHot(hot: boolean) {
        if (hot === this.ghostHot) return
        this.ghostHot = hot
        if (this.ghost) this.ghost.material.opacity = this.ghostOpacity(0.5 + 0.5 * Math.sin(performance.now() / 260))
        this.dirty = true
    }

    // ---------- 繪製 ----------

    // 有指標、鍵盤操作或狀態更新：呼吸動畫繼續（停手太久會停在最亮）
    private markActivity = () => {
        this.lastActivityAt = performance.now()
    }

    private ghostOpacity(pulse: number) {
        if (this.ghostHot) return 0.8
        return this.reducedMotion ? 0.45 : 0.3 + 0.25 * pulse
    }

    // 安裝位置、下一步要剪的零件與湯口的呼吸明暗與浮動箭頭；回傳畫面上有沒有正在呼吸的東西
    private applyPulse(pulse: number) {
        let shown = false
        if (this.ghost && this.view === 'model') {
            this.ghost.material.opacity = this.ghostOpacity(pulse)
            this.ghost.arrow.position.y = this.ghost.arrowY + 0.2 * pulse
            shown = true
        }
        if (this.focusGates.size && this.view === 'runner') {
            this.focusMaterial.emissiveIntensity = 0.2 + 0.9 * pulse
            shown = true
        }
        if (this.focusGlow && this.view === 'runner') {
            this.glowMaterial.opacity = 0.75 + 0.25 * pulse
            this.glowSoftMaterial.opacity = 0.25 + 0.4 * pulse
            this.focusGlow.body.emissiveIntensity = 0.25 + 0.5 * pulse
            this.focusGlow.arrow.position.y = this.focusGlow.arrowY + 0.2 * pulse
            shown = true
        }
        return shown
    }

    private loop = () => {
        this.frame = requestAnimationFrame(this.loop)
        const now = performance.now()
        const delta = this.lastFrameAt ? Math.min(0.1, (now - this.lastFrameAt) / 1000) : 0
        this.lastFrameAt = now
        //捲出視窗外時整個暫停（回來時動畫直接跳到該在的位置）
        if (!this.inView) return
        if (this.tweens.length) {
            this.tweens = this.tweens.filter((tween) => {
                const t = Math.min(1, (now - tween.start) / tween.duration)
                tween.update(t)
                if (t >= 1) tween.done?.()
                return t < 1
            })
            this.dirty = true
        }
        // 呼吸動畫最多每秒重畫 30 次；停手太久停在最亮，有操作再恢復；減少動態效果時不動（安裝位置維持固定亮度）
        if (!this.reducedMotion) {
            if (now - this.lastActivityAt < AMBIENT_IDLE_MS) {
                this.pulseResting = false
                if (now - this.lastPulseAt >= AMBIENT_FRAME_MS) {
                    this.lastPulseAt = now
                    if (this.applyPulse(0.5 + 0.5 * Math.sin(now / 260))) this.dirty = true
                }
            } else if (!this.pulseResting) {
                this.pulseResting = true
                if (this.applyPulse(1)) this.dirty = true
            }
        } else if (this.ghost) {
            this.ghost.material.opacity = this.ghostOpacity(0)
        }
        //自動旋轉照時間轉（不受螢幕更新率影響），只有自動旋轉在動時限制每秒 30 次；使用者轉動鏡頭時照常每格重畫
        this.controls.update(delta)
        if (this.cameraChanged) {
            this.cameraChanged = false
            const autoRotateOnly = this.controls.autoRotate && !this.userControlling && now - this.userControlEndAt > USER_CONTROL_SETTLE_MS
            if (!autoRotateOnly || now - this.lastRenderAt >= AMBIENT_FRAME_MS) this.dirty = true
        }
        if (!this.dirty || document.hidden) return
        this.dirty = false
        this.lastRenderAt = now
        this.renderer.render(this.scene, this.camera)
        this.handlers.onRender?.()
    }

    // 把 scene 從 camera 拍成指定大小的圖：畫在畫布左下角後立刻複製出來，再畫回原本的畫面（同一個工作內完成，畫面不會閃）
    // restore 傳 false 時不畫回原本的畫面，由呼叫端連拍好幾張後自己補畫一次（restoreMainView）
    private renderToCanvas(scene: THREE.Scene, camera: THREE.PerspectiveCamera, width: number, height: number, restore = true) {
        const source = this.renderer.domElement
        const ratio = this.renderer.getPixelRatio()
        const scale = Math.min(1, source.width / width, source.height / height)
        const w = Math.max(1, Math.floor(width * scale))
        const h = Math.max(1, Math.floor(height * scale))
        camera.aspect = width / height
        camera.updateProjectionMatrix()
        this.renderer.setViewport(0, 0, w / ratio, h / ratio)
        this.renderer.setScissor(0, 0, w / ratio, h / ratio)
        this.renderer.setScissorTest(true)
        this.renderer.render(scene, camera)
        const output = document.createElement('canvas')
        output.width = width
        output.height = height
        output.getContext('2d')?.drawImage(source, 0, source.height - h, w, h, 0, 0, width, height)
        this.renderer.setScissorTest(false)
        this.renderer.setViewport(0, 0, source.width / ratio, source.height / ratio)
        if (restore) this.restoreMainView()
        return output
    }

    private restoreMainView() {
        this.renderer.render(this.scene, this.camera)
        this.lastRenderAt = performance.now()
    }

    private aimCamera(camera: THREE.PerspectiveCamera, box: THREE.Box3, direction: KitVec3, aspect: number, margin = 1.08) {
        const center = box.getCenter(new THREE.Vector3())
        const radius = box.getSize(new THREE.Vector3()).length() / 2
        const halfFov = (camera.fov * DEG) / 2
        const fit = Math.min(halfFov, Math.atan(Math.tan(halfFov) * aspect))
        const distance = (radius / Math.sin(fit)) * margin
        camera.position.copy(center).add(new THREE.Vector3(...direction).normalize().multiplyScalar(distance))
        camera.near = Math.max(0.05, distance - radius * 2)
        camera.far = distance + radius * 2
        camera.lookAt(center)
    }

    // restore 傳 false 時拍完不畫回主畫面（連拍好幾張時最後補畫一次）
    private snapshot(objects: THREE.Object3D[], direction: KitVec3, width: number, height: number, fitBox?: THREE.Box3, restore = true) {
        this.snapScene.add(...objects)
        const box = fitBox ?? new THREE.Box3()
        if (!fitBox) for (const object of objects) box.expandByObject(object)
        this.aimCamera(this.snapCamera, box, direction, width / height)
        const url = this.renderToCanvas(this.snapScene, this.snapCamera, width, height, restore).toDataURL('image/png')
        this.snapScene.remove(...objects)
        return url
    }

    // 零件列的縮圖：塑膠原色、組裝時的方向；一次畫好幾張時，主畫面只在最後補畫一次
    renderPartThumbnails(partIds: string[], size = 160): Record<string, string> {
        const result: Record<string, string> = {}
        let drew = false
        for (const partId of partIds) {
            const key = `thumb:${partId}:${size}`
            const cached = this.imageCache.get(key)
            if (cached) {
                result[partId] = cached
                continue
            }
            const part = this.kit.parts.find(item => item.id === partId)
            if (!part) continue
            const plastic = this.plasticMaterial(this.runnerOf(part))
            const { group } = this.buildPartGroup(part, () => plastic)
            group.rotation.copy(toRadians(part.attach.rotation))
            const url = this.snapshot([group], [0.55, 0.45, 1], size, size, undefined, false)
            this.imageCache.set(key, url)
            result[partId] = url
            drew = true
        }
        if (drew) this.restoreMainView()
        return result
    }

    // 說明書插圖：parts 是這一步要用的零件並排，after 是裝完這一步的模型（這一步的零件標亮），都用塑膠原色與初始姿勢
    renderStepImages(stepIndex: number, width = 360, height = 270): KitStepImages | null {
        const key = `step:${stepIndex}:${width}x${height}`
        const cached = this.imageCache.get(key)
        if (cached) return JSON.parse(cached) as KitStepImages
        const step = this.kit.steps[stepIndex]
        if (!step) return null
        const stepParts = this.kit.parts.filter(part => step.partIds.includes(part.id))

        const laidOut: THREE.Group[] = []
        let cursor = 0
        for (const part of stepParts) {
            const plastic = this.plasticMaterial(this.runnerOf(part))
            const { group } = this.buildPartGroup(part, () => plastic)
            group.rotation.copy(toRadians(part.attach.rotation))
            const box = new THREE.Box3().setFromObject(group)
            group.position.x = cursor - box.min.x
            cursor += box.max.x - box.min.x + 0.4
            laidOut.push(group)
        }
        const offset = (cursor - 0.4) / 2
        for (const group of laidOut) group.position.x -= offset
        const parts = this.snapshot(laidOut, [0.3, 0.4, 1], width, height, undefined, false)

        const builtIds = new Set(this.kit.steps.slice(0, stepIndex + 1).flatMap(item => item.partIds))
        const built: THREE.Group[] = []
        for (const part of this.kit.parts.filter(item => builtIds.has(item.id))) {
            const isNew = step.partIds.includes(part.id)
            const plastic = this.plasticMaterial(this.runnerOf(part))
            const { group, meshes } = this.buildPartGroup(part, () => isNew ? this.stepMaterial : plastic)
            if (isNew) for (const mesh of meshes) mesh.material = this.stepMaterial
            const placement = this.placementMatrix(part, {})
            placement.decompose(group.position, group.quaternion, group.scale)
            built.push(group)
        }
        //每一步都用整個模型的範圍對焦，前後步驟的大小一致
        const after = this.snapshot(built, [0.45, 0.35, 1], width, height, this.restModelBox())
        const result = { parts, after }
        this.imageCache.set(key, JSON.stringify(result))
        return result
    }

    private restModelBox() {
        const box = new THREE.Box3()
        for (const part of this.kit.parts) {
            const { group } = this.buildPartGroup(part, () => this.stepMaterial)
            this.placementMatrix(part, {}).decompose(group.position, group.quaternion, group.scale)
            group.updateMatrixWorld(true)
            box.expandByObject(group)
        }
        return box
    }

    // 產品封繪用：目前狀態的完整模型，從指定方向拍（透明背景）
    renderModelCanvas(width: number, height: number, direction: KitVec3): HTMLCanvasElement {
        const ghostVisible = this.ghost?.group.visible
        if (this.ghost) this.ghost.group.visible = false
        const camera = this.snapCamera.clone()
        this.modelRoot.updateMatrixWorld(true)
        this.aimCamera(camera, this.modelBox(), direction, width / height, 1.02)
        const canvas = this.renderToCanvas(this.scene, camera, width, height)
        if (this.ghost && ghostVisible !== undefined) this.ghost.group.visible = ghostVisible
        return canvas
    }

    // 完成圖：用目前角度重畫一張（不含選取的高亮），疊在跟畫面相同的漸層背景上（3D 畫布本身是透明的）
    capture(): string {
        const state = this.state
        if (state) this.update({ ...state, selectedPart: null, selectedDecal: null, showGhost: false, focusPart: null })
        this.renderer.render(this.scene, this.camera)
        const source = this.renderer.domElement
        const output = document.createElement('canvas')
        output.width = source.width
        output.height = source.height
        const ctx = output.getContext('2d')
        if (ctx) {
            const gradient = ctx.createLinearGradient(0, 0, 0, output.height)
            CAPTURE_GRADIENT.forEach((color, index) => gradient.addColorStop(index / (CAPTURE_GRADIENT.length - 1), color))
            ctx.fillStyle = gradient
            ctx.fillRect(0, 0, output.width, output.height)
            ctx.drawImage(source, 0, 0)
        }
        const url = (ctx ? output : source).toDataURL('image/png')
        if (state) this.update(state)
        return url
    }

    dispose() {
        cancelAnimationFrame(this.frame)
        this.resizeObserver.disconnect()
        this.intersectionObserver?.disconnect()
        window.removeEventListener('pointerdown', this.markActivity)
        window.removeEventListener('pointermove', this.markActivity)
        window.removeEventListener('wheel', this.markActivity)
        window.removeEventListener('keydown', this.markActivity)
        if (this.poseDrag) cancelAnimationFrame(this.poseDrag.frame)
        const canvas = this.renderer.domElement
        this.container.removeEventListener('pointerdown', this.handlePointerDown, true)
        canvas.removeEventListener('pointerup', this.handlePointerUp)
        canvas.removeEventListener('pointercancel', this.handlePointerUp)
        canvas.removeEventListener('pointermove', this.handlePointerMove)
        canvas.removeEventListener('pointerleave', this.handlePointerLeave)
        if (this.decalDrag) cancelAnimationFrame(this.decalDrag.frame)
        this.controls.dispose()
        this.ghost?.material.dispose()
        for (const entry of this.decalMeshes.values()) {
            entry.mesh.geometry.dispose()
            ;(entry.mesh.material as THREE.Material).dispose()
        }
        for (const geometry of this.geometryCache.values()) geometry.dispose()
        for (const texture of this.decalTextures.values()) texture.dispose()
        for (const item of this.disposables) item.dispose()
        this.highlightMaterial.dispose()
        this.glowMaterial.dispose()
        this.glowSoftMaterial.dispose()
        this.arrowMaterial.dispose()
        this.focusArrowGeometry.head.dispose()
        this.focusArrowGeometry.shaft.dispose()
        this.focusGlow?.body.dispose()
        ;(this.ground.material as THREE.Material).dispose()
        this.ground.geometry.dispose()
        this.renderer.dispose()
        canvas.remove()
    }
}

// 瀏覽器閒置時執行（不支援 requestIdleCallback 的瀏覽器改用 setTimeout）；最多等 300ms，畫面一直忙也會輪到；回傳取消函式
function whenIdle(callback: () => void) {
    if (typeof requestIdleCallback === 'function') {
        const handle = requestIdleCallback(callback, { timeout: 300 })
        return () => cancelIdleCallback(handle)
    }
    const handle = setTimeout(callback, 16)
    return () => clearTimeout(handle)
}

// 在元件掛載後建立 3D 畫面、卸載時釋放；瀏覽器不支援 WebGL 時 error 會有值；ready 在畫面建好後變成 true
export function useKitScene(container: Ref<HTMLElement | null>, kit: () => DigitalKit, handlers: KitSceneHandlers) {
    const error = ref('')
    const ready = ref(false)
    let scene: KitScene | null = null
    let pending: KitSceneState | null = null
    let pendingInsets: [number, number] | null = null

    onMounted(() => {
        if (!container.value) return
        try {
            scene = new KitScene(container.value, kit(), handlers)
            if (pending) scene.update(pending)
            if (pendingInsets) scene.setInsets(...pendingInsets)
            ready.value = true
        } catch (cause) {
            console.error('[useKitScene] 建立 3D 畫面失敗', cause)
            error.value = '這個瀏覽器無法顯示 3D 畫面，請改用新版的 Chrome、Safari 或 Edge。'
        }
    })
    onBeforeUnmount(() => {
        scene?.dispose()
        scene = null
        ready.value = false
    })

    return {
        error,
        ready,
        update(state: KitSceneState) {
            pending = state
            scene?.update(state)
        },
        capture: () => scene?.capture() ?? null,
        resetView: () => scene?.resetView(),
        setInsets: (top: number, bottom: number) => {
            pendingInsets = [top, bottom]
            scene?.setInsets(top, bottom)
        },
        // 零件縮圖：瀏覽器閒置時分批畫（依傳入順序，先傳零件列看得到的），每批畫好交給 onBatch；回傳取消函式
        drawPartThumbnails(partIds: string[], onBatch: (thumbs: Record<string, string>) => void) {
            const queue = [...partIds]
            let cancelIdle = () => {}
            let cancelled = false
            const step = () => {
                if (cancelled || !scene) return
                onBatch(scene.renderPartThumbnails(queue.splice(0, THUMBNAIL_BATCH)))
                if (queue.length) cancelIdle = whenIdle(step)
            }
            cancelIdle = whenIdle(step)
            return () => {
                cancelled = true
                cancelIdle()
            }
        },
        renderStepImages: (stepIndex: number) => scene?.renderStepImages(stepIndex) ?? null,
        isNearGhost: (clientX: number, clientY: number) => scene?.isNearGhost(clientX, clientY) ?? false,
        setGhostHot: (hot: boolean) => scene?.setGhostHot(hot),
        getDecalScreen: (uid: string) => scene?.getDecalScreen(uid) ?? null,
    }
}
