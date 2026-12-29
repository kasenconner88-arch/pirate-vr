"""Builds assets/foley.mp3 (one-shots) and assets/ambience.mp3 (loops) from CC0 recordings, and prints the tables for src/audio.js.
usage: python3 -I tools/sounds.py <sounds dir of npm game-sound-effects> <whooshes dir of npm @fastmotion/sfx>   (needs numpy, scipy, ffmpeg)"""
import json, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, resample
SR, SRC, WH, ROOT = 44100, sys.argv[1], sys.argv[2], __file__.rsplit('/tools/', 1)[0]
rng = np.random.default_rng(7)

def load(p):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def kit(n): return load(f'{SRC}/{n}.mp3')
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def rate(x, r): return resample(x, max(8, int(len(x) / r)))
def trim(x, dur, fade=.06, head=.004):
    """from the first audible sample, at most `dur` seconds, faded at both ends"""
    i = max(0, np.argmax(np.abs(x) > .02 * np.abs(x).max()) - int(head * SR)); x = x[i:i + int(dur * SR)].copy(); n = min(len(x) // 2, int(fade * SR)); x[-n:] *= np.linspace(1, 0, n) ** 2; m = int(.002 * SR); x[:m] *= np.linspace(0, 1, m); return x
def level(x, rms):
    """equal loudness (of the loud part), then a soft ceiling, so no step sticks out"""
    e = np.sort(x ** 2)[-max(64, len(x) // 3):]; return np.tanh(x * rms / np.sqrt(e.mean() + 1e-12) / .9) * .9
def mix(*parts):
    o = np.zeros(max(int(a * SR) + len(x) for x, a, g in parts))
    for x, a, g in parts: i = int(a * SR); o[i:i + len(x)] += x * g
    return o

S = {}
imp = lambda k, i: kit(f'impact-sounds/{k}_00{i}')
rpg = lambda i: kit(f'rpg-audio/footstep0{i}')
oga = lambda n: kit(f'opengameart/{n}')
S['grass'] = [level(trim(filt(imp('footstep_grass', i), 'lowpass', 7000), .36), .15) for i in range(5)]
S['dirt'] = [level(mix((trim(filt(rpg(i), 'lowpass', 4200), .26), 0, 1), (trim(filt(imp('footstep_grass', i % 5), 'highpass', 1500), .2), .01, .25)), .16) for i in (0, 2, 4, 5, 7)]
S['sand'] = [level(filt(trim(rate(imp('footstep_snow', i), .9), .36, head=.02), 'lowpass', 3600), .13) for i in range(5)]
S['snow'] = [level(trim(imp('footstep_snow', i), .4), .14) for i in range(5)]
S['stone'] = [level(trim(imp('footstep_concrete', i), .2), .16) for i in range(5)]
S['wood'] = [level(trim(filt(imp('footstep_wood', i), 'lowpass', 6000), .28), .17) for i in range(5)]
S['carpet'] = [level(trim(filt(imp('footstep_carpet', i), 'lowpass', 3000), .2), .13) for i in range(5)]
S['metal'] = [level(mix((trim(imp('footstep_concrete', i), .18), 0, 1), (trim(rate(imp('impactMetal_light', i), .72), .42, .25), .002, .42)), .15) for i in range(5)]
S['mud'] = [level(mix((trim(rate(oga(f'squish-{i + 1}'), .85), .34), .015, 1), (trim(filt(rpg(i), 'lowpass', 900), .2), 0, .8)), .15) for i in range(5)]
S['shallow'] = [level(trim(rate(oga(f'splash-{n}'), r), .5, .2), .14) for n, r in ((1, 1), (2, 1.05), (4, .92), (5, 1), (2, .86))]
S['deep'] = [level(mix((trim(filt(rate(oga(f'splash-{n}'), .7), 'lowpass', 1800), .7, .35), 0, 1), (trim(filt(oga('swim-1'), 'lowpass', 2500)[int(a * SR):], .6, .3), .05, .7)), .15) for n, a in ((5, 0), (1, .25), (2, .4))]
S['plunge'] = [level(trim(oga('splash-3'), 1.7, .9), .2)]
S['wave'] = [level(trim(filt(oga(f'ocean_wave-{i}'), 'lowpass', 5000), 3.2, 1.1, .3), .14) for i in (1, 2, 3, 4)]
S['leaves'] = [level(trim(oga(f'leaves-{i}'), 1.7, .5, .1), .1) for i in (2, 4, 5)]
S['owl'] = [level(trim(kit(f'freesound/owl-{i}'), 3, .4), .13) for i in (1, 2)]
S['bird'] = [level(trim(oga(f'bird-{i}'), 2.6, .4), .1) for i in (3, 4, 5)]
S['gull'] = [level(trim(oga(f'seagull-{i}'), 1.6, .4), .12) for i in (2, 3, 5)]
S['frog'] = [level(trim(oga(f'frog-{i}'), 1, .2), .12) for i in (1, 2)]
S['thunder'] = [level(trim(oga('thunder-1'), 4, 1.5), .2), level(trim(load(f'{WH}/../cinematic-hits/cinematic-thunder-big.flac'), 3.6, 1.5), .2)]

# the dash: 1 a punch of pressurised air, 2 the rush past your ears, 3 a thin tail of wind behind you, 4 a soft clap of air as you stop (played by audio.js at the real end of the dash)
def sweep(f0, f1, d, k): t = np.arange(int(d * SR)) / SR; return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * k)) / SR) * np.exp(-t * 17) * np.minimum(1, t / .002)
def air(d, f0, f1, w):  # wind whose pitch moves: noise through a moving band, summed from short grains
    n = int(d * SR); o = np.zeros(n + 2048); hop = 512
    for i in range(0, n, hop): f = f0 * (f1 / f0) ** (i / n); g = filt(rng.standard_normal(3072), 'bandpass', [f / w, f * w])[1024:]; o[i:i + 2048] += g * np.hanning(2048)
    return o[:n]
