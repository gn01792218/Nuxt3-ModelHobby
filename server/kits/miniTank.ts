import type { DigitalKit, KitPart } from '~/types/digitalKit'
import { HOBBY_PALETTE } from './miniRobot'

// 第二盒：原創 Q 版戰車「豆丁 MT-01」，13 個零件、3 張板件；砲塔可轉、砲管可上下、艙蓋可開、機槍可轉；座標說明見 types/digitalKit.ts

const DARK = '#2e3238'
const LAMP = '#ffe7a3'
const GOLD = '#c9a43a'

const trackPart = (id: string, code: string, name: string, side: 1 | -1, runnerY: number): KitPart => ({
    id, code, name, runner: 'B',
    pieces: [
        { shape: { kind: 'box', size: [0.5, 0.7, 3.8], radius: 0.24 }, zone: 'track' },
        ...[-1.35, -0.45, 0.45, 1.35].map(z => ({
            shape: { kind: 'cylinder' as const, radiusTop: 0.24, radiusBottom: 0.24, height: 0.12 },
            position: [side * 0.27, -0.05, z] as [number, number, number],
            rotation: [0, 0, 90] as [number, number, number],
            zone: 'wheel',
        })),
    ],
    runnerPosition: [-1.5, runnerY],
    runnerRotation: [0, 90, 0],
    gates: [{ at: [-1.9, 0], dir: 'left' }, { at: [1.9, 0], dir: 'right' }],
    attach: { parent: 'hull-lower', position: [side * 0.95, 0.51, 0] },
    zones: [{ id: 'track', name: '履帶' }, { id: 'wheel', name: '負重輪' }],
})

// 煙霧彈發射器：一側三管，往前上方斜
const smokeTubes = (side: 1 | -1) => [0.72, 0.84, 0.96].map(x => ({
    shape: { kind: 'cylinder' as const, radiusTop: 0.06, radiusBottom: 0.06, height: 0.25 },
    position: [side * x, 0.1, 0] as [number, number, number],
    rotation: [60, 0, 0] as [number, number, number],
}))

