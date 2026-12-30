"""Builds assets/foley.mp3 (one-shots) and assets/ambience.mp3 (loops) from CC0 recordings, and prints the tables for src/audio.js.
usage: python3 -I tools/sounds.py <sounds dir of npm game-sound-effects> <whooshes dir of npm @fastmotion/sfx> <vsco-2-ce folder>   (needs numpy, scipy, ffmpeg)"""
import json, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, resample
SR, SRC, WH, VSCO, ROOT = 44100, sys.argv[1], sys.argv[2], sys.argv[3], __file__.rsplit('/tools/', 1)[0]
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

# ---- fighting, abilities, chests and moments. Each is layered by hand: what starts it, its body, its weight, its tail ----
rng = np.random.default_rng(11)
fm = lambda n: load(f'{WH}/../{n}.flac'); sci = lambda n: kit(f'sci-fi-sounds/{n}'); fs = lambda n: kit(f'freesound/{n}'); vs = lambda n: load(f'{VSCO}/{n}.wav')
unit = lambda x: x / (np.abs(x).max() + 1e-9); lo = lambda x, f: filt(x, 'lowpass', f); hi = lambda x, f: filt(x, 'highpass', f)
def cut(x, a, d, fade=.06): return trim(x[int(a * SR):], d, fade)
def bow(x, up=.35):
    """swells to its loudest at `up` of its length, then dies away"""
    t = np.linspace(0, 1, len(x)); return x * np.where(t < up, (t / up) ** 1.6, ((1 - t) / (1 - up)) ** 1.8)
