// 洞洞樂音效：破紙聲、中獎叮咚、銘謝惠顧的低音，全部用 Web Audio 現場合成（不下載音檔）
// 預設開啟，盤面上的喇叭按鈕可關閉，選擇記在 localStorage；只在使用者點洞之後才播放（瀏覽器不允許自動播放）
const STORAGE_KEY = 'poke-sound'
const VOLUME = 0.18

let audioContext: AudioContext | null = null

function getContext(): AudioContext | null {
    if (!import.meta.client) return null
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Context) return null
    audioContext ??= new Context()
    if (audioContext.state === 'suspended') void audioContext.resume()
    return audioContext
}

// 破紙：一小段白噪音經帶通濾波，快速衰減
function playTear(context: AudioContext) {
    const duration = 0.2
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let index = 0; index < data.length; index++) data[index] = (Math.random() * 2 - 1) * (1 - index / data.length) ** 2
    const source = context.createBufferSource()
    source.buffer = buffer
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 2200
    filter.Q.value = 0.8
    const gain = context.createGain()
    gain.gain.value = VOLUME * 2
    source.connect(filter).connect(gain).connect(context.destination)
    source.start()
}

function playNotes(context: AudioContext, notes: number[], step: number, type: OscillatorType, delay = 0) {
    notes.forEach((frequency, index) => {
        const start = context.currentTime + delay + index * step
        const oscillator = context.createOscillator()
        oscillator.type = type
        oscillator.frequency.value = frequency
        const gain = context.createGain()
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.exponentialRampToValueAtTime(VOLUME, start + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + step * 1.8)
        oscillator.connect(gain).connect(context.destination)
        oscillator.start(start)
        oscillator.stop(start + step * 2)
    })
}

export default () => {
    const soundOn = useState('poke-sound-on', () => true)

    onMounted(() => {
        soundOn.value = localStorage.getItem(STORAGE_KEY) !== 'off'
    })

    function toggleSound() {
        soundOn.value = !soundOn.value
        localStorage.setItem(STORAGE_KEY, soundOn.value ? 'on' : 'off')
    }

    // 點下去就播破紙聲（同時解鎖瀏覽器的音效）
    function playPokeSound() {
        const context = soundOn.value ? getContext() : null
        if (context) playTear(context)
    }

    // 開獎：中獎是上升的叮咚，銘謝惠顧是兩聲低音
    function playResultSound(won: boolean) {
        const context = soundOn.value ? getContext() : null
        if (!context) return
        if (won) playNotes(context, [523.25, 659.25, 783.99, 1046.5], 0.09, 'triangle')
        else playNotes(context, [392, 293.66], 0.16, 'square')
    }

    return { soundOn, toggleSound, playPokeSound, playResultSound }
}