W = lambda n: load(f'{WH}/whoosh-{n}.flac')
def dash(i):
    p = 1 + (i - 1.5) * .045; n = lambda x: x / np.abs(x).max(); d = .46; t = np.arange(int(d * SR)) / SR
    burst = n(mix((sweep(230 * p, 58, .2, 34), 0, 1), (n(filt(rng.standard_normal(int(.05 * SR)), 'bandpass', [900, 5200])) * np.exp(-np.arange(int(.05 * SR)) / SR * 90), 0, .75), (n(trim(rate(W('fast-hard'), 1.35 * p), .16, .05)), 0, .8)))
    rush = n(mix((n(trim(rate(W('medium-hard'), 1.55 * p), .36, .1)), 0, 1), (n(trim(rate(W('fast-medium'), .95 * p), .26, .1)), .015, .7), (n(air(.34, 2600 * p, 700, 1.7) * np.sin(np.pi * np.linspace(0, 1, int(.34 * SR)) ** .55)), 0, .6)))
    trail = n(air(d, 5200 * p, 2300, 1.35) * np.exp(-t * 6) * (1 - np.exp(-t * 40)) * (1 + .35 * np.sin(2 * np.pi * (23 + 3 * i) * t)))
    return level(trim(mix((burst, 0, 1), (rush, .012, .85), (trail, .03, .3)), .5, .16), .24)
S['dash'] = [dash(i) for i in range(4)]
S['brake'] = [level(trim(mix((filt(rate(W('fast-soft'), .9 + i * .08), 'highpass', 500), 0, 1), (sweep(150, 62, .1, 40), .03, .05)), .2, .12), .1) for i in range(3)]

pos, out, table = .1, [np.zeros(int(.1 * SR))], {}
for k, L in S.items():
    slot = max(len(x) for x in L) / SR + .08; table[k] = [round(pos, 3), len(L), round(slot, 3)]
    for x in L: out.append(np.pad(x, (0, int(round(slot * SR)) - len(x)))); pos += int(round(slot * SR)) / SR

def loop(x, d, fade=2.0):
    """a seamless loop of d seconds: the material after the end is faded in under the beginning"""
    n, f = int(d * SR), int(fade * SR); assert len(x) >= n + f; o = x[:n].copy(); k = np.sqrt(np.linspace(0, 1, f)); o[:f] = o[:f] * k + x[n:n + f] * k[::-1]; return o
def sea(d=16):
    n = int(d * SR); o = np.zeros(n); bed = filt(np.tile(loop(oga('water_flow-3'), 5, 1.5), 4)[:n], 'lowpass', 700); o += .35 * loop(np.concatenate([bed, bed[:3 * SR]]), d)
    for k in range(11): x = filt(trim(oga(f'ocean_wave-{k % 4 + 1}'), 3.4, 1.2, .3), 'lowpass', 1500 + rng.random() * 1800); x = rate(x, .62 + rng.random() * .3); i = int((k / 11 + rng.random() * .05) * n); np.add.at(o, (np.arange(len(x)) + i) % n, x * (.5 + rng.random() * .5)); 
    return o
trees = filt(filt(oga('wind-4'), 'highpass', 180), 'lowpass', 6500)
L = {'sea': level(sea(), .12), 'wind': level(loop(trees, 12.5), .12), 'crickets': level(loop(filt(oga('crickets-2'), 'highpass', 900), 12.5), .08), 'rain': level(loop(oga('rain-1'), 12.5), .14)}
lp, lout, loops, G = 0, [], {}, int(.15 * SR)
for k, x in L.items(): lout += [x[-G:], x, x[:G]]; loops[k] = [round((lp + G) / SR, 4), round(len(x) / SR, 4)]; lp += len(x) + 2 * G
for name, x, br in (('foley', np.concatenate(out), '72k'), ('ambience', np.concatenate(lout), '56k')):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{ROOT}/assets/{name}.mp3'], input=np.clip(x, -1, 1).astype(np.float32).tobytes(), check=True)
print('FOLEY', json.dumps(table)); print('LOOPS', json.dumps(loops))
