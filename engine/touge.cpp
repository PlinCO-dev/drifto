// The engines of Touge Drift, run by Firing Order (https://github.com/Meenic/firing-order, MIT, see firing-order/LICENSE).
// The game sets revs and gas; the simulation makes the sound. Build with tools/engine.mjs.
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <functional>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>
#define FIRING_ORDER_NO_APP
#define private public // the loudness trim is worked out once, at build time, and set from here
#include "firing-order.cpp"
#undef private

// ---- the cars, in the order of js/data.js ----
using S = EngineSpec;
static void rotary(S& s) { s.kind = Kind::Rotary; for (int r = 0; r < 2; ++r) for (int f = 0; f < 3; ++f) s.cyl.push_back({r * 180.0 + f * 360.0, 0, r ? 0.62 : 0.56, r});
    std::sort(s.cyl.begin(), s.cyl.end(), [](const CylSpec& a, const CylSpec& b) { return a.header < b.header; }); }
static void turbo(S& s, double bar, double spool, Valve v, double whistle = 1.1) { s.blown = Blown::Turbo; s.boostBar = bar; s.spool = spool; s.bov = v; s.whistle = whistle; }
// The valves letting go at a shift are made in js/turbo.js, so they are left out of the simulation (Valve::None below).
static S car(int i) {
    S s; s.mechLevel = 0.16;
    switch (i) {
    case 0: // AE86: 4A-GE, 1.6 twin cam, steel headers and a straight muffler
        s.cyl = layout(even(4), {0}, {0.62, 0.66, 0.64, 0.68}); s.litres = 1.587; s.boreStroke = 1.05; s.compression = 10.3; s.idle = 900; s.redline = 7800; s.inertia = 0.09; s.breath = 1.15;
        s.evo = 122; s.evc = 382; s.ivo = 340; s.ivc = 600; s.burnVar = 0.05; s.headerDia = 0.038;
        s.exhaust = {{1.9, 0.055, 10000, 0.98}, {0.42, 0.125, 5000, 0.95}, {0.30, 0.060, 11000, 0.98}}; s.steep = 1.2; s.crackle = 0.5; s.inLevel = 0.65; s.runnerLen = 0.26; break;
    case 1: case 2: // RPS13 and S15: SR20DET, 2.0 turbo
        s.cyl = layout(even(4), {0}, {0.34, 0.28, 0.30, 0.38}); s.litres = 1.998; s.boreStroke = 1.0; s.compression = 8.5; s.idle = 850; s.redline = i == 1 ? 7300 : 7600; s.inertia = 0.12;
        s.headerDia = 0.042; s.burnVar = 0.045; s.exhaust = {{0.16, 0.052, 4000, 0.86}, {1.9, 0.076, 9000, 0.98}, {0.42, 0.150, 4200, 0.95}, {0.35, i == 1 ? 0.090 : 0.080, 10000, 0.98}};
        s.steep = 1.15; s.crackle = i == 1 ? 0.8 : 0.6; s.exNoise = 1.15; turbo(s, i == 1 ? 0.9 : 1.1, 0.95, i == 1 ? Valve::Flutter : Valve::BlowOff); s.inLevel = 0.42; break;
    case 3: // FD3S: 13B-REW, two rotors, two turbos
        rotary(s); s.litres = 1.308; s.compression = 9.0; s.idle = 1050; s.redline = 8400; s.inertia = 0.085; s.breath = 1.1;
        s.evo = 112; s.evc = 380; s.ivo = 338; s.ivc = 592; s.burnVar = 0.08; s.burnDur = 66; s.headerDia = 0.050;
        s.exhaust = {{0.18, 0.060, 6000, 0.90}, {1.7, 0.080, 11000, 0.98}, {0.35, 0.130, 6000, 0.95}, {0.35, 0.084, 11000, 0.98}};
        s.steep = 1.35; s.crackle = 0.9; s.exNoise = 1.15; turbo(s, 0.9, 0.85, Valve::BlowOff, 1.2); s.inLevel = 0.42; s.mechLevel = 0.08; break;
    case 4: // S2000: F20C, 2.0 naturally aspirated, 9000 rpm
        s.cyl = layout(even(4), {0}, {0.520, 0.540, 0.530, 0.545}); s.litres = 1.997; s.boreStroke = 1.036; s.compression = 11.0; s.idle = 900; s.redline = 9000; s.inertia = 0.085; s.breath = 1.3;
        s.evo = 120; s.evc = 384; s.ivo = 338; s.ivc = 604; s.headerDia = 0.042; s.exhaust = {{1.8, 0.063, 11000, 0.98}, {0.40, 0.130, 5000, 0.95}, {0.35, 0.060, 11000, 0.98}};
        s.steep = 1.25; s.crackle = 0.45; s.inLevel = 0.70; s.runnerLen = 0.22; s.gearWhine = 0.1; s.block = {{1050, 2250, 4100}}; break;
    case 5: // JZA80: 2JZ-GTE, 3.0 straight six, big single turbo
        s.cyl = layout(even(6), {0}, {0.45, 0.42, 0.50, 0.44, 0.52, 0.47}); s.litres = 2.997; s.boreStroke = 1.0; s.compression = 8.5; s.idle = 780; s.redline = 7200; s.inertia = 0.2; s.headerDia = 0.044;
        s.exhaust = {{0.18, 0.055, 3500, 0.82}, {1.8, 0.089, 8000, 0.97}, {0.45, 0.170, 3600, 0.94}, {0.55, 0.095, 9000, 0.97}}; s.crackle = 0.7; s.exNoise = 1.2; turbo(s, 1.4, 1.3, Valve::BlowOff, 1.3); s.inLevel = 0.42; break;
    case 6: case 7: // R32 and R34: RB26DETT, 2.6 straight six, twin turbo
        s.cyl = layout(even(6), {0}, {0.30, 0.36, 0.42, 0.31, 0.37, 0.43}); s.litres = 2.568; s.boreStroke = 1.167; s.compression = 8.5; s.idle = 950; s.redline = 8000; s.inertia = 0.16; s.breath = 1.1; s.headerDia = 0.042;
        s.exhaust = {{0.16, 0.055, 4500, 0.86}, {2.0, i == 6 ? 0.080 : 0.089, 10000, 0.98}, {0.42, 0.150, i == 6 ? 5000.0 : 4200.0, 0.95}, {0.40, 0.090, 10000, 0.98}};
        s.steep = i == 6 ? 1.2 : 1.12; s.crackle = 0.6; s.exNoise = 1.1; turbo(s, i == 6 ? 1.0 : 1.2, 0.85, i == 6 ? Valve::Flutter : Valve::BlowOff, 1.15); s.inLevel = 0.50; s.runnerLen = 0.20; s.gearWhine = i == 6 ? 0.25 : 0.15; break;
    case 8: // Evo VI: 4G63, 2.0 turbo with rally anti-lag
        s.cyl = layout(even(4), {0}, {0.26, 0.32, 0.30, 0.36}); s.litres = 1.997; s.boreStroke = 0.966; s.compression = 8.8; s.idle = 950; s.redline = 7500; s.inertia = 0.115; s.headerDia = 0.042; s.burnVar = 0.06;
        s.evo = 118; s.evc = 384; s.ivo = 336; s.ivc = 598; s.exhaust = {{0.15, 0.054, 4200, 0.86}, {1.8, 0.076, 10000, 0.98}, {0.40, 0.110, 8000, 0.97}, {0.30, 0.080, 11000, 0.98}};
        s.steep = 1.3; s.crackle = 1.0; s.exNoise = 1.25; turbo(s, 1.4, 0.8, Valve::Flutter, 1.2); s.inLevel = 0.42; s.gearWhine = 0.4; break;
    case 9: // 22B: EJ22, boxer four with unequal headers
        s.cyl = layout(even(4), {0}, {0.50, 0.58, 1.35, 1.48}); s.litres = 2.212; s.boreStroke = 1.29; s.compression = 8.0; s.idle = 800; s.redline = 7900; s.inertia = 0.15; s.burnVar = 0.06; s.headerDia = 0.044;
        s.exhaust = {{0.22, 0.055, 3800, 0.88}, {1.9, 0.080, 8000, 0.97}, {0.45, 0.150, 3800, 0.95}, {0.45, 0.090, 9000, 0.97}}; s.crackle = 0.6; turbo(s, 1.1, 0.9, Valve::BlowOff); s.inLevel = 0.32; s.gearWhine = 0.2; break;
    case 10: // tC: 2AZ-FE, 2.4 four with a turbo kit
        s.cyl = layout(even(4), {0}, {0.42, 0.36, 0.38, 0.46}); s.litres = 2.362; s.boreStroke = 0.922; s.compression = 9.0; s.idle = 780; s.redline = 6800; s.inertia = 0.14; s.headerDia = 0.042;
        s.exhaust = {{0.18, 0.054, 3800, 0.86}, {2.1, 0.070, 10000, 0.98}, {0.42, 0.140, 7000, 0.97}, {0.20, 0.100, 12000, 0.98}}; s.steep = 1.2; s.crackle = 0.75; s.exNoise = 1.2; turbo(s, 0.8, 0.8, Valve::BlowOff, 1.3); s.inLevel = 0.40; break;
    case 11: // Genesis Coupe: Lambda, 3.8 V6
        s.cyl = layout(even(6), {0, 1}, {0.50, 0.54, 0.57, 0.51, 0.55, 0.58}); s.litres = 3.778; s.boreStroke = 1.10; s.compression = 10.4; s.idle = 720; s.redline = 7000; s.inertia = 0.18; s.burnVar = 0.045; s.headerDia = 0.044;
        s.exhaust = {{0.95, 0.060, 9000, 0.98}, {1.5, 0.066, 8500, 0.98}, {0.45, 0.140, 3800, 0.95}, {0.40, 0.076, 9000, 0.98}}; s.crossAfter = 0; s.crossMix = 0.7; s.steep = 1.15; s.crackle = 0.45; s.inLevel = 0.45; break;
    case 12: // Fox Mustang: 5.0 HO, 1-5-4-2-6-3-7-8, H-pipe and chambered mufflers
        s.cyl = layout(even(8), {0, 1, 0, 0, 1, 0, 1, 1}, {0.50, 0.66, 0.44, 0.72, 0.58, 0.48, 0.70, 0.54}); s.litres = 4.942; s.boreStroke = 1.333; s.compression = 9.2; s.idle = 720; s.redline = 6000; s.inertia = 0.3; s.breath = 0.95;
        s.evo = 116; s.evc = 386; s.ivo = 336; s.ivc = 600; s.burnVar = 0.06; s.headerDia = 0.042; s.exhaust = {{1.1, 0.060, 9000, 0.98}, {0.9, 0.058, 8000, 0.97}, {0.33, 0.130, 5500, 0.95}, {0.90, 0.058, 9000, 0.98}};
        s.crossAfter = 0; s.crossMix = 0.25; s.steep = 1.05; s.crackle = 0.5; s.inLevel = 0.30; break;
    case 13: // '69 Z/28: 302 with a solid-lifter cam, lumpy, headers
        s.cyl = layout(even(8), {0, 1, 1, 0, 1, 0, 0, 1}, {0.80, 0.88, 0.74, 0.94, 0.84, 0.78, 0.98, 0.82}); s.litres = 4.942; s.boreStroke = 1.333; s.compression = 11.0; s.idle = 900; s.redline = 7200; s.inertia = 0.3; s.breath = 1.15;
        s.evo = 106; s.evc = 396; s.ivo = 324; s.ivc = 610; s.burnVar = 0.09; s.headerDia = 0.045; s.exhaust = {{1.2, 0.064, 11000, 0.98}, {0.55, 0.110, 7000, 0.96}, {0.80, 0.064, 11000, 0.98}};
        s.steep = 1.2; s.crackle = 0.6; s.exNoise = 1.15; s.inLevel = 0.45; s.mechLevel = 0.26; s.runnerLen = 0.24; break;
    case 14: // Corvette Z06: LS7, 7.0, 1-8-7-2-6-5-4-3
        s.cyl = layout(even(8), {0, 1, 0, 1, 1, 0, 1, 0}, {0.60, 0.70, 0.55, 0.76, 0.66, 0.58, 0.80, 0.63}); s.litres = 7.011; s.boreStroke = 1.031; s.compression = 11.0; s.idle = 750; s.redline = 7000; s.inertia = 0.32; s.breath = 1.2;
        s.evo = 112; s.evc = 388; s.ivo = 334; s.ivc = 604; s.burnVar = 0.055; s.headerDia = 0.050; s.exhaust = {{1.2, 0.076, 10000, 0.98}, {1.0, 0.072, 9000, 0.98}, {0.40, 0.150, 4500, 0.95}, {0.35, 0.076, 10000, 0.98}};
        s.crossAfter = 0; s.crossMix = 0.45; s.steep = 1.15; s.crackle = 0.5; s.inLevel = 0.42; break;
    case 15: // Viper: 8.0 V10, uneven 90-54 degree firing, each side breathing on its own
        s.cyl = layout({0, 90, 144, 234, 288, 378, 432, 522, 576, 666}, {0, 1}, {0.52, 0.60, 0.56, 0.66, 0.50, 0.62, 0.58, 0.54, 0.64, 0.57}); s.litres = 7.990; s.boreStroke = 1.031; s.compression = 9.6; s.idle = 700; s.redline = 6000; s.inertia = 0.42;
        s.evo = 116; s.evc = 384; s.ivo = 338; s.ivc = 600; s.burnVar = 0.05; s.headerDia = 0.046; s.exhaust = {{1.6, 0.070, 9000, 0.98}, {0.45, 0.140, 4500, 0.95}, {0.60, 0.070, 10000, 0.98}};
        s.steep = 1.15; s.crackle = 0.45; s.inLevel = 0.35; break;
    case 16: // Mustang GT: Coyote, 5.0, 1-5-4-8-6-3-7-2
        s.cyl = layout(even(8), {0, 1, 0, 1, 1, 0, 1, 0}, {0.55, 0.62, 0.50, 0.70, 0.58, 0.53, 0.72, 0.60}); s.litres = 4.951; s.boreStroke = 0.994; s.compression = 11.0; s.idle = 700; s.redline = 7000; s.inertia = 0.26; s.breath = 1.15;
        s.evo = 120; s.evc = 382; s.ivo = 340; s.ivc = 598; s.burnVar = 0.045; s.headerDia = 0.045; s.exhaust = {{1.2, 0.070, 9500, 0.98}, {1.0, 0.066, 8500, 0.98}, {0.42, 0.150, 3800, 0.95}, {0.45, 0.070, 9000, 0.98}};
        s.crossAfter = 0; s.crossMix = 0.35; s.steep = 1.1; s.crackle = 0.55; s.inLevel = 0.42; break;
    default: // Hellcat: 6.2 Hemi with a screaming supercharger
        s.cyl = layout(even(8), {0, 1, 1, 0, 1, 0, 0, 1}, {0.62, 0.78, 0.55, 0.85, 0.70, 0.60, 0.90, 0.66}); s.litres = 6.166; s.boreStroke = 1.143; s.compression = 9.5; s.idle = 720; s.redline = 6200; s.inertia = 0.36;
        s.evo = 114; s.evc = 386; s.ivo = 336; s.ivc = 602; s.burnVar = 0.055; s.headerDia = 0.048; s.exhaust = {{1.2, 0.076, 9500, 0.98}, {1.0, 0.070, 8500, 0.98}, {0.35, 0.130, 5000, 0.95}, {0.60, 0.076, 9500, 0.98}};
        s.crossAfter = 0; s.crossMix = 0.4; s.steep = 1.1; s.crackle = 0.7; s.blown = Blown::Roots; s.boostBar = 0.8; s.whistle = 1.0; s.inLevel = 0.38;
    }
    // Take the rasp off: blunter pressure waves, less hiss and popping, duller pipes. The naturally harsh ones get more of it.
    static const double harsh[18] = {1, 0, 0.2, 0.3, 1, 0.2, 0.4, 0.3, 0.1, 0.7, 0, 0.1, 0.5, 0.8, 0.8, 0.7, 0.5, 1};
    const double k = harsh[i];
    s.steep *= 0.72 - 0.22 * k; s.exNoise *= 0.5 - 0.15 * k; s.intakeHiss *= 0.5 - 0.15 * k; s.turboHiss *= 0.6; s.crackle *= 0.6; s.airHz = 6500 - 2900 * k; s.inLevel *= 1 - 0.3 * k;
    for (auto& p : s.exhaust) p.lossHz *= 0.85 - 0.25 * k;
    s.bov = Valve::None;
    return s;
}