def lay(d, loud, *parts, fade=.15): return level(trim(mix(*((unit(x), a, g) for x, a, g in parts)), d, fade), loud)
def thump(f0, f1, d=.3, k=22): return sweep(f0, f1, d, k)
fire, sizzle, gale, howl = oga('campfire-1'), fs('frying_sizzle-1'), oga('wind-1'), oga('wind-2')
def roar(d, f0, f1, at=.3): """flames that rush up: moving air, with the crackle of a real fire on top"""; a = rng.random() * 8; return mix((unit(bow(air(d, f0, f1, 1.9), at)), 0, 1), (unit(bow(hi(cut(fire, a, d + .1), 700), at)), 0, .7), (unit(bow(lo(cut(gale, rng.random() * 3, d + .1), 420), at)), 0, .7))
def boom(size, i=0): """a real explosion in four parts: crack, body, weight, rumble"""; return mix((unit(cut(oga(f'gunshot-{i % 4 + 1}'), 0, .3, .2)), 0, .55), (unit(rate(sci(f'explosionCrunch_00{i % 5}'), .8 / size ** .3)), .004, .8), (unit(thump(150 / size ** .4, 30, .55, 13)), .002, 1), (unit(lo(rate(sci(f'lowFrequency_explosion_00{i % 2}'), .95), 900)), .03, .7), (unit(cut(rate(fs(f'firework-{i % 4 + 1}'), .7), 0, 1.6, .9)), .02, .35))
debris = lambda d, i=0: mix(*((unit(trim(rate(imp('impactMining', (i + k) % 5), .8 + rng.random() * .5), .25)), k / 7 * d * (.7 + .5 * rng.random()), .9 - k * .1) for k in range(7)))
# fists: a swing with cloth in it, then meat and bone. The last blow of a combo is deeper and longer
S['swing'] = [lay(.26, .2, (rate(W('fast-medium'), 1.25 + i * .07), 0, 1), (rate(fm('swishes-and-zips/swish-medium'), 1.1 - i * .05), .01, .6), (kit(f'rpg-audio/cloth{i % 4 + 1}'), .02, .22)) for i in range(5)]
S['swingbig'] = [lay(.42, .23, (rate(W('fast-hard'), .85 + i * .06), 0, 1), (rate(W('medium-hard'), 1.15 + i * .08), .01, .7), (kit(f'rpg-audio/cloth{i + 1}'), .03, .25)) for i in range(3)]
S['punch'] = [lay(.3, .27, (rate(imp('impactPunch_heavy', i), 1.05), 0, 1), (thump(165 - i * 8, 52, .16, 30), .002, .8), (trim(rate(oga('slap-1'), .8 + i * .06), .1), 0, .3), (rate(imp('impactSoft_heavy', i), .9), .006, .5)) for i in range(5)]
S['punchbig'] = [lay(.6, .32, (rate(imp('impactPunch_heavy', i), .82), 0, 1), (thump(140, 34, .4, 15), .002, 1), (fm(f"impacts/impact-heavy-{('hard', 'firm', 'hard', 'firm')[i]}"), .002, .8), (rate(oga(f'ground_slam-{i + 1}'), .8), .01, .5), (lo(sci('lowFrequency_explosion_001'), 500), .02, .3)) for i in range(4)]
S['steel'] = [lay(.36, .24, (kit(f'rpg-audio/knifeSlice{i % 2 * 2 or ""}'), 0, 1), (rate(imp('impactMetal_medium', i), 1.25), .004, .4), (rate(imp('impactSoft_medium', i), .95), .006, .7), (thump(150, 60, .12, 34), .004, .5)) for i in range(4)]
S['steelbig'] = [lay(.6, .29, (rate(kit(f'rpg-audio/knifeSlice{i % 2 * 2 or ""}'), .85), 0, 1), (rate(imp('impactMetal_heavy', i), 1.05), .004, .5), (thump(130, 36, .35, 17), .004, 1), (rate(imp('impactPunch_heavy', i), .85), .004, .8)) for i in range(3)]
S['hurt'] = [lay(.34, .27, (rate(imp('impactPunch_medium', i), .85), 0, 1), (thump(120, 44, .22, 22), 0, .9), (lo(rate(imp('impactSoft_heavy', i), .8), 1600), .01, .6)) for i in range(4)]
S['down'] = [lay(.8, .24, (rate(imp('impactSoft_heavy', i), .7), .24, 1), (thump(95, 38, .3, 16), .24, .9), (imp('impactPunch_heavy', i + 1), 0, .8), (kit(f'rpg-audio/cloth{i + 1}'), .2, .3)) for i in range(3)]
# Ember
S['spark'] = [lay(.6, .17, (cut(fs(f'lighter-{i + 3}'), 0, .3), 0, 1), (bow(cut(fs(f'matchstick-{i + 1}'), .02, .55), .2), .04, .9), (roar(.4, 500, 1400), .08, .5)) for i in range(2)]
S['cinder'] = [lay(.42, .22, (roar(.34, 2600 + i * 180, 600, .12), 0, 1), (rate(W('fast-hard'), 1.05 + i * .06), 0, .7), (cut(fs(f'firework-{i % 4 + 1}'), 0, .3), .01, .35), (thump(210 - i * 12, 80, .14, 28), 0, .45)) for i in range(5)]
S['sear'] = [lay(.5, .2, (cut(sizzle, 2 + i * 2.3, .5, .4), 0, .8), (rate(imp('impactSoft_heavy', i), .95), 0, 1), (cut(fire, 3 + i, .45, .3), .02, .6), (thump(170, 60, .16, 26), 0, .5)) for i in range(4)]
S['fizzle'] = [lay(1.0, .1, (bow(hi(cut(sizzle, 6, 1), 1500), .08), 0, 1), (bow(cut(oga('campfire-2'), .3, 1), .1), 0, .8), fade=.6)]
S['ignite'] = [lay(.85, .26, (cut(fs(f'matchstick-{i + 1}'), 0, .3), 0, .5), (roar(.75, 380, 2400, .3), .03, 1), (rate(W('medium-hard'), .9), .03, .7), (thump(180, 42, .35, 16), .05, .9)) for i in range(2)]
S['slamfire'] = [lay(.7, .29, (rate(imp('impactPunch_heavy', i), .8), 0, 1), (thump(160, 38, .35, 16), 0, 1), (roar(.55, 1800, 420, .08), .01, .8), (rate(sci(f'explosionCrunch_00{i}'), 1.1), .005, .5)) for i in range(3)]
S['swelter'] = [lay(.75, .2, (roar(.5, 700, 2400, .3), 0, 1), (cut(sizzle, 5 + i * 1.7, .7, .5), .05, .9), (thump(120, 46, .24, 18), 0, .7)) for i in range(3)] # a wall of heat, no blow in it
S['meteor'] = [lay(.8, .29, (rate(sci(f'explosionCrunch_00{i}'), .8), 0, .9), (rate(imp('impactPunch_heavy', i), .6), 0, 1), (thump(120, 30, .45, 11), 0, 1), (cut(fire, 7 + i, .6, .4), .08, .6)) for i in range(3)]
S['embers'] = [lay(1.4, .11, (bow(cut(oga(f'campfire-{i + 2}'), .1, 1.4), .06), 0, 1), (bow(cut(fire, 9, 1.4), .06), 0, .6), fade=.8) for i in range(2)]
S['crackle'] = [lay(2.0, .11, (bow(cut(fire, 5 + 4 * i, 2), .04), 0, 1), (bow(hi(cut(sizzle, 9, 2), 2200), .04), 0, .3), fade=1.2) for i in range(2)]
S['inhale'] = [lay(.36, .2, (fm('reverse-whooshes/reverse-whoosh-short-strong'), 0, 1), (air(.34, 300, 1900, 1.8) * np.linspace(0, 1, int(.34 * SR)) ** 2, 0, .8), (cut(fire, 1, .36), 0, .5), fade=.02)]
S['firewall'] = [lay(1.7, .31, (roar(1.5, 260, 1300, .16), 0, 1), (roar(1.1, 900, 2600, .1), .04, .55), (boom(1.6, 1), 0, .7), (rate(W('slow-hard'), .8), 0, .7), (bow(cut(fire, 10, 1.6), .15), .1, .7), fade=.8)]
S['kindle'] = [lay(.5, .19, (cut(fs('matchstick-3'), 0, .35), 0, .8), (air(.45, 420, 2200, 1.6) * np.linspace(0, 1, int(.45 * SR)) ** 1.5, 0, 1), (cut(fire, 6, .5), 0, .7), (thump(90, 160, .4, 5), .05, .35), fade=.04)]
S['comet'] = [lay(1.1, .27, (rate(W('slow-hard'), 1.1), 0, 1), (roar(1.0, 1700, 340, .14), 0, 1), (cut(oga('gunshot-3'), 0, .4, .3), 0, .35), (thump(170, 40, .4, 13), 0, .8), fade=.6) for _ in range(2)]
S['cometblast'] = [lay(2.2, .34, (boom(2.2, i * 3), 0, 1), (roar(1.6, 700, 240, .06), .03, .8), (debris(1.1, i), .22, .3), (bow(cut(fire, 4 + 5 * i, 1.9), .1), .25, .4), fade=1.1) for i in range(2)]
# Rocket
S['launch'] = [lay(.95, .29, (cut(fs('lighter-4'), 0, .12), 0, .4), (cut(rate(oga(f'gunshot-{i + 3}'), .8), 0, .5, .4), .03, .6), (cut(sci(f'thrusterFire_00{i}'), .2, .85, .7), .04, 1), (rate(W('medium-hard'), .85), .04, .7), (cut(oga(f'hiss-{i + 1}'), 0, .8, .5), .06, .4), (thump(150, 40, .3, 16), .03, .8), fade=.5) for i in range(2)]
S['warhead'] = [lay(1.7, .33, (boom(1.3, i), 0, 1), (rate(imp('impactPlate_heavy', i), .75), .01, .3), (debris(.8, i), .16, .3), fade=.9) for i in range(3)]
S['flare'] = [lay(1.2, .19, (cut(fs(f'firework-{3}'), 0, 1.2, .7), 0, .7), (cut(oga('hiss-2'), 0, .9, .5), .02, .8), (air(1.0, 700, 3400, 1.25) * np.linspace(1, .1, SR), .02, .6), (thump(190, 70, .2, 22), 0, .6), fade=.7)]
S['whistle'] = [lay(.5, .1, (air(.46, 3300 - i * 260, 1100, 1.09) * np.linspace(.1, 1, int(.46 * SR)), 0, 1), (rate(W('fast-hard'), .8), .18, .7), (air(.46, 1500, 600, 1.4) * np.linspace(.1, 1, int(.46 * SR)), 0, .5), fade=.03) for i in range(3)]
S['bomb'] = [lay(1.4, .3, (boom(1.1, i + 1), 0, 1), (rate(oga(f'ground_slam-{i + 1}'), .7), .01, .8), (debris(.8, i + 1), .1, .5), (rate(kit('rpg-audio/footstep02'), .5), .2, .3), fade=.8) for i in range(3)]
S['liftoff'] = [lay(1.7, .31, (cut(sci('thrusterFire_002'), .1, 1.6, 1.1), .02, 1), (cut(rate(oga('gunshot-1'), .6), 0, .9, .7), 0, .6), (roar(1.4, 1400, 300, .1), .02, .7), (thump(120, 30, .7, 8), 0, 1), (rate(W('slow-hard'), .75), .03, .7), fade=1.0)]
S['crater'] = [lay(2.8, .38, (boom(3.2, 4), 0, 1), (fm('cinematic-hits/cinematic-slam-massive'), 0, .6), (thump(90, 24, .9, 7), .01, 1), (debris(1.6, 2), .2, .4), (lo(oga('thunder-1'), 700)[:int(2.6 * SR)], .1, .4), fade=1.5)]
S['thruster'] = [lay(.9, .27, (cut(sci('thrusterFire_004'), .1, .85, .5), .02, 1), (cut(oga('hiss-3'), 0, .8, .5), 0, .5), (rate(W('medium-hard'), 1.05), 0, .7), (thump(170, 45, .3, 16), 0, .8), fade=.4)]
S['cutout'] = [lay(.6, .13, (cut(oga('hiss-4'), 0, .55, .45), 0, 1), (bow(cut(sci('thrusterFire_001'), 1, .4), .05), 0, .7), (rate(fs('lighter-3'), .6), .3, .15), fade=.4)]
# Spin
S['whirl'] = [lay(.42, .1, (bow(air(.4, 600 + 160 * i, 1500 + 160 * i, 1.35), .5), 0, 1), (bow(cut(gale, 1 + i, .42), .5), 0, .7), fade=.1) for i in range(4)]
S['release'] = [lay(.7, .24, (rate(W('medium-hard'), 1), 0, 1), (air(.5, 2600, 500, 1.6) * np.exp(-np.arange(int(.5 * SR)) / SR * 6), 0, .8), (thump(130, 45, .25, 18), 0, .6), (oga('leaves-2')[:int(.6 * SR)], .05, .2), fade=.4)]
S['razor'] = [lay(.36, .18, (rate(oga(f'whoosh-{(2, 5, 2)[i]}'), .7 + i * .08), 0, .7), (rate(fm(f"swishes-and-zips/{('swish-hard', 'zip-out-hard', 'swish-medium')[i]}"), 1.05 + i * .08), 0, 1), (rate(kit(f'rpg-audio/drawKnife{i + 1}'), 1.4), .01, .25), (hi(air(.32, 6200, 2600, 1.2), 2000) * np.linspace(1, 0, int(.32 * SR)) ** 2, 0, .5)) for i in range(3)]
S['slice'] = [lay(.34, .22, (kit(f'rpg-audio/knifeSlice{i % 2 * 2 or ""}'), 0, .9), (rate(W('fast-hard'), 1.5), 0, .7), (rate(imp('impactSoft_medium', i), 1.05), .004, .8), (thump(190, 70, .1, 38), .002, .5)) for i in range(4)]
S['rip'] = [lay(.4, .23, (air(.3, 4200, 700, 1.8), 0, 1), (rate(kit(f'rpg-audio/knifeSlice{i % 2 * 2 or ""}'), .72), .01, .7), (rate(imp('impactPunch_medium', i), .9), .004, .8), (thump(150, 52, .16, 28), .002, .6)) for i in range(3)]
S['rotor'] = [lay(1.3, .24, (bow(cut(oga('helicopter-1'), 1, 1.3), .5), 0, 1), (rate(oga('wing_flap-1'), 1.5), 0, .5), (rate(W('slow-hard'), 1.1), .1, .8), (thump(100, 44, .4, 12), .1, .5), fade=.5)]
S['winddown'] = [lay(1.0, .13, (cut(rate(oga('helicopter-1'), .75), 2, 1, .9), 0, 1), (rate(W('slow-soft'), .9), 0, .8), fade=.8)]
S['cyclone'] = [lay(1.5, .3, (bow(howl[int(.5 * SR):int(2.0 * SR)], .25), 0, 1), (bow(air(1.3, 260, 900, 1.6), .4), 0, 1), (rate(W('slow-hard'), .8), 0, .8), (bow(lo(cut(gale, 2, 1.4), 260), .3), 0, .8), (oga('leaves-4')[:int(1.3 * SR)], .1, .25), fade=.6)]
S['buffet'] = [lay(.3, .2, (rate(W('fast-hard'), .9 + i * .1), 0, .8), (rate(imp('impactSoft_heavy', i), .85), .004, 1), (rate(oga('wing_flap-2'), .8 + i * .1), 0, .6)) for i in range(4)]
S['burstair'] = [lay(.9, .24, (thump(110, 36, .4, 13), 0, 1), (rate(W('medium-hard'), .75), 0, 1), (air(.7, 1500, 260, 1.8) * np.exp(-np.arange(int(.7 * SR)) / SR * 5), 0, .9), (oga('leaves-5')[:int(.8 * SR)], .05, .3), fade=.6)]
S['draw'] = [lay(.4, .16, (rate(kit('rpg-audio/drawKnife2'), .9), .05, .5), (fm('reverse-whooshes/reverse-whoosh-short-soft'), 0, 1), (bow(air(.35, 900, 2600, 1.4), .7), 0, .7))]
S['slash'] = [lay(.3, .2, (rate(fm('swishes-and-zips/swish-hard'), .85 + i * .09), 0, 1), (rate(W('fast-hard'), 1.2 + i * .08), 0, .8), (rate(kit(f'rpg-audio/knifeSlice{i % 2 * 2 or ""}'), 1.2), .01, .4)) for i in range(4)]
S['guillotine'] = [lay(1.4, .33, (rate(W('slow-hard'), 1.2), 0, .8), (rate(kit('rpg-audio/knifeSlice2'), .65), .03, .6), (thump(140, 30, .7, 9), .05, 1), (fm('impacts/impact-deep-hard'), .05, .8), (air(1.1, 3200, 300, 1.5) * np.exp(-np.arange(int(1.1 * SR)) / SR * 4), .04, 1), (rate(imp('impactMining', 1), .7), .08, .4), fade=.9)]
# the Gorilla King
S['heave'] = [lay(1.05, .27, (rate(oga('roar-2'), .72), 0, 1), (rate(oga('roar-4'), .6), .3, .6), (bow(air(1.0, 200, 700, 1.7), .8), 0, .4), fade=.3)]
S['quake'] = [lay(2.2, .37, (boom(2.6, 2), 0, .8), (rate(oga('ground_slam-1'), .55), 0, 1), (thump(85, 24, .8, 7), 0, 1), (debris(1.4, 3), .1, .6), (fm('cinematic-hits/cinematic-drum-massive'), 0, .5), fade=1.1)]
# chests, after the player's recording: the lid bursts open, then the coins drop one by one, each a little higher
S['chest'] = [lay(2.8, .26, (rate(kit('rpg-audio/doorOpen_1'), 1.3)[:int(.4 * SR)], 0, .5), (rate(imp('impactWood_heavy', 0), .8), .02, .9), (rate(imp('impactPlate_medium', 1), 1.1), .02, .3), (thump(130, 40, .4, 13), .02, 1), (lo(rate(sci('explosionCrunch_002'), .9), 3500), .02, .6), (kit('rpg-audio/handleCoins'), .12, .7), (fm('money/money-coins-pour')[:int(1.3 * SR)], .15, .5), *((trim(rate(fm('money/money-coin-drop'), .9 + k * .06), .16, .1), 1.5 + k * .11, .5) for k in range(7)), (trim(rate(kit('rpg-audio/handleCoins2'), 1.1), .3), 2.36, .55), fade=.3)]
S['poof'] = [lay(.7, .15, (fm('appear-and-vanish/appear-poof'), 0, 1), (rate(fm('appear-and-vanish/appear-poof'), .8), .13, .7), (rate(W('fast-soft'), .8), 0, .6), fade=.3)]
S['coin'] = [lay(.5, .14, (kit(f'rpg-audio/handleCoins{i * 2 or ""}'), 0, 1), (fm('money/money-coin-drop'), .02, .5), fade=.2) for i in range(2)]
# a level up, after the player's recording: two leaps of a fifth and a shower of bells, played on harp, glockenspiel and bell tree
NOTE = {n: 440 * 2 ** ((m - 69) / 12) for n, m in dict(A4=69, C5=72, D4=62, F4=65, G5=79, C6=84, G6=91, E5=76, D5=74, G4=67, D6=86).items()}
def pitch(x, want):  # tunes a plucked note by its real pitch, so a mislabelled recording cannot sound wrong
    s = x[int(.06 * SR):int(.06 * SR) + 16384]; f = np.abs(np.fft.rfft(s * np.hanning(len(s)), 1 << 17)); k = np.arange(1, 5); c = [f[np.round(want * 2 ** (e / 12) * k * (1 << 17) / SR).astype(int)].sum() for e in np.arange(-7, 7.01, .05)]; return rate(x, 2 ** (-np.arange(-7, 7.01, .05)[int(np.argmax(c))] / 12))
