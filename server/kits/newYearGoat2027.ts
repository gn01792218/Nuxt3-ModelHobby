import type { DigitalKit, KitPiece } from '~/types/digitalKit'
import { HOBBY_PALETTE } from './miniRobot'

// 第三盒：2027 羊年新春限定，原創 Q 版羊年機甲「吉羊號 YG-27」，12 個零件、3 張板件；頭可轉、雙手可舉、燈籠可擺；座標說明見 types/digitalKit.ts

const VISOR = '#1c2533'
const EYE = '#ffb547'
const DARK = '#2e3238'
const GOLD = '#d9b04a'


// 捲曲的羊角：一串由大到小的圓球往外、往上再往後下繞（相鄰兩點中間再補一顆，讓角看起來連成一條）；side 1 是左角（往 +x）、-1 是右角
const HORN_CURL: [number, number, number, number][] = [
    [0, 0, 0, 0.2],
    [0.16, 0.24, -0.08, 0.18],
    [0.36, 0.34, -0.26, 0.16],
    [0.5, 0.22, -0.46, 0.14],
    [0.52, 0, -0.54, 0.12],
    [0.42, -0.18, -0.44, 0.1],
]
const HORN_SCALE = 1.2
const hornPieces = (side: 1 | -1): KitPiece[] => HORN_CURL
    .flatMap((point, index) => {
        const next = HORN_CURL[index + 1]
        return next ? [point, point.map((value, axis) => (value + next[axis]!) / 2) as typeof point] : [point]
    })
    .map(([x, y, z, radius]) => ({ shape: { kind: 'sphere', radius: radius * HORN_SCALE }, position: [side * x * HORN_SCALE, y * HORN_SCALE, z * HORN_SCALE] }))

// 手臂：方形肩甲（上層稍微往外斜）＋手臂＋黑色蹄手
const armPieces = (side: 1 | -1): KitPiece[] => [
    { shape: { kind: 'box', size: [0.64, 0.4, 0.66], radius: 0.04 }, position: [side * 0.04, 0.12, 0], zone: 'armor' },
    { shape: { kind: 'box', size: [0.5, 0.1, 0.7], radius: 0.02 }, position: [side * 0.1, 0.36, 0], rotation: [0, 0, side * -12], zone: 'armor' },
    { shape: { kind: 'cylinder', radiusTop: 0.2, radiusBottom: 0.22, height: 0.75 }, position: [side * 0.04, -0.33, 0], zone: 'arm' },
    { shape: { kind: 'cylinder', radiusTop: 0.2, radiusBottom: 0.23, height: 0.32 }, position: [side * 0.04, -0.84, 0], fixedColor: DARK },
]
const ARM_ZONES = [{ id: 'armor', name: '肩甲' }, { id: 'arm', name: '手臂' }]
// 手臂繞肩膀前後擺動（正的角度往前舉）
const armJoint = (x: number) => ({ label: x < 0 ? '右手臂舉起' : '左手臂舉起', axis: [-1, 0, 0] as [number, number, number], pivot: [x, 2.5, 0] as [number, number, number], min: -30, max: 160 })

const legPieces: KitPiece[] = [
    { shape: { kind: 'box', size: [0.46, 0.8, 0.56], radius: 0.06 }, position: [0, 0.1, 0], zone: 'leg' },
    { shape: { kind: 'cylinder', radiusTop: 0.26, radiusBottom: 0.3, height: 0.3 }, position: [0, -0.4, 0.05], zone: 'hoof' },
]
const LEG_ZONES = [{ id: 'leg', name: '腿' }, { id: 'hoof', name: '羊蹄' }]

