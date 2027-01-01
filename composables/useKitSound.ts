import type { Ref } from 'vue'

// 數位套件工作台的音效（Web Audio 即時合成，不用音檔）：剪湯口、零件取下、裝上、打磨、拍照快門；enabled 關掉時全部靜音
// 手機另外用短震動加強剪湯口的手感（不支援的裝置自動略過）
export function useKitSound(enabled: Ref<boolean>) {
    let audio: AudioContext | null = null

    function context() {
        if (!enabled.value || typeof AudioContext === 'undefined') return null
        audio ??= new AudioContext()
        if (audio.state === 'suspended') void audio.resume()
        return audio
    }

    // 一段衰減的雜訊（shape 決定音量曲線），經過濾波器輸出
    function noise(ctx: AudioContext, seconds: number, volume: number, filter: { type: BiquadFilterType, frequency: number }, shape: (t: number) => number, delay = 0) {
        const length = Math.floor(ctx.sampleRate * seconds)
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
        const data = buffer.getChannelData(0)
        for (let index = 0; index < length; index++) data[index] = (Math.random() * 2 - 1) * shape(index / length)
        const source = ctx.createBufferSource()
        const biquad = ctx.createBiquadFilter()
        const gain = ctx.createGain()
        biquad.type = filter.type
        biquad.frequency.value = filter.frequency
        gain.gain.value = volume
        source.buffer = buffer
        source.connect(biquad).connect(gain).connect(ctx.destination)
        source.start(ctx.currentTime + delay)
    }

    // 一個音高滑動的短音
    function tone(ctx: AudioContext, from: number, to: number, seconds: number, volume: number, type: OscillatorType = 'sine', delay = 0) {
        const start = ctx.currentTime + delay
        const oscillator = ctx.createOscillator()
        const gain = ctx.createGain()
        oscillator.type = type
        oscillator.frequency.setValueAtTime(from, start)
        oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds)
        gain.gain.setValueAtTime(volume, start)
        gain.gain.exponentialRampToValueAtTime(0.001, start + seconds)
        oscillator.connect(gain).connect(ctx.destination)
        oscillator.start(start)
        oscillator.stop(start + seconds + 0.02)
    }

    // 剪湯口：清脆的「喀擦」（高頻雜訊＋往下掉的短音），加一下短震動
    function snip() {
        if (enabled.value) navigator.vibrate?.(18)
        const ctx = context()
        if (!ctx) return
        noise(ctx, 0.06, 0.5, { type: 'highpass', frequency: 2500 }, t => (1 - t) ** 4)
        tone(ctx, 2200, 500, 0.07, 0.25, 'triangle')
        noise(ctx, 0.04, 0.3, { type: 'bandpass', frequency: 1200 }, t => (1 - t) ** 2, 0.05)
    }

    // 零件整個取下：輕快的兩個音
    function pop() {
        const ctx = context()
        if (!ctx) return
        tone(ctx, 660, 880, 0.12, 0.18, 'sine')
        tone(ctx, 990, 1320, 0.16, 0.16, 'sine', 0.09)
    }

    // 零件裝上：低沉的「咔」一聲卡進去
    function click() {
        if (enabled.value) navigator.vibrate?.([10, 30, 14])
        const ctx = context()
        if (!ctx) return
        tone(ctx, 320, 120, 0.09, 0.35, 'square')
        noise(ctx, 0.05, 0.35, { type: 'lowpass', frequency: 1600 }, t => (1 - t) ** 3)
    }

    // 打磨：短促的沙沙聲
    function sand() {
        const ctx = context()
        if (!ctx) return
        noise(ctx, 0.25, 0.25, { type: 'lowpass', frequency: 1800 }, t => Math.sin(Math.PI * t))
    }

    // 拍照快門：「喀－嚓」兩段機械聲
    function shutter() {
        if (enabled.value) navigator.vibrate?.(12)
        const ctx = context()
        if (!ctx) return
        noise(ctx, 0.05, 0.45, { type: 'bandpass', frequency: 3200 }, t => (1 - t) ** 3)
        tone(ctx, 900, 300, 0.05, 0.2, 'square')
        noise(ctx, 0.07, 0.4, { type: 'bandpass', frequency: 2000 }, t => (1 - t) ** 2, 0.09)
    }

    onBeforeUnmount(() => {
        void audio?.close()
        audio = null
    })

    return { snip, pop, click, sand, shutter }
}