harp = lambda src, n, d=1.2: trim(pitch(trim(vs(f'Strings/Harp/KSHarp_{src}'), 2.5, .5), NOTE[n]), d, d * .7)
S['levelup'] = [lay(2.2, .24, (thump(120, 40, .5, 11), 0, .6), (rate(W('medium-medium'), .9), 0, .4), *((harp(s, n), a, g) for s, n, a, g in (('F4_mf', 'G4', .02, 1), ('C5_mf', 'D5', .1, 1), ('C5_mf', 'C5', .21, 1), ('G5_mf', 'G5', .31, 1), ('B5_mf', 'C6', .42, .7), ('D6_mf', 'G6', .5, .5))), (trim(vs('Percussion/BellTree_Stroke1_v1_Sum'), 1.9, 1.2), .3, .55), (fm('shimmers/shimmer-medium-bright'), .3, .22), fade=1.1)]
S['reward'] = [lay(1.2, .17, (harp('C5_mf', 'E5'), 0, 1), (harp('G5_mf', 'G5'), .08, 1), (harp('B5_mf', 'C6'), .16, .9), (kit('rpg-audio/handleSmallLeather'), 0, .4), fade=.7)]
# you fall: one heavy blow, all the air drawn out, then you break up into light
S['fallen'] = [lay(.75, .31, (rate(imp('impactPunch_heavy', 2), .7), 0, 1), (thump(110, 28, .5, 11), 0, 1), (fm('impacts/impact-deep-hard'), 0, .7), (rate(fm('reverse-whooshes/reverse-whoosh-short-strong'), .8), .15, .8), (bow(air(.55, 300, 2400, 1.5), .9), .1, .5), fade=.03)]
S['dissolve'] = [lay(2.6, .28, (rate(sci('lowFrequency_explosion_000'), .8), 0, .8), (thump(130, 30, .8, 8), 0, 1), (rate(imp('impactGlass_heavy', 1), .8), 0, .5), (rate(imp('impactGlass_medium', 3), 1.1), .07, .35), (rate(W('slow-hard'), .8), 0, .6), (bow(hi(air(2.2, 5200, 1500, 1.5), 900), .08), .05, .4), (rate(fm('shimmers/shimmer-long-soft'), .8), .1, .5), (rate(fm('risers-and-fallers/faller-2s-soft'), .9), .1, .5), fade=1.6)]
# the boat: water against the planks, a bow wave thrown aside, the bump of the hull
S['slap'] = [lay(.7, .15, (rate(oga(f'splash-{(1, 2, 4, 5)[i]}'), .72), .01, 1), (lo(rate(imp('impactPlank_medium', i), .6), 700), 0, .7), (cut(oga('water_flow-3'), i, .6, .4), .02, .5), fade=.4) for i in range(4)]
S['spray'] = [lay(1.3, .15, (rate(oga(f'splash-{(3, 2, 5)[i]}'), .85), 0, .8), (bow(hi(cut(oga(f'ocean_wave-{i + 1}'), .4, 1.3), 500), .2), 0, 1), fade=.8) for i in range(3)]
# a fruit: one big bite, three chews further and further back in the mouth, a gulp
S['eat'] = [lay(2.3, .22, (oga('eat-4'), 0, 1), (rate(oga('eat-1'), .95), .62, .7), (lo(oga('eat-5'), 6000), 1.05, .55), (lo(rate(oga('eat-2'), .93), 4500), 1.45, .4), (lo(oga('drink-3'), 3000), 1.85, .6), fade=.2)]

