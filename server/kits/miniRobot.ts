import type { DigitalKit, KitPaletteColor } from '~/types/digitalKit'

// 第一盒：原創 Q 版機器人「小鋼丸 MK-1」，零件用基本形狀拼成；座標說明見 types/digitalKit.ts

const VISOR = '#1c2533'
const EYE = '#7fe3ff'
const DARK = '#2e3238'

// 模型漆色盤：之後的套件可以沿用或自訂
export const HOBBY_PALETTE: KitPaletteColor[] = [
    { id: 'white', name: '白', hex: '#f2f1ec' },
    { id: 'light-gray', name: '淺灰', hex: '#b9bdc3' },
    { id: 'gunmetal', name: '鐵灰', hex: '#5a6068' },
    { id: 'black', name: '黑', hex: '#26282c' },
    { id: 'red', name: '紅', hex: '#c8352e' },
    { id: 'orange', name: '橘', hex: '#e3772b' },
    { id: 'yellow', name: '黃', hex: '#f0c419' },
    { id: 'lime', name: '草綠', hex: '#7fa33d' },
    { id: 'olive', name: '軍綠', hex: '#556b2f' },
    { id: 'sky', name: '天藍', hex: '#4aa3df' },
    { id: 'blue', name: '藍', hex: '#2156b8' },
    { id: 'purple', name: '紫', hex: '#6c4bb6' },
    { id: 'pink', name: '粉紅', hex: '#e57aa8' },
    { id: 'gold', name: '金', hex: '#c9a43a' },
    { id: 'silver', name: '銀', hex: '#c3c7cc' },
    { id: 'copper', name: '銅', hex: '#b06d3c' },
]

const armPieces = (side: 1 | -1) => [
    { shape: { kind: 'sphere', radius: 0.34 }, position: [0, 0.15, 0] },
    { shape: { kind: 'cylinder', radiusTop: 0.2, radiusBottom: 0.22, height: 0.75 }, position: [side * 0.04, -0.33, 0] },
    { shape: { kind: 'box', size: [0.42, 0.36, 0.42], radius: 0.08 }, position: [side * 0.04, -0.84, 0] },
] satisfies DigitalKit['parts'][number]['pieces']

const legPieces = [
    { shape: { kind: 'box', size: [0.46, 0.8, 0.56], radius: 0.08 }, position: [0, 0.1, 0] },
    { shape: { kind: 'box', size: [0.6, 0.3, 0.86], radius: 0.1 }, position: [0, -0.4, 0.1] },
] satisfies DigitalKit['parts'][number]['pieces']

