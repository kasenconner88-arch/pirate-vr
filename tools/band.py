"""The orchestra: recordings of real instruments, played in tune. Used by music.py (Rookie Island) and islands.py (the Port and the jungle).

Needs: numpy scipy soundfile, ffmpeg, and two sample folders:
  VSCO 2 Community Edition (CC0)      git clone --depth 1 https://github.com/sgossner/vsco-2-ce
  nylon guitar (CC-BY 3.0)            npm pack tonejs-instrument-guitar-nylon-mp3
"""
import sys, os, re, glob, subprocess
import numpy as np, soundfile as sf
from scipy.ndimage import map_coordinates
from scipy.signal import fftconvolve, butter, sosfilt

VSCO, GTR = sys.argv[1:3]; SR = 44100; rng = np.random.default_rng(7)
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(s):
    m = re.match(r'([A-G])([#sb]?)(-?\d)$', s); return PC[m[1]] + {'#': 1, 's': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)
def load(f):
    x, r = sf.read(f, always_2d=True); x = x if x.shape[1] == 2 else np.repeat(x[:, :1], 2, 1)
    if r != SR: n = int(len(x) * SR / r); t = np.arange(n) * r / SR; x = np.stack([map_coordinates(x[:, c], [t], order=3, mode='nearest') for c in (0, 1)], 1)
    a = np.abs(x).max(1); i = int(np.argmax(a > a.max() * .03)); return x[max(0, i - 200):]
def cents_off(x, m):
    """How far the recording is from the note it is labelled as, so every instrument plays in tune."""
    s = x[int(.12 * SR):int(.12 * SR) + 16384].mean(1)
    if len(s) < 8192: return 0.
    s = s * np.hanning(len(s)); f = np.fft.rfft(s, 1 << 18); mag = np.abs(f); hz = 440 * 2 ** ((m - 69) / 12); best, bc = 0, 0.
    for c in np.arange(-60, 61, 2):
        k = np.round(hz * 2 ** (c / 1200) * np.arange(1, 6) * (1 << 18) / SR).astype(int); k = k[k < len(mag)]; v = mag[k].sum()
        if v > best: best, bc = v, c
    return bc
class Inst:
    def __init__(s, files, name, shift=0):
        s.z = {}
        for f in files:
            m = re.search(name, os.path.basename(f)); k = midi(m[1]) + shift; s.z.setdefault(k, []).append(f)
        s.c = {}; s.n = 0
    def get(s, f, m):
        if f not in s.c: x = load(f); x /= np.sqrt((x[:SR] ** 2).mean()) * 8 + 1e-9; s.c[f] = (x, cents_off(x, m))
        return s.c[f]
    def note(s, m, dur, atk, rel, soft=False):
        k = min(s.z, key=lambda z: (abs(z - m), z)); v = s.z[k]; s.n += 1; f = v[0] if soft else v[s.n % len(v)]; x, c = s.get(f, k)
        r = 2 ** ((m - k) / 12 - c / 1200); n = min(int((dur + rel) * SR), int((len(x) - 2) / r)); t = np.arange(n) * r
        y = np.stack([map_coordinates(x[:, i], [t], order=3, mode='nearest') for i in (0, 1)], 1)
        e = np.ones(n); a = min(n, int(atk * SR)); e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) if a else 1; d = min(n, int(rel * SR)); e[n - d:] *= np.cos(np.linspace(0, np.pi / 2, d)) ** 1.5
        return y * e[:, None]
v = lambda p: sorted(glob.glob(f'{VSCO}/{p}'))
N = r'_([A-G]#?\d)_'
violins, violas = Inst(v('Strings/Violin Section/susVib/*_v1.wav'), N, 12), Inst(v('Strings/Viola Section/susvib/*_v1_1.wav'), N, 12)
celli, bass = Inst(v('Strings/Cello Section/susvib/*_v1_1.wav'), N, 12), Inst(v('Strings/Solo Contrabass/Pizz/*_v1_*.wav'), N, 12)
flute, harp, marimba = Inst(v('Woodwinds/Flute/susvib/*.wav'), N, 12), Inst(v('Strings/Harp/*_m*.wav'), N), Inst(v('Percussion/Marimba/*.wav'), N, 12)
guitar = Inst(sorted(glob.glob(f'{GTR}/**/*.mp3', recursive=True)), r'^([A-G]s?\d)\.')
# upright piano recordings are numbered in whole tones from the lowest A
piano = Inst([], ''); piano.z = {}
for f in v('Keys/Upright Piano/Player_dyn1_rr1_*.wav'): piano.z[21 + 2 * int(f[-7:-4])] = [f]
if '--check' in sys.argv:  # confirm the octave labels against the recordings themselves
    for n, I in dict(violins=violins, violas=violas, celli=celli, flute=flute, harp=harp, marimba=marimba, guitar=guitar, piano=piano, bass=bass).items():
        for k, fs in sorted(I.z.items())[1::4]:
            x = load(fs[0])[int(.15 * SR):][:32768].mean(1); a = np.fft.irfft(np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 17)) ** 2); lo = int(SR / 2100); hi = int(SR / 28); a = a[:hi] / a[0]
            j = next((i for i in range(lo, hi - 1) if a[i] > .8 * a[lo * 2:].max() and a[i] >= a[i - 1] and a[i] > a[i + 1]), lo); print(n, k, 'measured', round(69 + 12 * np.log2(SR / j / 440), 1))
    sys.exit()
# ---- mix ----
def hp(x, f): return sosfilt(butter(2, f, 'hp', fs=SR, output='sos'), x, axis=0)
def lp(x, f): return sosfilt(butter(1, f, 'lp', fs=SR, output='sos'), x, axis=0)
def master(bus, gain, send, LEN, name, room=2.4):
    n = int(room * SR); t = np.arange(n) / SR; ir = rng.normal(size=(n, 2)) * (np.exp(-t * 7.9 / room) * np.minimum(1, t / .025))[:, None]; ir = ir * .55 + lp(ir, 2600); ir = hp(ir, 180); ir /= np.sqrt((ir ** 2).sum(0))
    dry = np.zeros((LEN + SR * 8, 2)); wet = dry.copy()
    for k, x in bus.items():
        x = hp(x, 32 if k == 'bass' else 70); x = lp(x, 9000) if k in ('violins', 'pad') else x
        print(k, 'peak %.2f rms %.3f' % (np.abs(x).max() * gain[k], np.sqrt((x ** 2).mean()) * gain[k])); dry += x * gain[k]; wet += x * gain[k] * send[k]
    mix = dry + .8 * np.stack([fftconvolve(wet[:, c], ir[:, c])[:len(dry)] for c in (0, 1)], 1)
    loop = mix[:LEN].copy(); tail = mix[LEN:]; loop[:len(tail)] += tail  # what rings past the end is heard at the start, so the loop has no seam
    loop -= loop.mean(0); loop /= np.sqrt((loop ** 2).mean()) / .11; loop = np.tanh(loop * .8) / .8; print('peak', np.abs(loop).max(), 'seconds', LEN / SR); loop *= min(1, .93 / np.abs(loop).max())
    pad = SR // 4; out = np.concatenate([loop[-pad:], loop, loop[:pad]])  # spare audio on both sides hides the encoder's silent padding
    dst = os.path.join(os.path.dirname(__file__), f'../assets/{name}.mp3'); wav = f'/tmp/{name}.wav'; sf.write(wav, out, SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-b:a', '160k', dst], check=True); os.remove(wav); print('seconds for SONGS in src/audio.js:', name, LEN / SR)