for k in ('punch', 'punchbig', 'hurt', 'down', 'warhead', 'bomb', 'quake', 'crater', 'fallen', 'embers', 'crackle', 'sear', 'slamfire', 'swelter', 'meteor'): S[k] = [level(x + 1.4 * hi(x, 700), .3 if k in ('crackle', 'embers') else np.sqrt(np.sort(x ** 2)[-len(x) // 3:].mean())) * (.45 if k in ('crackle', 'embers') else 1) for x in S[k]] # small headset speakers have no bass, so the bite must carry the blow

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
L = {'sea': level(sea(), .12), 'wind': level(loop(trees, 12.5), .12), 'crickets': level(loop(filt(oga('crickets-2'), 'highpass', 900), 12.5), .08), 'rain': level(loop(oga('rain-1'), 12.5), .14),
     # the boat's motor, the water along its hull, a rocket pack and rotor blades
     'motor': level(loop(mix((unit(lo(rate(fs('generator-2'), .62), 1100)), 0, 1), (unit(lo(np.tile(oga('bubbles-2'), 12)[:20 * SR], 1400)), 0, .25)), 8, 1.5), .13), 'rush': level(loop(mix((unit(oga('water_flow-2')), 0, 1), (unit(filt(gale, 'bandpass', [400, 2500])), 0, .3)), 5.5, .6), .13),
     'jet': level(loop(mix((unit(cut(sci('thrusterFire_003'), .3, 4.4)), 0, 1), (unit(cut(gale, 0, 4.4)), 0, .5)), 3, .8), .17), 'rotors': level(loop(mix((unit(oga('helicopter-1')), 0, 1), (unit(filt(np.tile(howl, 3)[:15 * SR], 'highpass', 300)), 0, .4)), 8, 1.5), .15)}
lp, lout, loops, G = 0, [], {}, int(.15 * SR)
for k, x in L.items(): lout += [x[-G:], x, x[:G]]; loops[k] = [round((lp + G) / SR, 4), round(len(x) / SR, 4)]; lp += len(x) + 2 * G
for name, x, br in (('foley', np.concatenate(out), '72k'), ('ambience', np.concatenate(lout), '56k')):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{ROOT}/assets/{name}.mp3'], input=np.clip(x, -1, 1).astype(np.float32).tobytes(), check=True)
print('FOLEY', json.dumps(table)); print('LOOPS', json.dumps(loops))