export const miniTankKit: DigitalKit = {
    slug: 'mini-tank-mt01',
    title: 'Q 版戰車 豆丁 MT-01',
    summary: '圓潤可愛的原創小戰車，13 個零件，砲塔可以轉、艙蓋可以打開，車體與履帶可以分色塗裝。',
    difficulty: 3,
    boxArt: {
        seriesNo: 'No.02',
        tagline: '小小車身，大大火力',
        features: ['13 個零件', '免膠水', '分色上色', '砲塔可轉'],
        colors: { top: '#7f8f3e', bottom: '#1d220e', burst: '#f0c419', accent: '#c8352e' },
        view: [0.85, 0.32, 1],
        paints: {
            'stand': { color: 'black', finish: 'gloss' },
            'hull-lower': { color: 'olive', finish: 'matte' },
            'track-l': { color: 'black', finish: 'matte' },
            'track-l/wheel': { color: 'gunmetal', finish: 'metal' },
            'track-r': { color: 'black', finish: 'matte' },
            'track-r/wheel': { color: 'gunmetal', finish: 'metal' },
            'hull-upper': { color: 'olive', finish: 'matte' },
            'exhaust': { color: 'copper', finish: 'metal' },
            'turret': { color: 'olive', finish: 'matte' },
            'turret/mantlet': { color: 'sand', finish: 'matte' },
            'barrel': { color: 'olive', finish: 'matte' },
            'barrel/muzzle': { color: 'black', finish: 'metal' },
            'hatch': { color: 'olive', finish: 'matte' },
            'mg': { color: 'gunmetal', finish: 'metal' },
            'antenna': { color: 'black', finish: 'matte' },
            'toolbox': { color: 'sand', finish: 'matte' },
            'smoke': { color: 'gunmetal', finish: 'matte' },
        },
        poses: { 'turret': 35, 'barrel': 8, 'hatch': 75, 'mg': -35 },
        decals: [
            { decalId: 'no301', partId: 'hull-upper', piece: 0, position: [1.0, 0, -0.55], normal: [1, 0, 0], size: 0.3, angle: 0 },
            { decalId: 'star', partId: 'hull-upper', piece: 0, position: [0.55, 0.02, 1.5], normal: [0, 0, 1], size: 0.28, angle: 0 },
        ],
    },
    runners: [
        { id: 'A', label: 'A 板件', color: '#6b7a3a', size: [8.4, 4.8], bars: [{ axis: 'v', at: -1.1 }, { axis: 'v', at: 1.45 }] },
        { id: 'B', label: 'B 板件', color: '#44494f', size: [8, 4.2], bars: [{ axis: 'v', at: 0.9 }] },
        { id: 'C', label: 'C 板件', color: '#b8a77a', size: [8.2, 5], bars: [{ axis: 'v', at: -0.7 }, { axis: 'v', at: 1.6 }] },
    ],
    parts: [
        {
            id: 'hull-lower', code: 'A1', name: '車體下部', runner: 'A',
            pieces: [
                { shape: { kind: 'box', size: [1.4, 0.6, 3.6], radius: 0.12 }, zone: 'body' },
                { shape: { kind: 'box', size: [2.5, 0.08, 3.9], radius: 0.03 }, position: [0, 0.35, 0], zone: 'fender' },
                { shape: { kind: 'sphere', radius: 0.09 }, position: [-0.85, 0.45, 1.86], fixedColor: LAMP, glow: true },
                { shape: { kind: 'sphere', radius: 0.09 }, position: [0.85, 0.45, 1.86], fixedColor: LAMP, glow: true },
            ],
            runnerPosition: [-2.7, 0],
            runnerRotation: [90, 0, 0],
            gates: [{ at: [-0.7, 0.8], dir: 'left' }, { at: [-0.7, -0.8], dir: 'left' }, { at: [0, 1.8], dir: 'up' }],
            attach: { parent: 'stand', position: [0, 0.55, 0] },
            zones: [{ id: 'body', name: '車體' }, { id: 'fender', name: '擋泥板' }],
        },
        {
            id: 'hull-upper', code: 'A2', name: '車體上部', runner: 'A',
            pieces: [
                { shape: { kind: 'box', size: [2.0, 0.45, 3.0], radius: 0.14 } },
                { shape: { kind: 'box', size: [1.2, 0.06, 0.7], radius: 0.02 }, position: [0, 0.24, -1.0], fixedColor: DARK },
            ],
            runnerPosition: [0.1, 0],
            runnerRotation: [90, 0, 0],
            gates: [{ at: [-1.0, 0.6], dir: 'left' }, { at: [1.0, -0.6], dir: 'right' }],
            attach: { parent: 'hull-lower', position: [0, 1.16, -0.1] },
        },
        {
            id: 'turret', code: 'A3', name: '砲塔', runner: 'A',
            pieces: [
                { shape: { kind: 'box', size: [1.5, 0.55, 1.7], radius: 0.22 }, zone: 'main' },
                { shape: { kind: 'box', size: [0.7, 0.45, 0.25], radius: 0.08 }, position: [0, 0, 0.95], zone: 'mantlet' },
                { shape: { kind: 'cylinder', radiusTop: 0.26, radiusBottom: 0.28, height: 0.18 }, position: [-0.35, 0.36, -0.2], zone: 'main' },
            ],
            runnerPosition: [2.8, 0.75],
            runnerRotation: [90, 0, 0],
            gates: [{ at: [-0.75, 0.3], dir: 'left' }, { at: [0.75, 0.3], dir: 'right' }],
            attach: { parent: 'hull-upper', position: [0, 1.66, 0.1] },
            zones: [{ id: 'main', name: '砲塔' }, { id: 'mantlet', name: '防盾' }],
            joint: { label: '砲塔旋轉', axis: [0, 1, 0], min: -180, max: 180 },
        },
        {
            id: 'hatch', code: 'A4', name: '艙蓋', runner: 'A',
            pieces: [
                { shape: { kind: 'cylinder', radiusTop: 0.22, radiusBottom: 0.22, height: 0.06 } },
                { shape: { kind: 'box', size: [0.14, 0.04, 0.04] }, position: [0, 0.05, 0.1] },
            ],
            runnerPosition: [2.8, -1.4],
            runnerRotation: [90, 0, 0],
            gates: [{ at: [-0.22, 0], dir: 'left' }, { at: [0.22, 0], dir: 'right' }],
            attach: { parent: 'turret', position: [-0.35, 2.14, -0.1] },
            //鉸鏈在艙蓋後緣，往後掀開
            joint: { label: '打開艙蓋', axis: [-1, 0, 0], pivot: [-0.35, 2.14, -0.32], min: 0, max: 110 },
        },
        trackPart('track-l', 'B1', '左履帶', 1, 1.4),
        trackPart('track-r', 'B2', '右履帶', -1, 0.3),
        {
            id: 'barrel', code: 'B3', name: '砲管', runner: 'B',
            pieces: [
                { shape: { kind: 'cylinder', radiusTop: 0.08, radiusBottom: 0.1, height: 1.6 }, rotation: [90, 0, 0], zone: 'barrel' },
                { shape: { kind: 'cylinder', radiusTop: 0.13, radiusBottom: 0.13, height: 0.16 }, rotation: [90, 0, 0], zone: 'barrel' },
                { shape: { kind: 'cylinder', radiusTop: 0.14, radiusBottom: 0.14, height: 0.22 }, position: [0, 0, 0.85], rotation: [90, 0, 0], zone: 'muzzle' },
            ],
            runnerPosition: [2.2, 1.4],
            runnerRotation: [0, 90, 0],
            gates: [{ at: [-0.8, 0], dir: 'left' }, { at: [0.96, 0], dir: 'right' }],
            attach: { parent: 'turret', position: [0, 1.66, 1.95] },
            zones: [{ id: 'barrel', name: '砲管' }, { id: 'muzzle', name: '砲口' }],
            joint: { label: '砲管上下', axis: [-1, 0, 0], pivot: [0, 1.66, 1.05], min: -5, max: 20 },
        },
        {
            id: 'exhaust', code: 'B4', name: '排氣管', runner: 'B',
            pieces: [
                { shape: { kind: 'cylinder', radiusTop: 0.09, radiusBottom: 0.09, height: 0.5 }, position: [-0.45, 0, 0], rotation: [90, 0, 0] },
                { shape: { kind: 'cylinder', radiusTop: 0.09, radiusBottom: 0.09, height: 0.5 }, position: [0.45, 0, 0], rotation: [90, 0, 0] },
                { shape: { kind: 'cylinder', radiusTop: 0.07, radiusBottom: 0.07, height: 0.06 }, position: [-0.45, 0, -0.27], rotation: [90, 0, 0], fixedColor: DARK },
                { shape: { kind: 'cylinder', radiusTop: 0.07, radiusBottom: 0.07, height: 0.06 }, position: [0.45, 0, -0.27], rotation: [90, 0, 0], fixedColor: DARK },
            ],
            runnerPosition: [2.2, -0.6],
            runnerRotation: [90, 0, 0],
            gates: [{ at: [-0.54, 0], dir: 'left' }, { at: [0.54, 0], dir: 'right' }],
            attach: { parent: 'hull-upper', position: [0, 1.05, -1.75] },
        },
        {
            id: 'mg', code: 'C1', name: '機槍', runner: 'C',
            pieces: [
                { shape: { kind: 'cylinder', radiusTop: 0.07, radiusBottom: 0.07, height: 0.2 } },
                { shape: { kind: 'box', size: [0.1, 0.12, 0.5], radius: 0.02 }, position: [0, 0.14, 0.15] },
                { shape: { kind: 'cylinder', radiusTop: 0.025, radiusBottom: 0.03, height: 0.45 }, position: [0, 0.15, 0.6], rotation: [90, 0, 0] },
            ],
            runnerPosition: [0.4, 1.6],
            runnerRotation: [0, 90, 0],
            gates: [{ at: [-0.1, 0.14], dir: 'left' }, { at: [0.83, 0.15], dir: 'right' }],
            attach: { parent: 'turret', position: [0.4, 2.035, -0.1] },
            joint: { label: '機槍旋轉', axis: [0, 1, 0], min: -90, max: 90 },
        },
        {
            id: 'antenna', code: 'C2', name: '天線', runner: 'C',
            pieces: [
                { shape: { kind: 'cylinder', radiusTop: 0.06, radiusBottom: 0.06, height: 0.1 } },
                { shape: { kind: 'cylinder', radiusTop: 0.015, radiusBottom: 0.022, height: 1.2 }, position: [0, 0.65, 0] },
            ],
            runnerPosition: [0.4, -0.8],
            gates: [{ at: [0.06, 0], dir: 'right' }, { at: [0, -0.05], dir: 'down' }],
            attach: { parent: 'turret', position: [0.55, 1.985, -0.6] },
        },
        {
            id: 'toolbox', code: 'C3', name: '工具箱', runner: 'C',
            pieces: [
                { shape: { kind: 'box', size: [1.1, 0.35, 0.42], radius: 0.05 } },
                { shape: { kind: 'box', size: [0.1, 0.12, 0.03] }, position: [-0.3, 0.05, -0.22], fixedColor: DARK },
                { shape: { kind: 'box', size: [0.1, 0.12, 0.03] }, position: [0.3, 0.05, -0.22], fixedColor: DARK },
            ],
            runnerPosition: [2.85, 1.2],
            gates: [{ at: [-0.55, 0], dir: 'left' }, { at: [0.55, 0], dir: 'right' }],
            attach: { parent: 'turret', position: [0, 1.66, -0.95] },
        },
        {
            id: 'stand', code: 'C4', name: '展示台', runner: 'C',
            pieces: [
                { shape: { kind: 'box', size: [2.8, 0.16, 4.0], radius: 0.06 } },
                { shape: { kind: 'box', size: [1.0, 0.1, 0.04] }, position: [0, 0, 2.02], fixedColor: GOLD },
            ],
            runnerPosition: [-2.4, 0],
            runnerRotation: [90, 0, 0],
            gates: [{ at: [-1.4, 1], dir: 'left' }, { at: [1.4, -1], dir: 'right' }],
            attach: { parent: null, position: [0, 0.08, 0] },
        },
        {
            id: 'smoke', code: 'C5', name: '煙霧彈發射器', runner: 'C',
            pieces: [...smokeTubes(-1), ...smokeTubes(1)],
            runnerPosition: [2.85, -0.9],
            gates: [{ at: [-1.03, 0.1], dir: 'left' }, { at: [1.03, 0.1], dir: 'right' }],
            attach: { parent: 'turret', position: [0, 1.66, 0.5] },
        },
    ],
    steps: [
        { title: '展示台與車體下部', description: '從 C 板件剪下 C4 展示台先放好，再從 A 板件剪下 A1 車體下部放上去。', partIds: ['stand', 'hull-lower'] },
        { title: '履帶', description: '從 B 板件剪下 B1、B2 履帶，裝在車體兩側。', partIds: ['track-l', 'track-r'] },
        { title: '車體上部與排氣管', description: '剪下 A2 車體上部蓋在車體上，再把 B4 排氣管裝在車尾。', partIds: ['hull-upper', 'exhaust'] },
        { title: '砲塔與砲管', description: '剪下 A3 砲塔放在車體上部，再把 B3 砲管插進防盾。', partIds: ['turret', 'barrel'] },
        { title: '艙蓋與機槍', description: '剪下 A4 艙蓋蓋在指揮塔上，C1 機槍裝在砲塔頂部右側。', partIds: ['hatch', 'mg'] },
        { title: '裝備', description: '最後裝上 C5 煙霧彈發射器、C3 工具箱與 C2 天線，豆丁就完成了！', partIds: ['smoke', 'toolbox', 'antenna'] },
    ],
    palette: [
        ...HOBBY_PALETTE,
        { id: 'sand', name: '沙漠黃', hex: '#c8ad6e' },
        { id: 'field-gray', name: '灰綠', hex: '#7d8066' },
        { id: 'rust', name: '鏽紅', hex: '#8a4b2a' },
    ],
    decals: [
        { id: 'no301', label: '車號 301', aspect: 1.8, art: { kind: 'text', text: '301', color: '#f2f1ec', outline: '#26282c' } },
        { id: 'mt01', label: 'MT-01 標誌', aspect: 2.4, art: { kind: 'text', text: 'MT-01', color: '#f0c419', outline: '#26282c' } },
        { id: 'star', label: '白星徽章', aspect: 1, art: { kind: 'star', color: '#f2f1ec', outline: '#26282c' } },
        { id: 'unit', label: '部隊圓標', aspect: 1, art: { kind: 'roundel', colors: ['#26282c', '#f0c419', '#556b2f'] } },
        { id: 'caution', label: '警告斑馬線', aspect: 2.6, art: { kind: 'stripes', colors: ['#f0c419', '#26282c'] } },
        { id: 'chevron', label: '識別條紋', aspect: 1.3, art: { kind: 'chevron', color: '#f2f1ec' } },
        { id: 'heart', label: '愛心', aspect: 1, art: { kind: 'heart', color: '#e57aa8' } },
    ],
    decalSize: { min: 0.12, max: 0.9, default: 0.3 },
}
