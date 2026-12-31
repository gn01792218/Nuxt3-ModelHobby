import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Ref } from 'vue'
import type { DigitalKit, KitDecal, KitFinish, KitPart, KitPiece, KitPlacedDecal, KitProgress, KitRunner, KitShape, KitStage, KitVec3 } from '~/types/digitalKit'
import { computeKitGateSegment, gateKey, isPartFree } from '~/utils/digitalKit'
import { createKitDecalCanvas } from '~/utils/kitDecalArt'

// 數位套件的 3D 畫面（Three.js，只在瀏覽器端建立）：剪零件時顯示板件，其他階段顯示組裝中的模型
// 畫面只負責呈現與回報點擊，進度的判斷與儲存由工作台元件（components/DigitalKit/Workshop.vue）處理

export interface KitSceneHandlers {
    onGateCut?: (key: string) => void
    onGhostPick?: (partId: string) => void
    onPartPick?: (partId: string | null) => void
    onSurfacePick?: (hit: { partId: string, piece: number, position: KitVec3, normal: KitVec3 }) => void
    onDecalPick?: (uid: string | null) => void
    onNubPick?: (partId: string) => void
}

export interface KitSceneState {
    stage: KitStage
    progress: KitProgress
    selectedPart: string | null // 組裝：要裝的零件；上色：要上色的零件
    selectedDecal: string | null
    showGhost: boolean // 組裝階段要不要顯示選取零件的安裝位置（零件可以裝時才顯示）
}

const DEG = Math.PI / 180
const TAP_MAX_MOVE = 6
const BAR_THICKNESS = 0.12
const GATE_RADIUS = 0.05
const GATE_HIT_RADIUS = 0.3
const NUB_RADIUS = 0.045
const NUB_HIT_RADIUS = 0.16
const HIGHLIGHT = 0xf0c419
const ANIMATION_MS = 480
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

const easeOut = (t: number) => 1 - (1 - t) ** 3
const toRadians = (rotation?: KitVec3) => new THREE.Euler(...(rotation ?? [0, 0, 0]).map(value => value * DEG) as KitVec3)