export const miniRobotKit: DigitalKit = {
    slug: 'mini-robot-mk1',
    title: 'Q 版機器人 小鋼丸 MK-1',
    summary: '圓滾滾的原創小機器人，10 個零件、附步槍與展示底座，適合第一次組裝。',
    runners: [
        { id: 'A', label: 'A 板件', color: '#ecebe5', size: [6, 4.8], bars: [{ axis: 'v', at: 0 }, { axis: 'h', at: 0 }] },
        { id: 'B', label: 'B 板件', color: '#3a6fc4', size: [6.8, 5.2], bars: [{ axis: 'v', at: -1.15 }, { axis: 'v', at: 1.15 }, { axis: 'h', at: 0 }] },
    ],
    parts: [
        {
            id: 'torso', code: 'A1', name: '身體', runner: 'A',
            pieces: [
                { shape: { kind: 'box', size: [1.6, 1.3, 1.1], radius: 0.18 } },
                { shape: { kind: 'box', size: [1.0, 0.5, 0.16], radius: 0.06 }, position: [0, 0.15, 0.56] },
                { shape: { kind: 'box', size: [0.5, 0.12, 0.1] }, position: [0, -0.3, 0.56], fixedColor: DARK },
            ],
            runnerPosition: [-1.5, 1.2],
            gates: [{ at: [-0.8, 0], dir: 'left' }, { at: [0.8, 0], dir: 'right' }],
            attach: { parent: null, position: [0, 2.2, 0] },
        },
        {
            id: 'head', code: 'A3', name: '頭', runner: 'A',
            pieces: [
                { shape: { kind: 'box', size: [1.5, 1.1, 1.2], radius: 0.22 } },
                { shape: { kind: 'box', size: [1.12, 0.34, 0.1], radius: 0.05 }, position: [0, 0.05, 0.6], fixedColor: VISOR },
                { shape: { kind: 'sphere', radius: 0.09 }, position: [-0.25, 0.06, 0.64], fixedColor: EYE, glow: true },
                { shape: { kind: 'sphere', radius: 0.09 }, position: [0.25, 0.06, 0.64], fixedColor: EYE, glow: true },
                { shape: { kind: 'cylinder', radiusTop: 0.2, radiusBottom: 0.2, height: 0.16 }, position: [-0.8, 0, 0], rotation: [0, 0, 90] },
                { shape: { kind: 'cylinder', radiusTop: 0.2, radiusBottom: 0.2, height: 0.16 }, position: [0.8, 0, 0], rotation: [0, 0, 90] },
                { shape: { kind: 'cylinder', radiusTop: 0.035, radiusBottom: 0.045, height: 0.5 }, position: [0.45, 0.78, 0] },
                { shape: { kind: 'sphere', radius: 0.09 }, position: [0.45, 1.04, 0] },
            ],
            runnerPosition: [1.5, 1.05],
            gates: [{ at: [-0.88, 0], dir: 'left' }, { at: [0.88, 0], dir: 'right' }],
            attach: { parent: 'torso', position: [0, 3.4, 0] },
        },
        {
            id: 'waist', code: 'A2', name: '腰部', runner: 'A',
            pieces: [
                { shape: { kind: 'box', size: [1.1, 0.45, 0.86], radius: 0.1 } },
                { shape: { kind: 'box', size: [0.5, 0.36, 0.12], radius: 0.04 }, position: [0, -0.05, 0.46] },
            ],
            runnerPosition: [-1.5, -1.2],
            gates: [{ at: [-0.55, 0], dir: 'left' }, { at: [0.55, 0], dir: 'right' }],
            attach: { parent: 'torso', position: [0, 1.35, 0] },
        },
        {
            id: 'backpack', code: 'A4', name: '背包', runner: 'A',
            pieces: [
                { shape: { kind: 'box', size: [1.1, 1.0, 0.45], radius: 0.12 } },
                { shape: { kind: 'cylinder', radiusTop: 0.12, radiusBottom: 0.17, height: 0.4 }, position: [-0.3, -0.6, -0.05], fixedColor: DARK },
                { shape: { kind: 'cylinder', radiusTop: 0.12, radiusBottom: 0.17, height: 0.4 }, position: [0.3, -0.6, -0.05], fixedColor: DARK },
            ],
            runnerPosition: [1.5, -1.15],
            gates: [{ at: [-0.55, 0.1], dir: 'left' }, { at: [0.55, 0.1], dir: 'right' }],
            attach: { parent: 'torso', position: [0, 2.3, -0.76] },
        },
        {
            id: 'arm-r', code: 'B1', name: '右手臂', runner: 'B',
            pieces: armPieces(-1),
            runnerPosition: [-2.27, 1.35],
            gates: [{ at: [-0.34, 0.15], dir: 'left' }, { at: [0.34, 0.15], dir: 'right' }],
            attach: { parent: 'torso', position: [-1.15, 2.35, 0] },
        },
        {
            id: 'arm-l', code: 'B2', name: '左手臂', runner: 'B',
            pieces: armPieces(1),
            runnerPosition: [2.27, 1.35],
            gates: [{ at: [-0.34, 0.15], dir: 'left' }, { at: [0.34, 0.15], dir: 'right' }],
            attach: { parent: 'torso', position: [1.15, 2.35, 0] },
        },
        {
            id: 'leg-r', code: 'B3', name: '右腳', runner: 'B',
            pieces: legPieces,
            runnerPosition: [-2.27, -1.3],
            gates: [{ at: [-0.23, 0.1], dir: 'left' }, { at: [0.23, 0.1], dir: 'right' }],
            attach: { parent: 'waist', position: [-0.35, 0.65, 0] },
        },
        {
            id: 'leg-l', code: 'B4', name: '左腳', runner: 'B',
            pieces: legPieces,
            runnerPosition: [2.27, -1.3],
            gates: [{ at: [-0.23, 0.1], dir: 'left' }, { at: [0.23, 0.1], dir: 'right' }],
            attach: { parent: 'waist', position: [0.35, 0.65, 0] },
        },
        {
            id: 'rifle', code: 'B5', name: '步槍', runner: 'B',
            pieces: [
                { shape: { kind: 'box', size: [0.24, 0.3, 1.0], radius: 0.05 } },
                { shape: { kind: 'cylinder', radiusTop: 0.06, radiusBottom: 0.07, height: 0.7 }, position: [0, 0.04, 0.85], rotation: [90, 0, 0] },
                { shape: { kind: 'box', size: [0.12, 0.12, 0.4], radius: 0.03 }, position: [0, 0.22, 0] },
                { shape: { kind: 'box', size: [0.16, 0.34, 0.16], radius: 0.03 }, position: [0, -0.28, -0.12] },
            ],
            runnerPosition: [-0.35, 0.75],
            runnerRotation: [0, 90, 0],
            gates: [{ at: [-0.3, -0.15], dir: 'down' }, { at: [0.8, -0.03], dir: 'down' }],
            attach: { parent: 'arm-r', position: [-1.19, 1.45, 0.3] },
        },
        {
            id: 'stand', code: 'B6', name: '展示底座', runner: 'B',
            pieces: [
                { shape: { kind: 'cylinder', radiusTop: 0.95, radiusBottom: 1.0, height: 0.15 } },
            ],
            runnerPosition: [0, -1.3],
            runnerRotation: [90, 0, 0],
            gates: [{ at: [-1.0, 0], dir: 'left' }, { at: [1.0, 0], dir: 'right' }],
            attach: { parent: null, position: [0, 0.025, 0] },
        },
    ],
    steps: [
        { title: '身體與腰部', description: '從 A 板件剪下 A1 身體與 A2 腰部，先裝身體，再把腰部接在身體下方。', partIds: ['torso', 'waist'] },
        { title: '頭部', description: '剪下 A3 頭，裝在身體上方。', partIds: ['head'] },
        { title: '背包', description: '剪下 A4 背包，裝在身體後方。', partIds: ['backpack'] },
        { title: '雙手', description: '從 B 板件剪下 B1、B2 手臂，裝在身體兩側。', partIds: ['arm-r', 'arm-l'] },
        { title: '雙腳', description: '剪下 B3、B4 腳，接在腰部下方。', partIds: ['leg-r', 'leg-l'] },
        { title: '武器與底座', description: '剪下 B5 步槍交給右手，最後放上 B6 展示底座就完成了！', partIds: ['rifle', 'stand'] },
    ],
    palette: HOBBY_PALETTE,
    decals: [
        { id: 'mk1', label: 'MK-1 標誌', aspect: 2.2, art: { kind: 'text', text: 'MK-1', color: '#f2f1ec', outline: '#1c2533' } },
        { id: 'no07', label: '機體編號', aspect: 1.4, art: { kind: 'text', text: '07', color: '#c8352e', outline: '#f2f1ec' } },
        { id: 'caution', label: '警告斑馬線', aspect: 2.6, art: { kind: 'stripes', colors: ['#f0c419', '#26282c'] } },
        { id: 'star', label: '星星徽章', aspect: 1, art: { kind: 'star', color: '#f0c419', outline: '#26282c' } },
        { id: 'roundel', label: '圓形標誌', aspect: 1, art: { kind: 'roundel', colors: ['#2156b8', '#f2f1ec', '#c8352e'] } },
        { id: 'chevron', label: '階級條紋', aspect: 1.3, art: { kind: 'chevron', color: '#f2f1ec' } },
        { id: 'heart', label: '愛心', aspect: 1, art: { kind: 'heart', color: '#e57aa8' } },
    ],
    decalSize: { min: 0.12, max: 0.9, default: 0.35 },
}