export const newYearGoat2027Kit: DigitalKit = {
    slug: 'new-year-goat-2027',
    title: '2027 羊年機甲 吉羊號 YG-27',
    summary: '2027 羊年新春限定的原創 Q 版羊年機甲，12 個零件、捲捲羊角與紅包推進器，手提燈籠向你拜年，附福、春、2027 新春水貼。',
    difficulty: 2,
    boxArt: {
        seriesNo: 'No.03',
        tagline: '吉羊報喜・2027 新春限定',
        features: ['12 個零件', '新春限定', '分色上色', '可動關節'],
        colors: { top: '#c8352e', bottom: '#3d0b0b', burst: '#f5cf4a', accent: '#7a1414' },
        view: [0.55, 0.2, 1],
        paints: {
            'torso': { color: 'cny-red', finish: 'gloss' },
            'torso/chest': { color: 'cream', finish: 'matte' },
            'torso/emblem': { color: 'gold', finish: 'metal' },
            'torso/collar': { color: 'cream', finish: 'matte' },
            'head': { color: 'cream', finish: 'matte' },
            'head/face': { color: 'light-gray', finish: 'matte' },
            'head/beard': { color: 'light-gray', finish: 'matte' },
            'head/ear': { color: 'cny-red', finish: 'gloss' },
            'head/crest': { color: 'gold', finish: 'metal' },
            'horn-r': { color: 'gold', finish: 'metal' },
            'horn-l': { color: 'gold', finish: 'metal' },
            'waist': { color: 'black', finish: 'matte' },
            'waist/buckle': { color: 'gold', finish: 'metal' },
            'backpack': { color: 'cny-red', finish: 'gloss' },
            'arm-r': { color: 'cny-red', finish: 'gloss' },
            'arm-r/armor': { color: 'cream', finish: 'matte' },
            'arm-l': { color: 'cny-red', finish: 'gloss' },
            'arm-l/armor': { color: 'cream', finish: 'matte' },
            'leg-r': { color: 'cream', finish: 'matte' },
            'leg-r/hoof': { color: 'black', finish: 'gloss' },
            'leg-l': { color: 'cream', finish: 'matte' },
            'leg-l/hoof': { color: 'black', finish: 'gloss' },
            'lantern': { color: 'cny-red', finish: 'gloss' },
            'lantern/cap': { color: 'gold', finish: 'metal' },
            'stand': { color: 'cny-red', finish: 'gloss' },
        },
        poses: { 'head': -15, 'arm-r': 70, 'arm-l': 10, 'lantern': -8 },
        decals: [
            { decalId: 'fu', partId: 'torso', piece: 1, position: [0, 0.16, 0.67], normal: [0, 0, 1], size: 0.3, angle: 0 },
            { decalId: 'year', partId: 'waist', piece: 1, position: [0, -0.05, 0.52], normal: [0, 0, 1], size: 0.2, angle: 0 },
        ],
    },
    runners: [
        { id: 'A', label: 'A 板件', color: '#efe6d2', size: [6.4, 5], bars: [{ axis: 'v', at: 0 }, { axis: 'h', at: 0 }] },
        { id: 'B', label: 'B 板件', color: '#b8322b', size: [6.8, 5.2], bars: [{ axis: 'v', at: -1.15 }, { axis: 'v', at: 1.15 }, { axis: 'h', at: 0 }] },
        { id: 'C', label: 'C 板件', color: '#d2a845', size: [6, 3.6], bars: [{ axis: 'v', at: -0.9 }, { axis: 'v', at: 0.9 }] },
    ],
    parts: [
        {
            id: 'torso', code: 'A1', name: '身體', runner: 'A',
            pieces: [
                { shape: { kind: 'box', size: [1.6, 1.3, 1.1], radius: 0.1 }, zone: 'body' },
                // 胸甲：中央金色徽章（貼福字）＋左右往內斜的兩片裝甲拼成 V 字，下方一條腹甲
                { shape: { kind: 'box', size: [0.46, 0.42, 0.14], radius: 0.03 }, position: [0, 0.16, 0.6], zone: 'emblem' },
                { shape: { kind: 'box', size: [0.4, 0.56, 0.1], radius: 0.03 }, position: [-0.36, 0.18, 0.57], rotation: [0, 0, 18], zone: 'chest' },
                { shape: { kind: 'box', size: [0.4, 0.56, 0.1], radius: 0.03 }, position: [0.36, 0.18, 0.57], rotation: [0, 0, -18], zone: 'chest' },
                { shape: { kind: 'box', size: [0.7, 0.16, 0.1], radius: 0.03 }, position: [0, -0.2, 0.57], zone: 'chest' },
                { shape: { kind: 'box', size: [1.3, 0.16, 0.95], radius: 0.03 }, position: [0, 0.68, 0.02], zone: 'collar' },
            ],
            runnerPosition: [-1.6, 1.2],
            gates: [{ at: [-0.8, 0], dir: 'left' }, { at: [0.8, 0], dir: 'right' }],
            attach: { parent: null, position: [0, 2.2, 0] },
            zones: [{ id: 'body', name: '身體' }, { id: 'chest', name: '胸甲' }, { id: 'emblem', name: '胸前徽章' }, { id: 'collar', name: '護頸' }],
        },
        {
            id: 'head', code: 'A2', name: '羊頭', runner: 'A',
            pieces: [
                { shape: { kind: 'box', size: [1.4, 1.05, 1.2], radius: 0.08 }, zone: 'head' },
                // 護目鏡式眼睛：深色鏡片上兩道發光的橫條
                { shape: { kind: 'box', size: [1.04, 0.26, 0.08], radius: 0.02 }, position: [0, 0.12, 0.6], fixedColor: VISOR },
                { shape: { kind: 'box', size: [0.24, 0.07, 0.04] }, position: [-0.25, 0.12, 0.65], fixedColor: EYE, glow: true },
                { shape: { kind: 'box', size: [0.24, 0.07, 0.04] }, position: [0.25, 0.12, 0.65], fixedColor: EYE, glow: true },
                // 窄長的口鼻護甲＋嘴線，下巴一撮山羊鬍
                { shape: { kind: 'box', size: [0.58, 0.42, 0.36], radius: 0.06 }, position: [0, -0.3, 0.62], zone: 'face' },
                { shape: { kind: 'box', size: [0.24, 0.03, 0.02] }, position: [0, -0.4, 0.81], fixedColor: DARK },
                { shape: { kind: 'cylinder', radiusTop: 0.1, radiusBottom: 0.02, height: 0.26 }, position: [0, -0.62, 0.62], zone: 'beard' },
                // 耳朵：往兩側下垂的長耳裝甲
                { shape: { kind: 'box', size: [0.62, 0.12, 0.3], radius: 0.03 }, position: [-0.9, -0.08, 0], rotation: [0, 0, 35], zone: 'ear' },
                { shape: { kind: 'box', size: [0.62, 0.12, 0.3], radius: 0.03 }, position: [0.9, -0.08, 0], rotation: [0, 0, -35], zone: 'ear' },
                // 護目鏡上方的眉甲與頭頂中央小鰭
                { shape: { kind: 'box', size: [1.1, 0.12, 0.2], radius: 0.02 }, position: [0, 0.34, 0.56], zone: 'crest' },
                { shape: { kind: 'box', size: [0.1, 0.3, 0.5], radius: 0.02 }, position: [0, 0.62, 0.15], zone: 'crest' },
            ],
            runnerPosition: [1.6, 1.15],
            gates: [{ at: [-1.15, -0.25], dir: 'left' }, { at: [1.15, -0.25], dir: 'right' }],
            attach: { parent: 'torso', position: [0, 3.4, 0] },
            zones: [{ id: 'head', name: '頭' }, { id: 'face', name: '口鼻護甲' }, { id: 'beard', name: '山羊鬍' }, { id: 'ear', name: '耳甲' }, { id: 'crest', name: '眉甲與頭鰭' }],
            joint: { label: '轉頭', axis: [0, 1, 0], min: -60, max: 60 },
        },
        {
            id: 'waist', code: 'A3', name: '腰部', runner: 'A',
            pieces: [
                { shape: { kind: 'box', size: [1.1, 0.45, 0.86], radius: 0.1 }, zone: 'waist' },
                { shape: { kind: 'box', size: [0.56, 0.36, 0.12], radius: 0.05 }, position: [0, -0.05, 0.46], zone: 'buckle' },
            ],
            runnerPosition: [-1.6, -1.25],
            gates: [{ at: [-0.55, 0], dir: 'left' }, { at: [0.55, 0], dir: 'right' }],
            attach: { parent: 'torso', position: [0, 1.35, 0] },
            zones: [{ id: 'waist', name: '腰部' }, { id: 'buckle', name: '腰帶扣' }],
        },
        {
            id: 'stand', code: 'A4', name: '新春展示台', runner: 'A',
            pieces: [
                { shape: { kind: 'cylinder', radiusTop: 0.95, radiusBottom: 1.0, height: 0.15 } },
                { shape: { kind: 'box', size: [0.9, 0.12, 0.06], radius: 0.02 }, position: [0, 0, 0.98], fixedColor: GOLD },
            ],
            runnerPosition: [1.6, -1.25],
            runnerRotation: [90, 0, 0],
            gates: [{ at: [-1.0, 0], dir: 'left' }, { at: [1.0, 0], dir: 'right' }],
            attach: { parent: null, position: [0, 0.025, 0] },
        },
        {
            id: 'arm-r', code: 'B1', name: '右手臂', runner: 'B',
            pieces: armPieces(-1),
            runnerPosition: [-2.27, 1.35],
            gates: [{ at: [-0.36, 0.15], dir: 'left' }, { at: [0.36, 0.15], dir: 'right' }],
            attach: { parent: 'torso', position: [-1.15, 2.35, 0] },
            zones: ARM_ZONES,
            joint: armJoint(-1.15),
        },
        {
            id: 'arm-l', code: 'B2', name: '左手臂', runner: 'B',
            pieces: armPieces(1),
            runnerPosition: [2.27, 1.35],
            gates: [{ at: [-0.36, 0.15], dir: 'left' }, { at: [0.36, 0.15], dir: 'right' }],
            attach: { parent: 'torso', position: [1.15, 2.35, 0] },
            zones: ARM_ZONES,
            joint: armJoint(1.15),
        },
        {
            id: 'leg-r', code: 'B3', name: '右腳', runner: 'B',
            pieces: legPieces,
            runnerPosition: [-2.27, -1.3],
            gates: [{ at: [-0.3, -0.4], dir: 'left' }, { at: [0.23, 0.1], dir: 'right' }],
            attach: { parent: 'waist', position: [-0.35, 0.65, 0] },
            zones: LEG_ZONES,
        },
        {
            id: 'leg-l', code: 'B4', name: '左腳', runner: 'B',
            pieces: legPieces,
            runnerPosition: [2.27, -1.3],
            gates: [{ at: [-0.23, 0.1], dir: 'left' }, { at: [0.3, -0.4], dir: 'right' }],
            attach: { parent: 'waist', position: [0.35, 0.65, 0] },
            zones: LEG_ZONES,
        },
        {
            id: 'backpack', code: 'B5', name: '紅包推進器', runner: 'B',
            pieces: [
                { shape: { kind: 'box', size: [1.1, 1.0, 0.45], radius: 0.1 } },
                { shape: { kind: 'box', size: [1.12, 0.14, 0.47], radius: 0.03 }, position: [0, 0.18, 0], fixedColor: GOLD },
                { shape: { kind: 'cylinder', radiusTop: 0.12, radiusBottom: 0.17, height: 0.4 }, position: [-0.3, -0.6, -0.05], fixedColor: DARK },
                { shape: { kind: 'cylinder', radiusTop: 0.12, radiusBottom: 0.17, height: 0.4 }, position: [0.3, -0.6, -0.05], fixedColor: DARK },
            ],
            runnerPosition: [0, 1.35],
            gates: [{ at: [-0.56, 0.18], dir: 'left' }, { at: [0.56, 0.18], dir: 'right' }],
            attach: { parent: 'torso', position: [0, 2.3, -0.76] },
        },
        {
            id: 'horn-r', code: 'C1', name: '右羊角', runner: 'C',
            pieces: hornPieces(-1),
            runnerPosition: [-1.9, 0],
            gates: [{ at: [-0.75, 0.26], dir: 'left' }, { at: [0.24, 0], dir: 'right' }],
            attach: { parent: 'head', position: [-0.52, 3.98, -0.1] },
        },
        {
            id: 'horn-l', code: 'C2', name: '左羊角', runner: 'C',
            pieces: hornPieces(1),
            runnerPosition: [1.9, 0],
            gates: [{ at: [-0.24, 0], dir: 'left' }, { at: [0.75, 0.26], dir: 'right' }],
            attach: { parent: 'head', position: [0.52, 3.98, -0.1] },
        },
        {
            id: 'lantern', code: 'C3', name: '新春燈籠', runner: 'C',
            pieces: [
                { shape: { kind: 'cylinder', radiusTop: 0.025, radiusBottom: 0.025, height: 0.3 }, position: [0, 0.1, 0], fixedColor: DARK },
                { shape: { kind: 'cylinder', radiusTop: 0.17, radiusBottom: 0.2, height: 0.08 }, position: [0, -0.06, 0], zone: 'cap' },
                { shape: { kind: 'sphere', radius: 0.32 }, position: [0, -0.36, 0], zone: 'body' },
                { shape: { kind: 'cylinder', radiusTop: 0.2, radiusBottom: 0.17, height: 0.08 }, position: [0, -0.66, 0], zone: 'cap' },
                { shape: { kind: 'cylinder', radiusTop: 0.04, radiusBottom: 0.07, height: 0.26 }, position: [0, -0.83, 0], zone: 'cap' },
            ],
            runnerPosition: [0, 0.5],
            gates: [{ at: [-0.32, -0.36], dir: 'left' }, { at: [0.32, -0.36], dir: 'right' }],
            attach: { parent: 'arm-l', position: [1.19, 1.3, 0.36] },
            zones: [{ id: 'body', name: '燈籠' }, { id: 'cap', name: '燈籠蓋與流蘇' }],
            joint: { label: '燈籠擺動', axis: [0, 0, 1], pivot: [1.19, 1.42, 0.36], min: -30, max: 30 },
        },
    ],
    steps: [
        { title: '展示台與身體', description: '從 A 板件剪下 A4 新春展示台先放好，再剪下 A1 身體與 A3 腰部，把腰部接在身體下方。', partIds: ['stand', 'torso', 'waist'] },
        { title: '羊頭與羊角', description: '剪下 A2 羊頭裝在身體上方，再從 C 板件剪下 C1、C2 捲捲羊角，裝在頭頂兩側。', partIds: ['head', 'horn-r', 'horn-l'] },
        { title: '紅包推進器', description: '從 B 板件剪下 B5 紅包推進器，裝在身體後方。', partIds: ['backpack'] },
        { title: '雙手與雙腳', description: '剪下 B1、B2 手臂裝在身體兩側，B3、B4 腳接在腰部下方。', partIds: ['arm-r', 'arm-l', 'leg-r', 'leg-l'] },
        { title: '新春燈籠', description: '最後剪下 C3 新春燈籠交給左手，吉羊號就可以出門拜年了！', partIds: ['lantern'] },
    ],
    palette: [
        ...HOBBY_PALETTE,
        { id: 'cny-red', name: '新春朱紅', hex: '#b3261e' },
        { id: 'cream', name: '羊毛米白', hex: '#efe6d2' },
        { id: 'jade', name: '玉綠', hex: '#3f8f6b' },
    ],
    decals: [
        { id: 'fu', label: '福字', aspect: 1, art: { kind: 'text', text: '福', color: '#f5cf4a', outline: '#7a1414' } },
        { id: 'spring', label: '春字', aspect: 1, art: { kind: 'text', text: '春', color: '#f5cf4a', outline: '#7a1414' } },
        { id: 'year', label: '2027', aspect: 2.4, art: { kind: 'text', text: '2027', color: '#f2f1ec', outline: '#7a1414' } },
        { id: 'yg27', label: 'YG-27 標誌', aspect: 2.4, art: { kind: 'text', text: 'YG-27', color: '#f5cf4a', outline: '#26282c' } },
        { id: 'star', label: '金星', aspect: 1, art: { kind: 'star', color: '#f5cf4a', outline: '#7a1414' } },
        { id: 'roundel', label: '新春圓標', aspect: 1, art: { kind: 'roundel', colors: ['#7a1414', '#f5cf4a', '#b3261e'] } },
        { id: 'stripes', label: '紅金條紋', aspect: 2.6, art: { kind: 'stripes', colors: ['#b3261e', '#f5cf4a'] } },
        { id: 'heart', label: '愛心', aspect: 1, art: { kind: 'heart', color: '#e57aa8' } },
    ],
    decalSize: { min: 0.12, max: 0.9, default: 0.32 },
}