// ---- one car's sound ----
static std::unique_ptr<Engine> eng; static std::unique_ptr<Studio> studio;
static double revs, gas, wantRevs, wantGas; static bool cut; static float mix[32], out[2048]; static int at = 16; static double frac = 0; static float h[4][2];
static void next(float* o) {
    if (at >= 16) { // sixteen samples at a time: follow the car, and bounce off the rev limiter
        const double dt = 16.0 / RATE, red = eng->spec.redline;
        double to = std::max(eng->spec.idle, wantRevs);
        if (cut ? revs < red * 0.962 : (revs >= red * 0.995 && to >= red)) cut = !cut;
        if (to > red) to = red * 1.01; if (cut) to = red * 0.94;
        revs += clampd((to - revs) * dt * 38, -16000 * dt, 21000 * dt); gas += (wantGas - gas) * std::min(1.0, dt * 45);
        eng->hold(revs, gas, cut); studio->render(*eng, mix, 16); at = 0;
    }
    o[0] = mix[at * 2]; o[1] = mix[at * 2 + 1]; ++at;
}
extern "C" {
#define EXPORT(n) __attribute__((export_name(n)))
EXPORT("load") void load(int i, double ex, double in, double mech) { // gains of 0: work them out (slow)
    eng = std::make_unique<Engine>(car(i), ex == 0); studio = std::make_unique<Studio>(); if (ex) { eng->gEx = ex; eng->gIn = in; eng->gMech = mech; }
    eng->warmStart(); eng->setCold(0); revs = wantRevs = eng->spec.idle; gas = wantGas = 0; cut = false; at = 16; }
EXPORT("gain") double gain(int k) { return k == 0 ? eng->gEx : k == 1 ? eng->gIn : eng->gMech; }
EXPORT("idle") double idle() { return eng->spec.idle; }
EXPORT("redline") double redline() { return eng->spec.redline; }
EXPORT("drive") void drive(double part, double g) { wantRevs = part * eng->spec.redline; wantGas = clampd(g, 0, 1); } // part of the redline, gas 0..1
EXPORT("shift") void shift() { eng->click(9); }
EXPORT("render") float* render(int n, double rate) { // n stereo frames at the page's own sample rate, left then right
    const double step = RATE / rate;
    for (int i = 0; i < n; ++i) {
        const float t = static_cast<float>(frac);
        for (int c = 0; c < 2; ++c) { const float a = h[0][c], b = h[1][c], d = h[2][c], e = h[3][c]; out[i + c * n] = b + 0.5f * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); }
        for (frac += step; frac >= 1; frac -= 1) { std::memmove(h, h + 1, sizeof h - sizeof h[0]); next(h[3]); }
    }
    return out; }
}
