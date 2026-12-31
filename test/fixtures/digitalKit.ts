import type { DigitalKit } from '~/types/digitalKit'

// 數位套件測試用的小套件：身體（根）→ 頭、手臂；底座獨立；身體兩個湯口，其餘一個；頭有兩個塗裝區、手臂有可動關節
export const testKit: DigitalKit = {
    slug: 'test-kit',
    title: '測試套件',
    summary: '測試用',
    difficulty: 1,
    boxArt: { seriesNo: 'No.00', tagline: '測試', features: [], colors: { top: '#000000', bottom: '#000000', burst: '#ffffff', accent: '#ff0000' }, view: [0, 0, 1], paints: {}, poses: {}, decals: [] },
    runners: [{ id: 'A', label: 'A 板件', color: '#ffffff', size: [6, 4], bars: [{ axis: 'v', at: 0 }, { axis: 'h', at: 0 }] }],
    parts: [
        { id: 'body', code: 'A1', name: '身體', runner: 'A', pieces: [{ shape: { kind: 'box', size: [1, 1, 1] } }], runnerPosition: [-1.5, 1], gates: [{ at: [-0.5, 0], dir: 'left' }, { at: [0.5, 0], dir: 'right' }], attach: { parent: null, position: [0, 1, 0] } },
        { id: 'head', code: 'A2', name: '頭', runner: 'A', pieces: [{ shape: { kind: 'sphere', radius: 0.4 }, zone: 'face' }, { shape: { kind: 'box', size: [0.3, 0.1, 0.3] }, position: [0, 0.4, 0], zone: 'hat' }, { shape: { kind: 'box', size: [0.2, 0.1, 0.1] }, fixedColor: '#000000' }], runnerPosition: [1.5, 1], gates: [{ at: [0, 0.4], dir: 'up' }], attach: { parent: 'body', position: [0, 2, 0] }, zones: [{ id: 'face', name: '臉' }, { id: 'hat', name: '帽子' }] },
        { id: 'arm', code: 'A3', name: '手臂', runner: 'A', pieces: [{ shape: { kind: 'capsule', radius: 0.1, length: 0.5 } }], runnerPosition: [-1.5, -1], gates: [{ at: [0, -0.35], dir: 'down' }], attach: { parent: 'body', position: [0.7, 1, 0] }, joint: { label: '舉手', axis: [0, 0, 1], min: -90, max: 90 } },
        { id: 'stand', code: 'A4', name: '底座', runner: 'A', pieces: [{ shape: { kind: 'cylinder', radiusTop: 0.8, radiusBottom: 0.8, height: 0.1 } }], runnerPosition: [1.5, -1], gates: [{ at: [-0.8, 0], dir: 'left' }], attach: { parent: null, position: [0, 0, 0] } },
    ],
    steps: [
        { title: '身體與底座', description: '', partIds: ['body', 'stand'] },
        { title: '頭與手臂', description: '', partIds: ['head', 'arm'] },
    ],
    palette: [{ id: 'red', name: '紅', hex: '#ff0000' }, { id: 'blue', name: '藍', hex: '#0000ff' }],
    decals: [{ id: 'star', label: '星星', aspect: 1, art: { kind: 'star', color: '#ffff00' } }],
    decalSize: { min: 0.1, max: 1, default: 0.3 },
}

export const ALL_TEST_GATES = ['body:0', 'body:1', 'head:0', 'arm:0', 'stand:0']