export class KitScene {
    private renderer: THREE.WebGLRenderer
    private scene = new THREE.Scene()
    private camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200)
    private controls: OrbitControls
    private raycaster = new THREE.Raycaster()
    private pointer = new THREE.Vector2()
    private resizeObserver: ResizeObserver
    private frame = 0
    private dirty = true
    private tweens: Tween[] = []
    private dropping = new Set<string>() // 正在從板件掉下來的零件（動畫結束才隱藏）
    private reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    private disposables: { dispose: () => void }[] = []
    private geometryCache = new Map<string, THREE.BufferGeometry>()
    private decalTextures = new Map<string, THREE.Texture>()

    private runnerRoot = new THREE.Group()
    private modelRoot = new THREE.Group()
    private runnerGroups = new Map<string, THREE.Group>()
    private runnerParts = new Map<string, THREE.Group>()
    private gates = new Map<string, { visual: THREE.Mesh, hit: THREE.Mesh, stub: THREE.Mesh }>()
    private modelParts = new Map<string, { group: THREE.Group, paintMaterial: THREE.MeshPhysicalMaterial, meshes: THREE.Mesh[] }>()
    private decalMeshes = new Map<string, { mesh: THREE.Mesh, signature: string }>()
    private nubs = new Map<string, THREE.Group>() // 組裝後零件上的湯口痕（沒打磨時顯示）
    private ghost: { partId: string, group: THREE.Group, material: THREE.MeshBasicMaterial } | null = null
    private ground: THREE.Mesh

    private state: KitSceneState | null = null
    private view: 'runner' | 'model' | null = null
    private stacked: boolean | null = null
    private hoveredGate: string | null = null
    private pointerDown: { x: number, y: number } | null = null
    private plasticMaterials = new Map<string, THREE.MeshPhysicalMaterial>()
    private highlightMaterial = new THREE.MeshStandardMaterial({ color: HIGHLIGHT, emissive: HIGHLIGHT, emissiveIntensity: 0.4 })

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
        this.disposables.push(environment, pmrem)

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

        this.ground = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), new THREE.ShadowMaterial({ opacity: 0.28 }))
        this.ground.rotation.x = -Math.PI / 2
        this.ground.receiveShadow = true
        this.modelRoot.add(this.ground)

        this.scene.add(this.runnerRoot, this.modelRoot)
        this.buildRunners()
        this.buildModel()

        this.controls = new OrbitControls(this.camera, this.renderer.domElement)
        this.controls.enableDamping = !this.reducedMotion
        this.controls.minDistance = 3
        this.controls.maxDistance = 40
        this.controls.autoRotateSpeed = 1.6
        this.controls.addEventListener('change', () => { this.dirty = true })

        const canvas = this.renderer.domElement
        canvas.addEventListener('pointerdown', this.handlePointerDown)
        canvas.addEventListener('pointerup', this.handlePointerUp)
        canvas.addEventListener('pointermove', this.handlePointerMove)
        canvas.addEventListener('pointerleave', this.handlePointerLeave)
        this.resizeObserver = new ResizeObserver(() => this.resize())
        this.resizeObserver.observe(container)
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

    // 依零件的形狀組出一組網格；paintMaterial 套在可上色的部分
    private buildPartGroup(part: KitPart, paintMaterial: THREE.Material) {
        const group = new THREE.Group()
        const meshes: THREE.Mesh[] = []
        part.pieces.forEach((piece, index) => {
            const mesh = new THREE.Mesh(this.geometryFor(piece.shape), piece.fixedColor ? this.fixedMaterial(piece) : paintMaterial)
            mesh.position.set(...(piece.position ?? [0, 0, 0]))
            mesh.rotation.copy(toRadians(piece.rotation))
            mesh.castShadow = true
            mesh.userData = { partId: part.id, piece: index }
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
                const { group: partGroup } = this.buildPartGroup(part, material)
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
                    const hitMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
                    this.disposables.push(hitMaterial)
                    const hit = this.cylinderBetween(start, end, GATE_HIT_RADIUS, hitMaterial)
                    const key = gateKey(part.id, index)
                    hit.userData = { gateKey: key }
                    //剪斷後留在料架上的一小截湯口
                    const direction = start.clone().sub(end).normalize()
                    const stub = this.cylinderBetween(end, end.clone().add(direction.multiplyScalar(0.12)), GATE_RADIUS * 1.2, material)
                    stub.visible = false
                    group.add(visual, hit, stub)
                    this.gates.set(key, { visual, hit, stub })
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
            const runner = this.kit.runners.find(item => item.id === part.runner)
            const paintMaterial = new THREE.MeshPhysicalMaterial({ color: runner?.color ?? '#cccccc', ...FINISH_SETTINGS.plastic })
            this.disposables.push(paintMaterial)
            const { group, meshes } = this.buildPartGroup(part, paintMaterial)
            group.position.set(...part.attach.position)
            group.rotation.copy(toRadians(part.attach.rotation))
            group.visible = false
            group.add(this.buildNubs(part, paintMaterial))
            this.modelRoot.add(group)
            this.modelParts.set(part.id, { group, paintMaterial, meshes })
        }
    }

    // 湯口痕：湯口在板件上的位置換回零件座標（板件上的旋轉反過來），各放一個小凸點；另外放較大的透明球方便點
    private buildNubs(part: KitPart, material: THREE.Material) {
        const group = new THREE.Group()
        const inverse = new THREE.Quaternion().setFromEuler(toRadians(part.runnerRotation)).invert()
        const visualGeometry = new THREE.SphereGeometry(NUB_RADIUS, 12, 8)
        const hitGeometry = new THREE.SphereGeometry(NUB_HIT_RADIUS, 8, 6)
        const hitMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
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

    // ---------- 依狀態更新 ----------

    update(state: KitSceneState) {
        const previous = this.state
        this.state = state
        const animate = !!previous && !this.reducedMotion
        const view = state.stage === 'cut' ? 'runner' : 'model'
        if (view !== this.view) {
            this.view = view
            this.runnerRoot.visible = view === 'runner'
            this.modelRoot.visible = view === 'model'
            this.fitView()
        }

        const cut = new Set(state.progress.cutGates)
        for (const [key, gate] of this.gates) {
            const isCut = cut.has(key)
            gate.visual.visible = !isCut
            gate.hit.visible = !isCut
            gate.stub.visible = isCut
        }
        if (this.hoveredGate && cut.has(this.hoveredGate)) this.setHoveredGate(null)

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
                this.applyPaint(part, model.paintMaterial, state)
            }
        }

        this.syncGhost(state)
        this.syncDecals(state)
        this.controls.autoRotate = state.stage === 'done' && !this.reducedMotion
        this.dirty = true
    }

    private applyPaint(part: KitPart, material: THREE.MeshPhysicalMaterial, state: KitSceneState) {
        const paint = state.progress.paints[part.id]
        const color = paint ? this.kit.palette.find(item => item.id === paint.color)?.hex : null
        const runner = this.kit.runners.find(item => item.id === part.runner)
        material.color.set(color ?? runner?.color ?? '#cccccc')
        material.setValues(FINISH_SETTINGS[paint ? paint.finish : 'plastic'])
        const selected = state.stage === 'paint' && state.selectedPart === part.id
        material.emissive.set(selected ? 0x4a3a10 : 0x000000)
        material.needsUpdate = true
    }

    private syncGhost(state: KitSceneState) {
        const partId = state.stage === 'build' && state.showGhost ? state.selectedPart : null
        if (this.ghost?.partId === partId) return
        if (this.ghost) {
            this.modelRoot.remove(this.ghost.group)
            this.ghost.material.dispose()
            this.ghost = null
        }
        const part = partId ? this.kit.parts.find(item => item.id === partId) : null
        if (!part) return
        const material = new THREE.MeshBasicMaterial({ color: HIGHLIGHT, transparent: true, opacity: 0.45, depthWrite: false })
        const { group, meshes } = this.buildPartGroup(part, material)
        for (const mesh of meshes) {
            mesh.material = material
            mesh.castShadow = false
            mesh.userData = { ghost: part.id }
        }
        group.position.set(...part.attach.position)
        group.rotation.copy(toRadians(part.attach.rotation))
        group.renderOrder = 5
        this.modelRoot.add(group)
        this.ghost = { partId: part.id, group, material }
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

    private syncDecals(state: KitSceneState) {
        const wanted = new Map(state.progress.decals.map(decal => [decal.uid, decal]))
        for (const [uid, entry] of this.decalMeshes) {
            const decal = wanted.get(uid)
            if (!decal || JSON.stringify(decal) !== entry.signature) {
                this.modelRoot.remove(entry.mesh)
                entry.mesh.geometry.dispose()
                ;(entry.mesh.material as THREE.Material).dispose()
                this.decalMeshes.delete(uid)
            }
        }
        this.modelRoot.updateMatrixWorld(true)
        for (const decal of wanted.values()) {
            if (!this.decalMeshes.has(decal.uid)) {
                const mesh = this.createDecalMesh(decal)
                if (mesh) {
                    this.modelRoot.add(mesh)
                    this.decalMeshes.set(decal.uid, { mesh, signature: JSON.stringify(decal) })
                }
            }
            const entry = this.decalMeshes.get(decal.uid)
            if (entry) {
                const material = entry.mesh.material as THREE.MeshStandardMaterial
                const selected = state.stage === 'decal' && state.selectedDecal === decal.uid
                material.emissive.set(selected ? 0x554400 : 0x000000)
                entry.mesh.visible = state.progress.assembled.includes(decal.partId)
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
        const geometry = new DecalGeometry(target, position, helper.rotation, new THREE.Vector3(placed.size * decal.aspect, placed.size, depth))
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

    private animateAttach(part: KitPart, group: THREE.Group) {
        const target = new THREE.Vector3(...part.attach.position)
        const from = target.clone().add(new THREE.Vector3(0, 1.4, 2.2))
        this.tweens.push({
            start: performance.now(),
            duration: ANIMATION_MS,
            update: (t) => {
                group.position.lerpVectors(from, target, easeOut(t))
                group.scale.setScalar(0.7 + 0.3 * easeOut(t))
            },
            done: () => {
                group.position.copy(target)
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

    private fitView() {
        const box = new THREE.Box3()
        if (this.view === 'runner') {
            for (const group of this.runnerGroups.values()) box.expandByObject(group)
        } else {
            for (const part of this.kit.parts) {
                const group = this.modelParts.get(part.id)?.group
                if (!group) continue
                const wasVisible = group.visible
                group.visible = true
                box.expandByObject(group)
                group.visible = wasVisible
            }
        }
        if (box.isEmpty()) return
        const center = box.getCenter(new THREE.Vector3())
        const size = box.getSize(new THREE.Vector3())
        const halfFov = (this.camera.fov * DEG) / 2
        const distance = Math.max(size.y / 2 / Math.tan(halfFov), size.x / 2 / (Math.tan(halfFov) * this.camera.aspect)) * 1.15 + size.z / 2
        const direction = this.view === 'runner' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0.45, 0.28, 1).normalize()
        this.camera.position.copy(center).add(direction.multiplyScalar(distance))
        this.controls.target.copy(center)
        this.controls.update()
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
        this.camera.updateProjectionMatrix()
        this.layoutRunners()
        this.fitView()
    }

    resetView() {
        this.fitView()
    }

    // ---------- 點擊 ----------

    private intersect(event: PointerEvent, objects: THREE.Object3D[]) {
        const rect = this.renderer.domElement.getBoundingClientRect()
        this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
        this.raycaster.setFromCamera(this.pointer, this.camera)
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

    private handlePointerDown = (event: PointerEvent) => {
        this.pointerDown = { x: event.clientX, y: event.clientY }
    }

    private handlePointerUp = (event: PointerEvent) => {
        const down = this.pointerDown
        this.pointerDown = null
        if (!down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > TAP_MAX_MOVE) return
        this.handleTap(event)
    }

    private handlePointerMove = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse' || this.state?.stage !== 'cut' || this.pointerDown) return
        const hit = this.intersect(event, [...this.gates.values()].map(gate => gate.hit))[0]
        this.setHoveredGate((hit?.object.userData.gateKey as string | undefined) ?? null)
    }

    private handlePointerLeave = () => this.setHoveredGate(null)

    private setHoveredGate(key: string | null) {
        if (key === this.hoveredGate) return
        const previous = this.hoveredGate ? this.gates.get(this.hoveredGate) : null
        if (previous && this.hoveredGate) {
            const runnerId = this.kit.parts.find(part => this.hoveredGate?.startsWith(`${part.id}:`))?.runner
            const runner = this.kit.runners.find(item => item.id === runnerId)
            if (runner) previous.visual.material = this.plasticMaterial(runner)
        }
        this.hoveredGate = key
        const next = key ? this.gates.get(key) : null
        if (next) next.visual.material = this.highlightMaterial
        this.renderer.domElement.style.cursor = key ? 'pointer' : ''
        this.dirty = true
    }

    private handleTap(event: PointerEvent) {
        const state = this.state
        if (!state) return
        const modelMeshes = [...this.modelParts.values()].flatMap(model => model.meshes)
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
            case 'cut': {
                const hit = this.intersect(event, [...this.gates.values()].map(gate => gate.hit))[0]
                const key = hit?.object.userData.gateKey as string | undefined
                if (key) this.handlers.onGateCut?.(key)
                break
            }
            case 'build': {
                const hit = this.ghost ? this.intersect(event, [this.ghost.group])[0] : undefined
                if (hit && this.ghost) this.handlers.onGhostPick?.(this.ghost.partId)
                break
            }
            case 'paint': {
                const hit = this.intersect(event, modelMeshes)[0]
                this.handlers.onPartPick?.((hit?.object.userData.partId as string | undefined) ?? null)
                break
            }
            case 'decal': {
                const decalHit = this.intersect(event, [...this.decalMeshes.values()].map(entry => entry.mesh))[0]
                if (decalHit) {
                    this.handlers.onDecalPick?.(decalHit.object.userData.decalUid as string)
                    break
                }
                const hit = this.intersect(event, modelMeshes)[0]
                const partId = hit?.object.userData.partId as string | undefined
                const model = partId ? this.modelParts.get(partId) : null
                if (!hit || !partId || !model || !hit.face) {
                    this.handlers.onDecalPick?.(null)
                    break
                }
                const local = model.group.worldToLocal(hit.point.clone())
                const worldNormal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
                const localNormal = worldNormal.transformDirection(model.group.matrixWorld.clone().invert()).normalize()
                const round = (value: number) => Math.round(value * 10000) / 10000
                this.handlers.onSurfacePick?.({
                    partId,
                    piece: hit.object.userData.piece as number,
                    position: [round(local.x), round(local.y), round(local.z)],
                    normal: [round(localNormal.x), round(localNormal.y), round(localNormal.z)],
                })
                break
            }
        }
    }

    // ---------- 繪製 ----------

    private loop = () => {
        this.frame = requestAnimationFrame(this.loop)
        const now = performance.now()
        if (this.tweens.length) {
            this.tweens = this.tweens.filter((tween) => {
                const t = Math.min(1, (now - tween.start) / tween.duration)
                tween.update(t)
                if (t >= 1) tween.done?.()
                return t < 1
            })
            this.dirty = true
        }
        if (this.ghost) {
            this.ghost.material.opacity = this.reducedMotion ? 0.45 : 0.3 + 0.25 * (0.5 + 0.5 * Math.sin(now / 260))
            this.dirty = true
        }
        if (this.controls.update() || this.controls.autoRotate) this.dirty = true
        if (!this.dirty || document.hidden) return
        this.dirty = false
        this.renderer.render(this.scene, this.camera)
    }

    // 完成圖：用目前角度重畫一張（不含選取的高亮），疊在跟畫面相同的漸層背景上（3D 畫布本身是透明的）
    capture(): string {
        const state = this.state
        if (state) this.update({ ...state, selectedPart: null, selectedDecal: null, showGhost: false })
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
        const canvas = this.renderer.domElement
        canvas.removeEventListener('pointerdown', this.handlePointerDown)
        canvas.removeEventListener('pointerup', this.handlePointerUp)
        canvas.removeEventListener('pointermove', this.handlePointerMove)
        canvas.removeEventListener('pointerleave', this.handlePointerLeave)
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
        ;(this.ground.material as THREE.Material).dispose()
        this.ground.geometry.dispose()
        this.renderer.dispose()
        canvas.remove()
    }
}

// 在元件掛載後建立 3D 畫面、卸載時釋放；瀏覽器不支援 WebGL 時 error 會有值
export function useKitScene(container: Ref<HTMLElement | null>, kit: () => DigitalKit, handlers: KitSceneHandlers) {
    const error = ref('')
    let scene: KitScene | null = null
    let pending: KitSceneState | null = null

    onMounted(() => {
        if (!container.value) return
        try {
            scene = new KitScene(container.value, kit(), handlers)
            if (pending) scene.update(pending)
        } catch (cause) {
            console.error('[useKitScene] 建立 3D 畫面失敗', cause)
            error.value = '這個瀏覽器無法顯示 3D 畫面，請改用新版的 Chrome、Safari 或 Edge。'
        }
    })
    onBeforeUnmount(() => {
        scene?.dispose()
        scene = null
    })

    return {
        error,
        update(state: KitSceneState) {
            pending = state
            scene?.update(state)
        },
        capture: () => scene?.capture() ?? null,
        resetView: () => scene?.resetView(),
    }
}
