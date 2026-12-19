/* HUDsmith presets
   Twenty-one themes, each a handful of style fragments, crossed with 29 element builders and 3 screens.
   A builder returns a partial node tree; mk() in render.js fills in the rest. */
'use strict';

const lin = (angle, ...c) => ({ type: 'linear', angle, stops: c.map((v, i) => [i / (c.length - 1), v]) });
/* Rainbow sweep for Holo's outlines and knobs. SVG export turns conic gradients into linear ones. */
const HOLO = { type: 'conic', angle: 0, cx: .5, cy: .5, stops: [[0, '#ff7ad9'], [.17, '#ffd27a'], [.33, '#7affc1'], [.5, '#7ad7ff'], [.67, '#a07aff'], [.83, '#ff7ad9'], [1, '#ff7ad9']] };
/* CRT scanlines: thin horizontal stripes. */
const scan = color => ({ type: 'stripes', angle: 90, size: 4, thick: .3, color });

/* Theme fields
   bg            artboard colour the kit is designed against
   font, weight, fs, upper   label typography (fs scales every label size)
   r, corner, corners, pill  base radius and corner treatment
   ink, hudInk, label, label2, accent, alert   text and accent colours
   labelFx, label2Fx, title  extra effects for button labels and the title text
   btn, btn2, panel, inset, bar, bar2, knob    style fragments (fill + effects) */
const THEMES = [
  {
    id: 'gold', name: 'Fantasy gold', bg: '#1d1410', font: 'Cinzel', weight: 700, fs: .92, r: 10,
    ink: '#f3e3bd', hudInk: '#f3e3bd', label: '#fff8dc', label2: '#f6dc9a', accent: '#ffd45a', alert: '#d92b2b',
    labelFx: { shadow: { x: 0, y: 2, blur: 0, color: '#6b3a00' } },
    btn: { fill: lin(90, '#ffe680', '#f5b62e', '#c47a10'), outline: { width: 3, align: 'inside', paint: lin(90, '#fff3b0', '#8a4b08') }, shadow: { x: 0, y: 5, blur: 0, color: '#4a2500' }, bevel: { size: 5, strength: .45 } },
    btn2: { fill: lin(90, '#6b4a2b', '#3a2413'), outline: { width: 2, align: 'inside', paint: lin(90, '#f7d774', '#9a6a1c') }, shadow: { x: 0, y: 4, blur: 0, color: '#1a0f07' }, bevel: { size: 4, strength: .35 } },
    panel: { fill: lin(90, '#4d3524', '#2a1b12'), outline: { width: 4, align: 'inside', paint: lin(90, '#f9dc7c', '#a8741f', '#f0c860') }, shadow: { x: 0, y: 10, blur: 24, color: '#000000b0' }, inShadow: { x: 0, y: 0, blur: 28, color: '#00000099' }, noise: { amount: .14 } },
    inset: { fill: '#1a110a', outline: { width: 2, align: 'inside', paint: '#7d5a2a' }, inShadow: { x: 0, y: 3, blur: 6, color: '#000000d0' } },
    bar: { fill: lin(90, '#ff8d7a', '#d2261c', '#8f0f0b'), bevel: { size: 3, strength: .4 } },
    bar2: { fill: lin(90, '#7cc4ff', '#1f6fd6', '#123f8f'), bevel: { size: 3, strength: .4 } },
    knob: { fill: { type: 'radial', cx: .4, cy: .35, stops: [[0, '#fff7c2'], [.6, '#f0b430'], [1, '#a8650e']] }, outline: { width: 2, align: 'inside', paint: '#5a2c00' }, shadow: { x: 0, y: 2, blur: 4, color: '#000000a0' } },
  },
  {
    id: 'neon', name: 'Sci-fi neon', bg: '#060b14', font: 'Orbitron', weight: 700, fs: .78, upper: true, r: 14, corner: 'chamfer', corners: [1, 0, 1, 0], pill: false,
    ink: '#c9f7ff', hudInk: '#c9f7ff', label: '#d9fbff', label2: '#ffd9f6', accent: '#3de8ff', alert: '#ff3d7f', onAccent: '#04222b',
    labelFx: { glow: { color: '#3de8ffcc', size: 8, strength: 1 } }, label2Fx: { glow: { color: '#ff4fd8cc', size: 8, strength: 1 } },
    title: { fill: lin(90, '#f0ffff', '#3de8ff'), outline: { on: false }, shadow: { on: false }, glow: { color: '#3de8ffaa', size: 18, strength: 1 } },
    btn: { fill: lin(90, '#0f3144', '#07161f'), outline: { width: 2, align: 'inside', paint: '#3de8ff' }, glow: { color: '#3de8ff99', size: 16, strength: 1 }, inGlow: { color: '#3de8ff59', size: 14, strength: 1 }, pattern: { type: 'stripes', angle: 90, size: 4, thick: .5, color: '#3de8ff12' } },
    btn2: { fill: lin(90, '#3a0f38', '#1a0719'), outline: { width: 2, align: 'inside', paint: '#ff4fd8' }, glow: { color: '#ff4fd880', size: 14, strength: 1 }, inGlow: { color: '#ff4fd84d', size: 12, strength: 1 } },
    panel: { fill: lin(90, '#0b2030ee', '#060f18ee'), outline: { width: 2, align: 'inside', paint: lin(90, '#3de8ff', '#1a6c80') }, glow: { color: '#3de8ff55', size: 22, strength: 1 }, pattern: { type: 'grid', size: 24, thick: .3, angle: 0, color: '#3de8ff14' } },
    inset: { fill: '#030a11', outline: { width: 1, align: 'inside', paint: '#1f7f96' }, inShadow: { x: 0, y: 2, blur: 8, color: '#000000cc' } },
    bar: { fill: lin(0, '#12b6ff', '#7dffea'), pattern: { type: 'stripes', angle: 30, size: 10, thick: .5, color: '#ffffff2e' } },
    bar2: { fill: lin(0, '#b44bff', '#ff6fd8') },
    knob: { fill: '#eaffff', glow: { color: '#3de8ff', size: 12, strength: 2 } },
  },
  {
    id: 'pixel', name: 'Pixel retro', bg: '#3b3f6b', font: 'Press Start 2P', weight: 400, fs: .5, upper: true, r: 6, corner: 'chamfer', pill: false,
    ink: '#ffffff', hudInk: '#ffffff', label: '#ffffff', label2: '#ffffff', accent: '#ffd84a', alert: '#ff4d4d',
    labelFx: { shadow: { x: 2, y: 2, blur: 0, color: '#00000099' } }, label2Fx: { shadow: { x: 2, y: 2, blur: 0, color: '#00000099' } },
    title: { fill: lin(90, '#fff6b0', '#ffb01c'), outline: { width: 4, align: 'outside', paint: '#0d0f24' }, shadow: { x: 0, y: 6, blur: 0, color: '#00000080' }, dither: { levels: 3, size: 2, matrix: 2 } },
    btn: { fill: lin(90, '#8cf08c', '#2f9e44'), outline: { width: 4, align: 'outside', paint: '#0f2a16' }, inShadow: { x: 0, y: 4, blur: 0, color: '#ffffff73' }, shadow: { x: 0, y: 8, blur: 0, color: '#00000073' }, dither: { levels: 4, size: 2, matrix: 2 } },
    btn2: { fill: lin(90, '#9aa4ff', '#4b57c9'), outline: { width: 4, align: 'outside', paint: '#141a4a' }, inShadow: { x: 0, y: 4, blur: 0, color: '#ffffff66' }, shadow: { x: 0, y: 8, blur: 0, color: '#00000073' }, dither: { levels: 4, size: 2, matrix: 2 } },
    panel: { fill: lin(90, '#565c9c', '#2c3060'), outline: { width: 4, align: 'outside', paint: '#0d0f24' }, inShadow: { x: 4, y: 4, blur: 0, color: '#ffffff40' }, shadow: { x: 0, y: 8, blur: 0, color: '#00000066' }, dither: { levels: 5, size: 2, matrix: 4 } },
    inset: { fill: '#1a1c3a', outline: { width: 4, align: 'inside', paint: '#0d0f24' } },
    bar: { fill: lin(90, '#ffe98a', '#f08a1c'), dither: { levels: 3, size: 2, matrix: 2 } },
    bar2: { fill: lin(90, '#8ae4ff', '#1c7cf0'), dither: { levels: 3, size: 2, matrix: 2 } },
    knob: { fill: '#ffffff', outline: { width: 4, align: 'outside', paint: '#0d0f24' } },
  },
  {
    id: 'glass', name: 'Glass', bg: '#5648c8', font: 'Barlow Semi Condensed', weight: 600, r: 16,
    ink: '#ffffff', hudInk: '#ffffff', label: '#ffffff', label2: '#ffffff', accent: '#ffffff', alert: '#ff5c8a', onAccent: '#3b2fa0',
    labelFx: { shadow: { x: 0, y: 1, blur: 3, color: '#00000059' } },
    title: { fill: lin(90, '#ffffff', '#ffffffb3'), outline: { on: false }, shadow: { x: 0, y: 6, blur: 16, color: '#1a0f5c80' } },
    btn: { fill: lin(90, '#ffffff73', '#ffffff26'), outline: { width: 1.5, align: 'inside', paint: lin(90, '#ffffffd9', '#ffffff33') }, shadow: { x: 0, y: 8, blur: 18, color: '#1a0f5c80' }, inGlow: { color: '#ffffff4d', size: 10, strength: 1 } },
    btn2: { fill: lin(90, '#ffffff2e', '#ffffff0f'), outline: { width: 1.5, align: 'inside', paint: lin(90, '#ffffff8c', '#ffffff1f') }, shadow: { x: 0, y: 6, blur: 14, color: '#1a0f5c59' } },
    panel: { fill: lin(120, '#ffffff47', '#ffffff14'), outline: { width: 1.5, align: 'inside', paint: lin(120, '#ffffffb3', '#ffffff1f') }, shadow: { x: 0, y: 14, blur: 34, color: '#1a0f5c8c' }, noise: { amount: .07 } },
    inset: { fill: '#1a0f5c40', outline: { width: 1, align: 'inside', paint: '#ffffff33' }, inShadow: { x: 0, y: 2, blur: 6, color: '#1a0f5c80' } },
    bar: { fill: lin(0, '#9be7ff', '#d9b8ff') },
    bar2: { fill: lin(0, '#ffd1a8', '#ff9ecb') },
    knob: { fill: '#ffffff', shadow: { x: 0, y: 2, blur: 6, color: '#1a0f5c80' } },
  },
  {
    id: 'candy', name: 'Candy', bg: '#8be0ff', font: 'Fredoka', weight: 700, r: 22, gloss: true,
    ink: '#8a1f5c', hudInk: '#1f4f80', label: '#ffffff', label2: '#7a4300', accent: '#ff9d0a', alert: '#ff3b5c', onAccent: '#ffffff',
    labelFx: { outline: { width: 3, align: 'outside', paint: '#a3156a' }, shadow: { x: 0, y: 2, blur: 0, color: '#a3156a' } },
    title: { fill: lin(90, '#fff07a', '#ffb01f'), outline: { width: 4, align: 'outside', paint: '#a3156a' }, shadow: { x: 0, y: 5, blur: 0, color: '#a3156a' } },
    btn: { fill: lin(90, '#ff9fda', '#ff4fa8', '#e3257f'), outline: { width: 4, align: 'inside', paint: '#8f0f5a' }, inShadow: { x: 0, y: -6, blur: 0, color: '#b0105f80' }, shadow: { x: 0, y: 6, blur: 0, color: '#0000003d' } },
    btn2: { fill: lin(90, '#fff07a', '#ffc21f', '#f59a00'), outline: { width: 4, align: 'inside', paint: '#8a4b00' }, inShadow: { x: 0, y: -6, blur: 0, color: '#c26a0080' }, shadow: { x: 0, y: 6, blur: 0, color: '#0000003d' } },
    panel: { fill: lin(90, '#fff6fc', '#ffd9ef'), outline: { width: 5, align: 'inside', paint: '#ff6fb5' }, shadow: { x: 0, y: 8, blur: 0, color: '#c2408a' }, pattern: { type: 'dots', size: 18, thick: .3, angle: 45, color: '#ff6fb526' } },
    inset: { fill: '#f9c6e2', outline: { width: 3, align: 'inside', paint: '#e581b8' }, inShadow: { x: 0, y: 3, blur: 0, color: '#d4609f66' } },
    bar: { fill: lin(90, '#a5f7b4', '#2fc65a'), pattern: { type: 'stripes', angle: 45, size: 14, thick: .5, color: '#ffffff40' } },
    bar2: { fill: lin(90, '#a8dcff', '#2f8fe6') },
    knob: { fill: lin(90, '#ffffff', '#ffe3f3'), outline: { width: 3, align: 'inside', paint: '#e0257f' }, shadow: { x: 0, y: 3, blur: 0, color: '#0000003d' } },
  },
  {
    id: 'steel', name: 'Gunmetal', bg: '#191d22', font: 'Rajdhani', weight: 700, upper: true, r: 8, corner: 'chamfer', pill: false,
    ink: '#dfe5ec', hudInk: '#dfe5ec', label: '#f2f5f8', label2: '#1d1407', accent: '#ffb53d', alert: '#e5412d',
    labelFx: { shadow: { x: 0, y: 1, blur: 0, color: '#000000b3' } },
    btn: { fill: lin(90, '#737e8b', '#454e59', '#2d343d'), outline: { width: 2, align: 'inside', paint: lin(90, '#b9c2cc', '#171b20') }, bevel: { size: 3, strength: .4 }, noise: { amount: .16 }, shadow: { x: 0, y: 3, blur: 6, color: '#000000a6' } },
    btn2: { fill: lin(90, '#ffc45c', '#e8891a', '#b85f08'), outline: { width: 2, align: 'inside', paint: lin(90, '#ffe2a8', '#6b3500') }, bevel: { size: 3, strength: .4 }, noise: { amount: .12 }, shadow: { x: 0, y: 3, blur: 6, color: '#000000a6' } },
    panel: { fill: lin(90, '#3b434d', '#22272e'), outline: { width: 3, align: 'inside', paint: lin(90, '#8a95a1', '#12161a') }, noise: { amount: .14 }, shadow: { x: 0, y: 8, blur: 20, color: '#000000b3' }, bevel: { size: 3, strength: .3 } },
    inset: { fill: '#12161a', outline: { width: 2, align: 'inside', paint: '#07090b' }, inShadow: { x: 0, y: 2, blur: 5, color: '#000000cc' } },
    bar: { fill: lin(90, '#ffd27a', '#f08c1a'), pattern: { type: 'stripes', angle: 45, size: 12, thick: .5, color: '#00000033' } },
    bar2: { fill: lin(90, '#9fe07a', '#4a9a1f') },
    knob: { fill: lin(90, '#c9d1da', '#6f7985'), outline: { width: 2, align: 'inside', paint: '#171b20' }, bevel: { size: 2, strength: .5 } },
  },
  {
    id: 'parchment', name: 'Parchment', bg: '#2b2118', font: 'Cinzel', weight: 700, fs: .92, r: 12, corner: 'notch',
    ink: '#4a321c', hudInk: '#f1dfb8', label: '#fbf0d6', label2: '#4a321c', accent: '#b8862e', alert: '#a3271c', onAccent: '#fbf0d6',
    labelFx: { shadow: { x: 0, y: 1, blur: 0, color: '#3a220c' } },
    title: { fill: lin(90, '#f8ebc8', '#d9b877'), outline: { width: 3, align: 'outside', paint: '#3a220c' }, shadow: { x: 0, y: 4, blur: 0, color: '#00000080' } },
    btn: { fill: lin(90, '#b07a42', '#7a4a1f'), outline: { width: 2, align: 'inside', paint: '#4a2c10' }, noise: { amount: .2 }, bevel: { size: 3, strength: .35 }, shadow: { x: 0, y: 3, blur: 0, color: '#1f1408' } },
    btn2: { fill: lin(90, '#f3e2b8', '#dcc48c'), outline: { width: 2, align: 'inside', paint: '#8a6235' }, noise: { amount: .2 }, shadow: { x: 0, y: 3, blur: 0, color: '#1f1408' } },
    panel: { fill: { type: 'radial', stops: [[0, '#f8ebc8'], [1, '#e0c68e']], scale: 1.3 }, outline: { width: 3, align: 'inside', paint: '#8a6235' }, noise: { amount: .22, scale: 2 }, inShadow: { x: 0, y: 0, blur: 36, color: '#7a4a1f8c' }, shadow: { x: 0, y: 8, blur: 18, color: '#000000a6' } },
    inset: { fill: '#d6bb86', outline: { width: 2, align: 'inside', paint: '#8a6235' }, inShadow: { x: 0, y: 2, blur: 5, color: '#5a391873' } },
    bar: { fill: lin(90, '#d9574a', '#8f1f15') },
    bar2: { fill: lin(90, '#6a9bd1', '#2a558f') },
    knob: { fill: lin(90, '#d9a85a', '#8a5a1f'), outline: { width: 2, align: 'inside', paint: '#4a2c10' } },
  },
  {
    id: 'flat', name: 'Flat minimal', bg: '#e6e9f0', font: 'Barlow Semi Condensed', weight: 600, r: 10,
    ink: '#1f2a44', hudInk: '#1f2a44', label: '#ffffff', label2: '#3451d1', accent: '#4c6ef5', alert: '#f03e3e', onAccent: '#ffffff',
    title: { fill: '#1f2a44', outline: { on: false }, shadow: { on: false } },
    btn: { fill: '#4c6ef5', shadow: { x: 0, y: 3, blur: 8, color: '#4c6ef559' } },
    btn2: { fill: '#dfe6ff' },
    panel: { fill: '#ffffff', shadow: { x: 0, y: 10, blur: 28, color: '#1f2a4426' } },
    inset: { fill: '#eef1f6', outline: { width: 1, align: 'inside', paint: '#dde2ec' } },
    bar: { fill: '#4c6ef5' },
    bar2: { fill: '#20c997' },
    knob: { fill: '#ffffff', shadow: { x: 0, y: 2, blur: 6, color: '#1f2a4459' } },
  },
  {
    id: 'cyber', name: 'Cyberpunk', bg: '#08080c', font: 'Rajdhani', weight: 700, upper: true, r: 14, corner: 'chamfer', corners: [0, 0, 1, 0], pill: false,
    ink: '#fcee0a', hudInk: '#fcee0a', label: '#0a0a0a', label2: '#fcee0a', accent: '#00e5ff', alert: '#ff2a6d', onAccent: '#0a0a0a',
    title: { fill: '#fcee0a', outline: { on: false }, shadow: { x: 4, y: 4, blur: 0, color: '#ff2a6d' } },
    btn: { fill: '#fcee0a', shadow: { x: 5, y: 5, blur: 0, color: '#00e5ff' } },
    btn2: { fill: '#0d0d12', outline: { width: 2, align: 'inside', paint: '#fcee0a' }, shadow: { x: 5, y: 5, blur: 0, color: '#ff2a6d' } },
    panel: { corners: [0, 1, 0, 1], fill: '#0f0f16f2', outline: { width: 2, align: 'inside', paint: '#fcee0a' }, pattern: { type: 'stripes', angle: 45, size: 10, thick: .5, color: '#fcee0a0d' }, shadow: { x: 8, y: 8, blur: 0, color: '#ff2a6d' } },
    inset: { fill: '#17171f', outline: { width: 1, align: 'inside', paint: '#3d3d4a' } },
    bar: { fill: '#ff2a6d', pattern: { type: 'stripes', angle: 60, size: 10, thick: .5, color: '#00000040' } },
    bar2: { fill: '#00e5ff' },
    knob: { fill: '#fcee0a', shadow: { x: 2, y: 2, blur: 0, color: '#00e5ff' } },
  },
  {
    id: 'comic', name: 'Comic', bg: '#ffe9a8', font: 'Bangers', weight: 400, fs: 1.15, upper: true, r: 8,
    ink: '#141414', hudInk: '#141414', label: '#141414', label2: '#ffffff', accent: '#ff3b3b', alert: '#ff3b3b', onAccent: '#ffffff',
    label2Fx: { outline: { width: 2, align: 'outside', paint: '#141414' } },
    title: { fill: '#ffd400', outline: { width: 4, align: 'outside', paint: '#141414' }, shadow: { x: 6, y: 6, blur: 0, color: '#141414' } },
    btn: { fill: '#ffd400', outline: { width: 4, align: 'inside', paint: '#141414' }, shadow: { x: 5, y: 5, blur: 0, color: '#141414' }, pattern: { type: 'dots', size: 8, thick: .5, angle: 45, color: '#ff8a0066' } },
    btn2: { fill: '#ff3b3b', outline: { width: 4, align: 'inside', paint: '#141414' }, shadow: { x: 5, y: 5, blur: 0, color: '#141414' }, pattern: { type: 'dots', size: 8, thick: .5, angle: 45, color: '#b3000059' } },
    panel: { fill: '#ffffff', outline: { width: 4, align: 'inside', paint: '#141414' }, shadow: { x: 8, y: 8, blur: 0, color: '#141414' }, pattern: { type: 'dots', size: 10, thick: .4, angle: 45, color: '#00a2ff2e' } },
    inset: { fill: '#e3f4ff', outline: { width: 3, align: 'inside', paint: '#141414' } },
    bar: { fill: '#00c2ff', pattern: { type: 'dots', size: 8, thick: .5, angle: 45, color: '#ffffff66' } },
    bar2: { fill: '#7bd957' },
    knob: { fill: '#ffffff', outline: { width: 3, align: 'inside', paint: '#141414' }, shadow: { x: 2, y: 2, blur: 0, color: '#141414' } },
  },
  {
    id: 'synth', name: 'Synthwave',
    bg: '#1a0b2e', font: 'Orbitron', weight: 900, fs: .76, upper: true, r: 10,
    ink: '#ffe9f7', hudInk: '#ffe9f7', label: '#ffffff', label2: '#c8fbff', accent: '#ffcf3c', alert: '#ff2e63', onAccent: '#2a0b3d',
    labelFx: { shadow: { x: 0, y: 2, blur: 0, color: '#8a1a5a' } }, label2Fx: { glow: { color: '#2de2e6aa', size: 8, strength: 1 } },
    title: { fill: { type: 'linear', angle: 90, stops: [[0, '#e8f7ff'], [.47, '#7fb8ff'], [.5, '#2a1a5e'], [.62, '#ff7ad9'], [1, '#ffe1f5']] }, outline: { width: 2, align: 'outside', paint: '#ffffff' }, shadow: { x: 0, y: 6, blur: 0, color: '#ff2e88' }, glow: { color: '#ff2e8866', size: 20, strength: 1 } },
    btn: { fill: lin(90, '#ffcf3c', '#ff7a3c', '#ff2e88'), outline: { width: 2, align: 'inside', paint: '#ffe9a8' }, glow: { color: '#ff2e8899', size: 18, strength: 1 }, pattern: { type: 'stripes', angle: 90, size: 7, thick: .22, color: '#8a1a5a40' } },
    btn2: { fill: lin(90, '#2a1150', '#170833'), outline: { width: 2, align: 'inside', paint: '#2de2e6' }, glow: { color: '#2de2e680', size: 12, strength: 1 }, inGlow: { color: '#2de2e633', size: 10, strength: 1 } },
    panel: { fill: lin(90, '#2a0f4aee', '#12052aee'), outline: { width: 2, align: 'inside', paint: lin(90, '#ff2e88', '#7b2cbf', '#2de2e6') }, pattern: { type: 'grid', size: 26, thick: .3, angle: 0, color: '#ff2e8826' }, glow: { color: '#ff2e8840', size: 22, strength: 1 }, shadow: { x: 0, y: 10, blur: 24, color: '#00000099' } },
    inset: { fill: '#0d0420', outline: { width: 1, align: 'inside', paint: '#7b2cbf' }, inShadow: { x: 0, y: 2, blur: 8, color: '#000000cc' } },
    bar: { fill: lin(0, '#ff2e88', '#ff9a3c', '#ffcf3c') },
    bar2: { fill: lin(0, '#2de2e6', '#7b9bff') },
    knob: { fill: lin(90, '#ffffff', '#ffd0f0'), glow: { color: '#ff2e88', size: 10, strength: 1.5 } },
  },
  {
    id: 'molten', name: 'Molten',
    bg: '#0c0807', font: 'Rajdhani', weight: 700, upper: true, r: 8, corner: 'chamfer', pill: false,
    ink: '#ffe2c4', hudInk: '#ffe2c4', label: '#2a0a02', label2: '#ffb36b', accent: '#ff8a1e', alert: '#ff3b1e', onAccent: '#1a0a04',
    labelFx: { shadow: { x: 0, y: 1, blur: 0, color: '#ffe08a99' } }, label2Fx: { glow: { color: '#ff6a0099', size: 6, strength: 1 } },
    title: { fill: lin(90, '#fff3c2', '#ffb02e', '#e8400c'), outline: { width: 2, align: 'outside', paint: '#1a0602' }, shadow: { on: false }, glow: { color: '#ff5a00aa', size: 22, strength: 1 } },
    btn: { fill: lin(90, '#ffd36b', '#ff7a1a', '#c22a0a'), outline: { width: 2, align: 'inside', paint: '#3a0e04' }, noise: { amount: .25, mono: false }, glow: { color: '#ff6a00aa', size: 18, strength: 1 }, bevel: { size: 3, strength: .4 } },
    btn2: { fill: lin(90, '#2a221f', '#120d0b'), outline: { width: 2, align: 'inside', paint: lin(90, '#ff8a1e', '#7a1e06') }, inGlow: { color: '#ff5a0066', size: 12, strength: 1 }, noise: { amount: .18, mono: false } },
    panel: { fill: lin(90, '#221a17', '#0f0b0a'), outline: { width: 2, align: 'inside', paint: lin(90, '#ff9a3c', '#5a1606') }, inGlow: { color: '#ff4a0059', size: 26, strength: 1 }, noise: { amount: .22, mono: false, scale: 2 }, glow: { color: '#ff4a0033', size: 20, strength: 1 }, shadow: { x: 0, y: 10, blur: 26, color: '#000000c0' } },
    inset: { fill: '#080505', outline: { width: 1, align: 'inside', paint: '#4a1a0a' }, inShadow: { x: 0, y: 2, blur: 8, color: '#000000e0' } },
    bar: { fill: lin(0, '#c22a0a', '#ff7a1a', '#ffd36b'), noise: { amount: .2, mono: false } },
    bar2: { fill: lin(0, '#3a6bff', '#7fb0ff') },
    knob: { fill: { type: 'radial', cx: .45, cy: .4, stops: [[0, '#fff3c2'], [.5, '#ff8a1e'], [1, '#8a1e06']] }, glow: { color: '#ff6a00', size: 10, strength: 1.4 } },
  },
  {
    id: 'deepsea', name: 'Deep sea',
    bg: '#03233a', font: 'Fredoka', weight: 700, r: 18, gloss: true,
    ink: '#e6fbff', hudInk: '#e6fbff', label: '#ffffff', label2: '#d8f8ff', accent: '#ffd166', alert: '#ff5a6b', onAccent: '#03233a',
    labelFx: { shadow: { x: 0, y: 2, blur: 0, color: '#05506b' } }, label2Fx: { shadow: { x: 0, y: 2, blur: 0, color: '#04304a' } },
    title: { fill: lin(90, '#ffffff', '#9dfff0', '#2fd6c4'), outline: { width: 4, align: 'outside', paint: '#04304a' }, shadow: { x: 0, y: 5, blur: 0, color: '#04304a' } },
    btn: { fill: lin(90, '#5ef2e0', '#17b8c9', '#0b7fa8'), outline: { width: 3, align: 'inside', paint: '#04506e' }, inShadow: { x: 0, y: -5, blur: 0, color: '#04506e55' }, shadow: { x: 0, y: 5, blur: 0, color: '#00000066' } },
    btn2: { fill: lin(90, '#11658a', '#0a4766'), outline: { width: 3, align: 'inside', paint: '#1d9cc0' }, inShadow: { x: 0, y: -5, blur: 0, color: '#04304a66' }, shadow: { x: 0, y: 5, blur: 0, color: '#00000066' } },
    panel: { fill: lin(90, '#0a4f73ee', '#06304cee'), outline: { width: 3, align: 'inside', paint: lin(90, '#5ef2e0', '#1a7fa8') }, pattern: { type: 'waves', size: 34, thick: .1, angle: 0, color: '#5ef2e01f' }, inGlow: { color: '#5ef2e033', size: 20, strength: 1 }, shadow: { x: 0, y: 10, blur: 26, color: '#0000008c' } },
    inset: { fill: '#021a2c', outline: { width: 2, align: 'inside', paint: '#0e6f8f' }, inShadow: { x: 0, y: 3, blur: 6, color: '#000000b3' } },
    bar: { fill: lin(90, '#9dfff0', '#2fd6c4', '#14a39a'), pattern: { type: 'dots', size: 12, thick: .35, angle: 0, color: '#ffffff40' } },
    bar2: { fill: lin(90, '#ffe08a', '#ffb02e') },
    knob: { fill: { type: 'radial', cx: .35, cy: .3, stops: [[0, '#ffffff'], [.45, '#cffaff'], [1, '#5ec8e0']] }, outline: { width: 2, align: 'inside', paint: '#ffffffaa' }, shadow: { x: 0, y: 3, blur: 6, color: '#00000066' } },
  },
  {
    id: 'holo', name: 'Holo',
    bg: '#0a0d14', font: 'Barlow Semi Condensed', weight: 600, upper: true, r: 14,
    ink: '#eef4ff', hudInk: '#eef4ff', label: '#1c1838', label2: '#e6ecff', accent: '#8af5ff', alert: '#ff5c8a', onAccent: '#0a0d14',
    title: { fill: lin(0, '#ff9ee8', '#ffe3a8', '#9effd8', '#9ed8ff', '#c4a8ff'), outline: { on: false }, shadow: { on: false }, glow: { color: '#c4a8ff88', size: 18, strength: 1 } },
    btn: { fill: lin(120, '#ffb3ec', '#ffe6b3', '#b3ffe0', '#b3e0ff', '#d4b3ff'), outline: { width: 1.5, align: 'inside', paint: '#ffffffcc' }, noise: { amount: .12, mono: false, blend: 'soft-light' }, glow: { color: '#c4b3ff66', size: 16, strength: 1 }, pattern: { type: 'stripes', angle: 60, size: 22, thick: .25, color: '#ffffff59', blend: 'overlay' } },
    btn2: { fill: lin(90, '#1b2030', '#10131d'), outline: { width: 2, align: 'inside', paint: HOLO }, inGlow: { color: '#9fb8ff26', size: 10, strength: 1 } },
    panel: { fill: lin(135, '#1c2233f2', '#0f1320f2'), outline: { width: 2, align: 'inside', paint: HOLO }, glow: { color: '#9f8cff33', size: 22, strength: 1 }, pattern: { type: 'diamonds', size: 18, thick: .12, angle: 0, color: '#ffffff0d' }, shadow: { x: 0, y: 12, blur: 30, color: '#000000a0' } },
    inset: { fill: '#080a10', outline: { width: 1, align: 'inside', paint: '#3a4258' }, inShadow: { x: 0, y: 2, blur: 6, color: '#000000cc' } },
    bar: { fill: lin(0, '#ff9ee8', '#ffe3a8', '#9effd8', '#9ed8ff') },
    bar2: { fill: lin(0, '#a07aff', '#7ad7ff') },
    knob: { fill: HOLO, outline: { width: 2, align: 'inside', paint: '#ffffff' }, glow: { color: '#ffffff88', size: 8, strength: 1 } },
  },
  {
    id: 'terminal', name: 'Terminal',
    bg: '#020a05', font: 'VT323', weight: 400, fs: 1.3, upper: true, r: 3, pill: false,
    ink: '#5dff8a', hudInk: '#5dff8a', label: '#021a0a', label2: '#5dff8a', accent: '#5dff8a', alert: '#ffb000', onAccent: '#021a0a',
    label2Fx: { glow: { color: '#5dff8aaa', size: 6, strength: 1 } },
    title: { fill: '#7dffa0', outline: { on: false }, shadow: { on: false }, glow: { color: '#5dff8acc', size: 14, strength: 1 }, pattern: scan('#00000073') },
    btn: { fill: '#5dff8a', glow: { color: '#5dff8a88', size: 14, strength: 1 }, pattern: scan('#00000033') },
    btn2: { fill: '#03140a', outline: { width: 2, align: 'inside', paint: '#5dff8a' }, glow: { color: '#5dff8a55', size: 10, strength: 1 }, pattern: scan('#5dff8a14') },
    panel: { fill: '#04160bf0', outline: { width: 2, align: 'inside', paint: '#5dff8a' }, glow: { color: '#5dff8a40', size: 18, strength: 1 }, inGlow: { color: '#5dff8a26', size: 24, strength: 1 }, pattern: scan('#5dff8a12') },
    inset: { fill: '#010703', outline: { width: 1, align: 'inside', paint: '#2a8f48' } },
    bar: { fill: '#5dff8a', pattern: { type: 'stripes', angle: 0, size: 9, thick: .25, color: '#021a0a' } },
    bar2: { fill: '#2fbf5a', pattern: { type: 'stripes', angle: 0, size: 9, thick: .25, color: '#021a0a' } },
    knob: { fill: '#5dff8a', glow: { color: '#5dff8a', size: 8, strength: 1 } },
  },
  {
    id: 'tactical', name: 'Tactical',
    bg: '#1b1f16', font: 'Black Ops One', weight: 400, fs: .85, upper: true, r: 6, corner: 'chamfer', pill: false,
    ink: '#e4e0cc', hudInk: '#e4e0cc', label: '#1b1f16', label2: '#e4e0cc', accent: '#f2c53d', alert: '#d9452b', onAccent: '#1b1f16',
    label2Fx: { shadow: { x: 0, y: 2, blur: 0, color: '#0b0d08' } },
    title: { fill: '#f2c53d', outline: { width: 3, align: 'outside', paint: '#0b0d08' }, shadow: { x: 0, y: 5, blur: 0, color: '#000000a0' }, noise: { amount: .3 } },
    btn: { fill: lin(90, '#f5d35a', '#d9a92a'), outline: { width: 2, align: 'inside', paint: '#3a3216' }, noise: { amount: .18 }, shadow: { x: 0, y: 3, blur: 0, color: '#0b0d08' } },
    btn2: { fill: lin(90, '#5a6440', '#3c4428'), outline: { width: 2, align: 'inside', paint: '#1e2314' }, noise: { amount: .14 }, bevel: { size: 2, strength: .35, soft: false }, shadow: { x: 0, y: 3, blur: 0, color: '#0b0d08' } },
    panel: { fill: lin(90, '#3d4530', '#2a3020'), outline: { width: 3, align: 'inside', paint: '#7a8458' }, pattern: { type: 'diamonds', size: 14, thick: .32, angle: 45, color: '#ffffff21' }, noise: { amount: .1, scale: 2 }, shadow: { x: 0, y: 8, blur: 18, color: '#000000aa' } },
    inset: { fill: '#14170f', outline: { width: 2, align: 'inside', paint: '#0a0c07' }, inShadow: { x: 0, y: 2, blur: 5, color: '#000000cc' } },
    bar: { fill: '#f2c53d', pattern: { type: 'stripes', angle: 45, size: 16, thick: .5, color: '#1b1f16' } },
    bar2: { fill: lin(90, '#8fd16a', '#4f8f2f') },
    knob: { fill: lin(90, '#c9c4a8', '#7a7660'), outline: { width: 2, align: 'inside', paint: '#1b1f16' }, bevel: { size: 2, strength: .4, soft: false } },
  },
  {
    id: 'notebook', name: 'Notebook',
    bg: '#dcd6c8', font: 'Patrick Hand', weight: 400, fs: 1.15, r: 8,
    ink: '#1f3a8a', hudInk: '#1f3a8a', label: '#1f2a44', label2: '#1f3a8a', accent: '#e8403a', alert: '#e8403a', onAccent: '#ffffff',
    title: { fill: '#1f3a8a', outline: { on: false }, shadow: { x: 3, y: 3, blur: 0, color: '#ffe45c' } },
    btn: { fill: '#ffe45c', outline: { width: 2.5, align: 'inside', paint: '#1f2a44' }, shadow: { x: 3, y: 3, blur: 0, color: '#1f2a4433' } },
    btn2: { fill: '#ffffff', outline: { width: 2.5, align: 'inside', paint: '#1f3a8a' }, shadow: { x: 3, y: 3, blur: 0, color: '#1f2a4433' } },
    panel: { fill: '#fffdf6', outline: { width: 1, align: 'inside', paint: '#c9c2b0' }, pattern: { type: 'dots', angle: 0, size: 16, thick: .14, color: '#1f3a8a40' }, shadow: { x: 0, y: 6, blur: 14, color: '#0000002e' } },
    inset: { fill: '#f6f2e8', outline: { width: 2, align: 'inside', paint: '#1f3a8a' } },
    bar: { fill: '#e8403a', pattern: { type: 'stripes', angle: 45, size: 8, thick: .5, color: '#ffffff40' } },
    bar2: { fill: '#3a7ae8', pattern: { type: 'stripes', angle: 45, size: 8, thick: .5, color: '#ffffff40' } },
    knob: { fill: '#ffffff', outline: { width: 2.5, align: 'inside', paint: '#1f2a44' } },
  },
  {
    id: 'arcane', name: 'Arcane',
    bg: '#150b26', font: 'Cinzel', weight: 700, fs: .92, r: 14, corner: 'notch', pill: false,
    ink: '#f1e6ff', hudInk: '#f1e6ff', label: '#fff4d4', label2: '#f0d79a', accent: '#f3c969', alert: '#ff4f7b', onAccent: '#2a1240',
    labelFx: { shadow: { x: 0, y: 1, blur: 4, color: '#2a0a52' } },
    title: { fill: lin(90, '#fffbe8', '#f3c969', '#b57a24'), outline: { width: 2, align: 'outside', paint: '#2a0f4a' }, shadow: { on: false }, glow: { color: '#c04bffbb', size: 22, strength: 1 } },
    btn: { fill: lin(90, '#9a5cf0', '#6427c4', '#3f1488'), outline: { width: 2, align: 'inside', paint: lin(90, '#ffeeb8', '#b9832f') }, inGlow: { color: '#ff8af59c', size: 14, strength: 1 }, glow: { color: '#a04bff73', size: 16, strength: 1 } },
    btn2: { fill: lin(90, '#33195c', '#1d0c38'), outline: { width: 1.5, align: 'inside', paint: lin(90, '#d9b25f', '#7a5620') }, inGlow: { color: '#a04bff59', size: 12, strength: 1 } },
    panel: { fill: { type: 'radial', cx: .5, cy: .3, scale: 1.4, stops: [[0, '#341a60f5'], [1, '#160a2cf5']] }, outline: { width: 2, align: 'inside', paint: lin(90, '#ffe9a8', '#9a6c26', '#f3c969') }, inGlow: { color: '#d04bff4d', size: 30, strength: 1 }, pattern: { type: 'diamonds', size: 26, thick: .12, angle: 0, color: '#f3c9692e' }, shadow: { x: 0, y: 10, blur: 26, color: '#000000a6' } },
    inset: { fill: '#0e061c', outline: { width: 1, align: 'inside', paint: '#6f4ba8' }, inShadow: { x: 0, y: 2, blur: 8, color: '#000000cc' } },
    bar: { fill: lin(0, '#8a2cff', '#e04bff', '#ffb3f5'), inGlow: { color: '#ffffff4d', size: 5, strength: 1 } },
    bar2: { fill: lin(0, '#2c6bff', '#6fe3ff'), inGlow: { color: '#ffffff4d', size: 5, strength: 1 } },
    knob: { fill: lin(90, '#fff6dc', '#e0aa48'), outline: { width: 1.5, align: 'inside', paint: '#7a5620' }, glow: { color: '#e04bff', size: 10, strength: 1.2 } },
  },
  {
    id: 'farm', name: 'Cozy farm',
    bg: '#a5d67c', font: 'Fredoka', weight: 700, r: 16,
    ink: '#5b3618', hudInk: '#44290f', label: '#ffffff', label2: '#fff3d2', accent: '#f08a24', alert: '#e2503a', onAccent: '#ffffff',
    labelFx: { outline: { width: 2, align: 'outside', paint: '#33681f' } }, label2Fx: { outline: { width: 2, align: 'outside', paint: '#6b3d1a' } },
    title: { fill: lin(90, '#fffbe0', '#ffd65c'), outline: { width: 5, align: 'outside', paint: '#6b3d1a' }, shadow: { x: 0, y: 6, blur: 0, color: '#4a280f' } },
    btn: { fill: lin(90, '#9ede5c', '#62b53a'), outline: { width: 3, align: 'inside', paint: '#33681f' }, inShadow: { x: 0, y: -5, blur: 0, color: '#33681f66' }, shadow: { x: 0, y: 4, blur: 0, color: '#33681f80' } },
    btn2: { fill: lin(90, '#cf9658', '#ad7038'), outline: { width: 3, align: 'inside', paint: '#6b3d1a' }, pattern: { type: 'stripes', angle: 90, size: 13, thick: .12, color: '#6b3d1a59' }, inShadow: { x: 0, y: -4, blur: 0, color: '#6b3d1a59' }, shadow: { x: 0, y: 4, blur: 0, color: '#4a280f80' } },
    panel: { fill: lin(90, '#fff6dc', '#f8e5b9'), outline: { width: 7, align: 'inside', paint: lin(90, '#c98d50', '#935a2b') }, noise: { amount: .1, scale: 2 }, shadow: { x: 0, y: 6, blur: 0, color: '#5f3716' } },
    inset: { fill: '#ecd19a', outline: { width: 2, align: 'inside', paint: '#b98a55' }, inShadow: { x: 0, y: 3, blur: 0, color: '#b98a5566' } },
    bar: { fill: lin(90, '#ff8f6b', '#e2503a'), inShadow: { x: 0, y: -3, blur: 0, color: '#9c2a1a59' } },
    bar2: { fill: lin(90, '#ffd65c', '#f0a424'), inShadow: { x: 0, y: -2, blur: 0, color: '#9c5a0a59' } },
    knob: { fill: lin(90, '#ffffff', '#ffeec6'), outline: { width: 3, align: 'inside', paint: '#935a2b' }, shadow: { x: 0, y: 2, blur: 0, color: '#5f371680' } },
  },
  {
    id: 'blueprint', name: 'Blueprint',
    bg: '#1f55a8', font: 'Rajdhani', weight: 700, upper: true, r: 4, pill: false,
    ink: '#eef5ff', hudInk: '#eef5ff', label: '#174489', label2: '#eef5ff', accent: '#ffd45c', alert: '#ff7a66', onAccent: '#174489',
    title: { fill: '#1f55a8', outline: { width: 2, align: 'outside', paint: '#eef5ff' }, shadow: { on: false } },
    btn: { fill: '#eef5ff' },
    btn2: { fill: '#eef5ff14', outline: { width: 2, align: 'inside', paint: '#eef5ff', dash: true, dashLen: 8, dashGap: 5 } },
    panel: { fill: '#1a4b97', outline: { width: 2, align: 'inside', paint: '#eef5ff', dash: true, dashLen: 12, dashGap: 6 }, pattern: { type: 'grid', size: 16, thick: .25, angle: 0, color: '#eef5ff24' } },
    inset: { fill: '#143d7d', outline: { width: 1, align: 'inside', paint: '#a9c9f7' } },
    bar: { fill: '#eef5ff59', outline: { width: 1, align: 'inside', paint: '#eef5ff' }, pattern: { type: 'stripes', angle: 45, size: 7, thick: .4, color: '#eef5ff' } },
    bar2: { fill: '#ffd45c40', outline: { width: 1, align: 'inside', paint: '#ffd45c' }, pattern: { type: 'stripes', angle: 45, size: 7, thick: .4, color: '#ffd45c' } },
    knob: { fill: '#eef5ff', outline: { width: 2, align: 'inside', paint: '#143d7d' } },
  },
  {
    id: 'bricks', name: 'Toy bricks',
    bg: '#bfe6ff', font: 'Fredoka', weight: 700, r: 7,
    ink: '#ffffff', hudInk: '#173a6b', label: '#ffffff', label2: '#4a3000', accent: '#ffd21f', alert: '#e3261b', onAccent: '#4a3000',
    labelFx: { shadow: { x: 0, y: 2, blur: 0, color: '#7d0f08' } }, label2Fx: { shadow: { x: 0, y: 1, blur: 0, color: '#fff0a0' } },
    title: { fill: lin(90, '#ffe95c', '#ffc21f'), outline: { width: 5, align: 'outside', paint: '#d81f15' }, shadow: { x: 0, y: 6, blur: 0, color: '#7d0f08' } },
    btn: { fill: '#e3261b', pattern: { type: 'dots', size: 18, thick: .62, angle: 0, color: '#ff5a4759' }, bevel: { size: 5, strength: .6, soft: false, angle: 100 }, shadow: { x: 0, y: 4, blur: 0, color: '#7d0f08' } },
    btn2: { fill: '#ffcb14', pattern: { type: 'dots', size: 18, thick: .62, angle: 0, color: '#ffe26673' }, bevel: { size: 5, strength: .5, soft: false, angle: 100 }, shadow: { x: 0, y: 4, blur: 0, color: '#9a6a00' } },
    panel: { fill: '#1769c9', pattern: { type: 'dots', size: 24, thick: .62, angle: 0, color: '#3f8fe859' }, bevel: { size: 6, strength: .5, soft: false, angle: 100 }, shadow: { x: 0, y: 6, blur: 0, color: '#0b3870' } },
    inset: { fill: '#0f4a94', outline: { width: 2, align: 'inside', paint: '#0b3870' }, inShadow: { x: 0, y: 3, blur: 0, color: '#08285266' } },
    bar: { fill: '#35b84b', pattern: { type: 'dots', size: 12, thick: .6, angle: 0, color: '#7fe08c8c' }, bevel: { size: 2, strength: .5, soft: false, angle: 100 } },
    bar2: { fill: '#ff8a1f', pattern: { type: 'dots', size: 12, thick: .6, angle: 0, color: '#ffc07a8c' }, bevel: { size: 2, strength: .5, soft: false, angle: 100 } },
    knob: { fill: '#ffffff', bevel: { size: 3, strength: .4, soft: false, angle: 100 }, outline: { width: 1, align: 'inside', paint: '#b9c4d1' }, shadow: { x: 0, y: 3, blur: 0, color: '#0b387080' } },
  },
];

/* Item rarities keep one colour in every theme, because players read the colour itself. ink goes on top of it. */
const RARITY = {
  common: { name: 'Common', color: '#aab3c2', ink: '#1b2030' }, uncommon: { name: 'Uncommon', color: '#4fc46c', ink: '#0c2a14' },
  rare: { name: 'Rare', color: '#2a6fe0', ink: '#ffffff' }, epic: { name: 'Epic', color: '#8e3fe6', ink: '#ffffff' },
  legendary: { name: 'Legendary', color: '#ffb02e', ink: '#3a2000' },
};
const COIN = { fill: { type: 'radial', cx: .38, cy: .32, scale: 1.5, stops: [[0, '#fff3b0'], [.5, '#ffc933'], [1, '#e0921a']] }, outline: { width: 2, align: 'inside', paint: '#9a5a08' } };
const GEM = { fill: lin(110, '#e0fbff', '#4fd0ff', '#1f7fe0'), outline: { width: 2, align: 'inside', paint: '#0f4a94' } };
/* Item shapes: width and height as a share of a square, and how far they lean. */
const ITEM_BOX = { sword: [.4, 1.12, 40], shield: [.82, .96, 0], potion: [.7, 1, 0], bolt: [.62, 1, 0], heart: [1, .9, 0], gem: [1, .84, 0], cross: [.9, .9, 0] };
/* The part of a left-to-right gradient between a and b (0..1). Any other paint comes back as it is. */
function slice(paint, a, b) {
  if (!paint || paint.type !== 'linear' || paint.angle) return paint;
  const at = p => {
    const i = Math.max(1, paint.stops.findIndex(s => s[0] >= p)), [p0, c0] = paint.stops[i - 1], [p1, c1] = paint.stops[i], k = (p - p0) / (p1 - p0 || 1), A = rgba(c0), B = rgba(c1);
    return withAlpha('#' + [0, 1, 2].map(j => hex2(A[j] + (B[j] - A[j]) * k)).join(''), A[3] + (B[3] - A[3]) * k);
  };
  return lin(0, at(a), at(b));
}

const ELEMENTS = [['button', 'Button'], ['button2', 'Secondary button'], ['iconButton', 'Icon button'], ['closeButton', 'Close button'],
  ['panel', 'Panel'], ['window', 'Window'], ['dialog', 'Dialog'], ['progress', 'Progress bar'], ['hud', 'Player HUD'],
  ['slot', 'Item slot'], ['slotGrid', 'Inventory grid'], ['checkbox', 'Checkbox'], ['toggle', 'Toggle'], ['slider', 'Slider'],
  ['badge', 'Badge'], ['tooltip', 'Tooltip'], ['tabs', 'Tabs'], ['cooldown', 'Cooldown ring'], ['banner', 'Banner'],
  ['title', 'Title text'], ['listRow', 'List row'], ['stars', 'Star rating'], ['toast', 'Toast'], ['keyHint', 'Key hint'], ['minimap', 'Minimap'],
  ['currency', 'Currency counter'], ['itemCard', 'Item card'], ['quest', 'Quest tracker'], ['segments', 'Segmented health']];

const STYLE_SLOTS = [['btn', 'Primary'], ['btn2', 'Alt'], ['panel', 'Panel'], ['inset', 'Inset'], ['bar', 'Accent']];

/* Element builders for one theme. Children carry anchors so the elements survive resizing. */
function kit(t) {
  const fs = t.fs || 1, r = t.r, none = { type: 'none' }, all = [1, 1, 1, 1];
  const shape = (R, corners) => ({ radius: Math.round(R), corner: t.corner || 'round', corners: corners || t.corners || all });
  const text = (s, x, y, w, h, size, color, o) => ({ type: 'text', text: t.upper ? s.toUpperCase() : s, x, y, w, h, size: Math.max(6, Math.round(size * fs)), font: t.font, weight: t.weight, fill: color, ...o });
  const label = (s, w, h, size, alt) => text(s, 0, 0, w, h, size, alt ? t.label2 : t.label, { name: 'Label', ax: 'stretch', ay: 'stretch', ...(alt ? t.label2Fx : t.labelFx) });
  const icon = (kind, x, y, w, h, color, o) => ({ type: 'shape', kind, name: 'Icon', x, y, w, h, fill: color, ax: 'center', ay: 'center', ...o });
  const gloss = (w, h) => t.gloss ? [{ name: 'Gloss', x: 6, y: 5, w: w - 12, h: Math.round(h * .4), radius: h, fill: lin(90, '#ffffff8c', '#ffffff14'), ax: 'stretch' }] : [];
  const button = (s, w, h, alt, o) => ({ name: s + ' button', w, h, ...shape(Math.min(r, h / 2)), ...(alt ? t.btn2 : t.btn), children: [...gloss(w, h), label(s, w, h, h * .4, alt)], ...o });
  const bar = (name, x, y, w, h, pct, style, o) => {
    const R = t.pill === false ? r * .4 : h / 2, g = Math.ceil((t.inset.outline && t.inset.outline.width) || 0) + 1;
    return { name, x, y, w, h, ...shape(R, all), ...t.inset, clip: true, children: [{ name: 'Fill', x: g, y: g, w: Math.round((w - 2 * g) * pct), h: h - 2 * g, ...shape(Math.max(0, R - g), all), ...style, ay: 'stretch', ax: 'scale' }], ...o };
  };
  const slot = (o, kids) => ({ name: 'Slot', w: 72, h: 72, ...shape(r * .7), ...t.inset, children: kids || [], ...o });
  const knob = (x, y, s, o) => ({ type: t.pill === false ? 'rect' : 'ellipse', name: 'Knob', x, y, w: s, h: s, ...shape(r * .35, all), ...t.knob, ...o });
  const top = { corners: [1, 1, 0, 0] };
  /* Corner radius of a small pill h high. Concave corners cannot be fully round, so those themes get k × the base radius. */
  const pillR = (h, k) => t.pill === false || t.corner === 'notch' ? r * k : h / 2;
  /* An item picture, fitted into an s×s square around (cx, cy). */
  const item = (kind, cx, cy, s, o) => {
    const [kw, kh, rot] = ITEM_BOX[kind] || [1, 1, 0], w = Math.round(s * kw), h = Math.round(s * kh);
    return icon(kind, cx - w / 2, cy - h / 2, w, h, t.accent, { name: 'Item', rot, ...(kind === 'star' ? { type: 'star', round: 2 } : {}), ...o });
  };
  const token = (kind, x, y, s, o) => kind === 'gem'
    ? { type: 'shape', kind: 'gem', name: 'Gem', x, y: y + s * .08, w: s, h: s * .84, ...GEM, ...o }
    : { type: 'ellipse', name: 'Coin', x, y, w: s, h: s, ...COIN, ...o, children: [{ type: 'star', name: 'Mark', x: s * .26, y: s * .24, w: s * .48, h: s * .48, round: 1, fill: '#9a5a08', ax: 'scale', ay: 'scale' }] };
  /* The picture frame of an item: the theme's inset, tinted from below with the rarity colour. */
  const art = (kind, rarity, x, y, w, h, s, o) => {
    const c = RARITY[rarity].color, ow = 2;
    return {
      name: 'Picture', x, y, w, h, ...shape(r * .7), ...t.inset, outline: { width: ow, align: 'inside', paint: c }, clip: true, ...o, children: [
        { name: 'Rarity tint', x: ow, y: ow, w: w - 2 * ow, h: h - 2 * ow, fill: lin(90, c + '1a', c + 'b3'), ax: 'stretch', ay: 'stretch' },
        item(kind, w / 2, h / 2 - 4, s, { fill: lin(90, '#ffffff', '#cdd5e4'), outline: { width: 2.5, align: 'outside', paint: '#14161d' } }),
      ]
    };
  };
  const chip = (rarity, x, y, o) => ({
    name: 'Rarity', x, y, w: 92, h: 22, ...shape(pillR(22, .35), all), fill: RARITY[rarity].color, outline: { width: 1.5, align: 'inside', paint: '#00000059' }, ...o,
    children: [text(RARITY[rarity].name, 0, 0, 92, 22, 13, RARITY[rarity].ink, { ax: 'stretch', ay: 'stretch' })]
  });
  const priceButton = (price, x, y, w, h, o) => {
    if (!/^\d/.test(price)) return button(price, w, h, true, { x, y, ...o });
    const tw = Math.round(price.length * h * .32), s = Math.round(h * .56), x0 = Math.round((w - s - 6 - tw) / 2);
    return {
      ...button('Buy', w, h), x, y, ...o, children: [...gloss(w, h), token('coin', x0, (h - s) / 2, s, { ax: 'center', ay: 'center' }),
        text(price, x0 + s + 6, 0, tw, h, h * .48, t.label, { name: 'Price', ax: 'center', ay: 'stretch', ...t.labelFx })]
    };
  };
  /* A bar cut into separate layers, so a game can switch segments on and off. */
  const segments = (name, kind, count, on, style, { sw = 18, sh = 18, box } = {}) => {
    const gap = 3, g = Math.ceil((t.inset.outline && t.inset.outline.width) || 0) + 2, w = 2 * g + count * sw + (count - 1) * gap, h = sh + 2 * g;
    const R = pillR(h, .4), ends = { 0: [1, 0, 0, 1], [count - 1]: [0, 1, 1, 0] }, [iw, ih] = ITEM_BOX[kind] || [1, 1];
    const s = Math.max(h, 24), bw = box || s, kw = Math.round(s * iw * .9), kh = Math.round(s * ih * .9);
    return {
      name, w: bw + 8 + w, h: s, fill: none, layout: { type: 'row', gap: 8, pad: 0, align: 'center', fit: true }, children: [
        { name: 'Icon', w: bw, h: s, fill: none, children: [icon(kind, (bw - kw) / 2, (s - kh) / 2, kw, kh, slice(style.fill, 0, 1), { outline: { width: 2, align: 'outside', paint: '#14161d' } })] },
        {
          name: 'Track', w, h, ...shape(R, all), ...t.inset, layout: { type: 'row', gap, pad: g, align: 'center', fit: true },
          children: Array.from({ length: count }, (_, i) => ({
            name: `Segment ${i + 1}`, w: sw, h: sh, ...shape(ends[i] ? Math.max(0, R - g) : Math.min(2, r * .2), ends[i] || all),
            ...(i < on ? { ...style, fill: slice(style.fill, i / on, (i + 1) / on) } : { fill: t.ink + '1f' })
          }))
        },
      ]
    };
  };

  return {
    parts: { text, icon, button, bar, slot, shape, item, token, art, chip, priceButton, segments },
    button: () => button('Play', 200, 56),
    button2: () => button('Options', 168, 48, true),
    iconButton: () => ({ name: 'Icon button', w: 56, h: 56, ...shape(Math.min(r, 28)), ...t.btn, children: [...gloss(56, 56), icon('play', 20, 17, 19, 22, t.label)] }),
    closeButton: () => ({ type: 'ellipse', name: 'Close button', w: 44, h: 44, ...t.btn2, children: [icon('close', 14, 14, 16, 16, t.label2)] }),
    panel: () => ({ name: 'Panel', w: 280, h: 180, ...shape(r * 1.4), ...t.panel }),
    window: () => ({
      name: 'Window', w: 320, h: 236, ...shape(r * 1.4), ...t.panel, children: [
        text('Inventory', 20, 12, 230, 34, 22, t.ink, { name: 'Title', align: 'left', ax: 'stretch' }),
        { type: 'ellipse', name: 'Close', x: 276, y: 12, w: 30, h: 30, ...t.btn2, shadow: { on: false }, glow: { on: false }, ax: 'end', children: [icon('close', 9, 9, 12, 12, t.label2)] },
        { name: 'Divider', x: 16, y: 52, w: 288, h: 2, fill: t.ink + '40', ax: 'stretch' },
        { name: 'Content', x: 16, y: 64, w: 288, h: 156, ...shape(r * .7), ...t.inset, ax: 'stretch', ay: 'stretch' },
      ]
    }),
    dialog: () => ({
      name: 'Dialog', w: 340, h: 180, ...shape(r * 1.4), ...t.panel, children: [
        text('Leave the dungeon?', 20, 22, 300, 30, 22, t.ink, { name: 'Question', ax: 'stretch' }),
        text('Unsaved progress will be lost.', 20, 58, 300, 24, 15, t.ink, { name: 'Detail', ax: 'stretch', opacity: .8 }),
        { name: 'Buttons', x: 44, y: 112, w: 252, h: 46, fill: none, ax: 'center', ay: 'end', layout: { type: 'row', gap: 12, pad: 0, align: 'center', fit: true }, children: [button('Stay', 120, 46, true), button('Leave', 120, 46)] },
      ]
    }),
    progress: () => bar('Progress bar', 0, 0, 260, 28, .65, t.bar),
    hud: () => ({
      name: 'Player HUD', w: 304, h: 88, fill: none, children: [
        { type: 'ellipse', name: 'Portrait', x: 0, y: 4, w: 80, h: 80, ...t.inset, outline: { width: 3, align: 'inside', paint: t.accent }, children: [icon('shield', 24, 22, 32, 36, t.accent)] },
        text('Aria, level 12', 92, 4, 210, 26, 19, t.hudInk, { name: 'Name', align: 'left' }),
        bar('Health', 92, 34, 212, 24, .72, t.bar),
        bar('Mana', 92, 64, 164, 16, .45, t.bar2),
      ]
    }),
    slot: () => slot({ name: 'Item slot' }, [text('3', 40, 46, 26, 22, 15, t.ink, { name: 'Count', align: 'right', ax: 'end', ay: 'end' })]),
    slotGrid: () => ({
      name: 'Inventory grid', w: 352, h: 192, ...shape(r * 1.4), ...t.panel, layout: { type: 'grid', cols: 4, gap: 8, pad: 16, fit: true }, children: [
        slot({}, [{ type: 'star', name: 'Item', x: 16, y: 16, w: 40, h: 40, round: 3, fill: t.accent, ax: 'center', ay: 'center' }]),
        slot({}, [icon('bolt', 22, 14, 28, 44, t.accent)]), slot({}, [icon('shield', 18, 16, 36, 40, t.alert)]),
        slot(), slot(), slot(), slot(), slot(),
      ]
    }),
    checkbox: () => ({
      name: 'Checkbox', w: 170, h: 30, fill: none, layout: { type: 'row', gap: 10, pad: 0, align: 'center', fit: true }, children: [
        { name: 'Box', w: 30, h: 30, ...shape(Math.min(r, 10) * .6, all), ...t.inset, children: [icon('check', 6, 7, 18, 16, t.accent)] },
        text('Fullscreen', 0, 0, 120, 28, 18, t.hudInk, { align: 'left' }),
      ]
    }),
    toggle: () => ({ name: 'Toggle', w: 68, h: 34, ...shape(t.pill === false ? r * .5 : 17, all), ...t.bar, children: [knob(37, 3, 28, { ax: 'end' })] }),
    slider: () => ({ name: 'Slider', w: 220, h: 28, fill: none, children: [bar('Track', 0, 8, 220, 12, .6, t.bar, { ax: 'stretch' }), knob(120, 2, 24)] }),
    badge: () => ({ type: 'ellipse', name: 'Badge', w: 40, h: 40, fill: t.alert, outline: { width: 3, align: 'inside', paint: '#ffffff' }, shadow: { x: 0, y: 2, blur: 4, color: '#00000066' }, children: [text('3', 0, 0, 40, 40, 20, '#ffffff', { ax: 'stretch', ay: 'stretch' })] }),
    tooltip: () => ({
      type: 'shape', kind: 'bubble', amt: .35, round: Math.min(r, 10), name: 'Tooltip', w: 230, h: 100, ...t.panel, children: [
        text('Iron sword', 16, 10, 198, 26, 19, t.ink, { name: 'Title', align: 'left', ax: 'stretch' }),
        text('+12 attack, +3 speed', 16, 38, 198, 22, 15, t.ink, { name: 'Stats', align: 'left', ax: 'stretch', opacity: .8 }),
      ]
    }),
    tabs: () => ({ name: 'Tabs', w: 312, h: 46, fill: none, layout: { type: 'row', gap: 4, pad: 0, align: 'end', fit: true }, children: [button('Items', 104, 46, false, top), button('Skills', 100, 40, true, top), button('Map', 100, 40, true, top)] }),
    cooldown: () => ({
      type: 'ellipse', name: 'Cooldown', w: 76, h: 76, ...t.inset, children: [
        { type: 'ring', name: 'Ring', x: 6, y: 6, w: 64, h: 64, ringT: .24, ringSweep: 250, ...t.bar, ax: 'stretch', ay: 'stretch' },
        text('12', 0, 0, 76, 76, 24, t.ink, { ax: 'stretch', ay: 'stretch' }),
      ]
    }),
    banner: (s = 'Victory', size = 28) => ({ type: 'shape', kind: 'banner', amt: .4, name: 'Banner', w: 320, h: 60, ...t.btn, children: [label(s, 320, 60, size)] }),
    title: (s = 'Game over', w = 380, align = 'center') => text(s, 0, 0, w, 72, 52, '#ffffff', { name: 'Title text', align, fill: t.btn.fill, outline: { width: 3, align: 'outside', paint: '#1a1208' }, shadow: { x: 0, y: 5, blur: 0, color: '#00000080' }, ...t.title }),
    listRow: () => ({
      name: 'List row', w: 300, h: 56, ...shape(r * .7), ...t.inset, children: [
        { name: 'Icon', x: 8, y: 8, w: 40, h: 40, ...shape(r * .5), ...t.btn2, shadow: { on: false }, glow: { on: false }, children: [icon('bolt', 13, 7, 14, 26, t.label2)] },
        text('Thunder strike', 58, 7, 200, 24, 18, t.ink, { name: 'Name', align: 'left', ax: 'stretch' }),
        text('Deals 40 damage', 58, 30, 200, 18, 13, t.ink, { name: 'Detail', align: 'left', ax: 'stretch', opacity: .7 }),
        icon('chevron', 276, 20, 10, 16, t.ink, { ax: 'end' }),
      ]
    }),
    stars: () => ({
      name: 'Star rating', w: 124, h: 36, fill: none, layout: { type: 'row', gap: 8, pad: 0, align: 'center', fit: true },
      children: [0, 1, 2].map(i => ({ type: 'star', name: 'Star', w: 36, h: 36, round: 2, ...(i < 2 ? { fill: t.accent, outline: { width: 2, align: 'inside', paint: '#00000040' } } : t.inset) }))
    }),
    toast: () => ({
      name: 'Toast', w: 300, h: 64, ...shape(r), ...t.panel, children: [
        { type: 'ellipse', name: 'Icon', x: 14, y: 14, w: 36, h: 36, fill: t.accent, children: [icon('check', 9, 10, 18, 16, t.onAccent || '#1a1208')] },
        text('Achievement unlocked', 62, 10, 226, 24, 17, t.ink, { align: 'left', ax: 'stretch' }),
        text('First blood', 62, 34, 226, 20, 14, t.ink, { align: 'left', ax: 'stretch', opacity: .75 }),
      ]
    }),
    keyHint: (s = 'Interact') => ({
      name: 'Key hint', w: 150, h: 34, fill: none, layout: { type: 'row', gap: 10, pad: 0, align: 'center', fit: true }, children: [
        button('E', 34, 34, true, { name: 'Key', ...shape(Math.min(r, 8) * .7, all) }),
        text(s, 0, 0, 100, 28, 18, t.hudInk, { align: 'left' }),
      ]
    }),
    minimap: () => ({
      type: 'ellipse', name: 'Minimap', w: 132, h: 132, ...t.panel, pattern: { on: false }, clip: true, children: [
        { name: 'Terrain', x: 0, y: 0, w: 132, h: 132, fill: none, pattern: { type: 'grid', size: 22, thick: .25, angle: 0, color: t.accent + '55' }, ax: 'stretch', ay: 'stretch' },
        icon('play', 58, 56, 16, 18, t.accent, { name: 'Player', rot: -90 }),
      ]
    }),
    currency: (kind = 'coin', amount = '2,450') => ({
      name: kind === 'gem' ? 'Gem counter' : 'Coin counter', w: 164, h: 40, ...shape(pillR(40, .5), all), ...t.inset, children: [
        token(kind, 7, 7, 26, { ay: 'center' }),
        text(amount, 38, 0, 84, 40, 19, t.ink, { name: 'Amount', align: 'right', ax: 'stretch', ay: 'stretch' }),
        { name: 'Add', x: 130, y: 7, w: 26, h: 26, ...shape(pillR(26, .35), all), ...t.btn, shadow: { on: false }, glow: { on: false }, ax: 'end', ay: 'center', children: [icon('cross', 7, 7, 12, 12, t.label, { amt: .3 })] },
      ]
    }),
    itemCard: ({ item = 'sword', name = 'Storm blade', stat = '+24 attack', rarity = 'epic', price } = {}) => ({
      name: name + ' card', w: 176, h: price ? 240 : 192, ...shape(r * 1.2), ...t.panel, children: [
        art(item, rarity, 14, 14, 148, 100, 70, { ax: 'stretch', ay: 'stretch' }),
        chip(rarity, 42, 103, { ax: 'center', ay: 'end' }),
        text(name, 10, 130, 156, 26, 19, t.ink, { name: 'Name', ax: 'stretch', ay: 'end' }),
        text(stat, 10, 155, 156, 20, 14, t.ink, { name: 'Stat', ax: 'stretch', ay: 'end', opacity: .8 }),
        ...(price ? [priceButton(price, 14, 186, 148, 38, { ax: 'stretch', ay: 'end' })] : []),
      ]
    }),
    quest: () => {
      const W = 236, step = (s, done, count) => ({
        name: 'Objective', w: W, h: 22, fill: none, opacity: done ? .65 : 1, children: [
          { name: 'Box', x: 0, y: 2, w: 18, h: 18, ...shape(Math.min(r, 8) * .5, all), ...t.inset, children: done ? [icon('check', 4, 4, 10, 10, t.accent)] : [] },
          text(s, 26, 0, count ? 166 : 210, 22, 15, t.ink, { align: 'left', ax: 'stretch' }),
          ...(count ? [text(count, 192, 0, 44, 22, 15, t.ink, { name: 'Count', align: 'right', ax: 'end' })] : []),
        ]
      });
      return {
        name: 'Quest tracker', w: W + 36, h: 176, ...shape(r * 1.2), ...t.panel, layout: { type: 'column', gap: 8, pad: 18, align: 'start', fit: true }, children: [
          { name: 'Header', w: W, h: 24, fill: none, children: [icon('diamond', 1, 4, 16, 16, t.accent, { ax: 'start' }), text('The lost relic', 26, 0, 210, 24, 19, t.ink, { name: 'Quest', align: 'left', ax: 'stretch' })] },
          { name: 'Divider', w: W, h: 2, fill: t.ink + '40' },
          step('Find the old mill', true), step('Defeat wolves', false, '3/5'),
          bar('Progress', 0, 0, W, 14, .6, t.bar),
          step('Return to Mira'),
        ]
      };
    },
    segments: () => segments('Segmented health bar', 'heart', 10, 7, t.bar),
  };
}

/* The scene a new visitor starts with: a small in-game HUD built from the first theme. */
function starterDoc() {
  const t = THEMES[0], K = kit(t), at = (n, x, y) => ({ ...n, x, y });
  return {
    w: 960, h: 540, bg: t.bg, nodes: [
      at(K.hud(), 24, 20), at(K.minimap(), 804, 22), at(K.banner(), 320, 34), at(K.dialog(), 310, 150),
      at(K.slotGrid(), 24, 332), at(K.tooltip(), 60, 224),
      at(K.keyHint(), 454, 440), at(K.progress(), 399, 488),
      at(K.cooldown(), 690, 440), at(K.cooldown(), 776, 440), at(K.cooldown(), 862, 440), at(K.button(), 738, 360),
    ].map(mk)
  };
}

/* ---------- screens ---------- */

/* Whole-screen layouts on a 1280×720 artboard, in any theme. Top-level nodes carry anchors, so a screen
   follows a resized artboard. */
const SCREENS = [['shop', 'Shop'], ['rpg', 'RPG HUD'], ['shooter', 'Shooter HUD']];
function screenDoc(id, t) {
  const K = kit(t), { text, icon, button, bar, slot, shape, item, token, art, chip, priceButton, segments } = K.parts;
  const none = { type: 'none' }, [R, G, B] = rgba(t.hudInk), rim = { width: 2, align: 'outside', paint: R * .3 + G * .59 + B * .11 > 127 ? '#14161d' : '#ffffff' };
  const at = (n, x, y, ax = 'start', ay = 'start') => ({ ...n, x, y, ax, ay });
  const hud = (s, x, y, w, h, size, o) => text(s, x, y, w, h, size, t.hudInk, o);

  const build = {
    shop() {
      const goods = [['sword', 'Storm blade', '+24 attack', 'epic', '1,200'], ['shield', 'Oak shield', '+9 defense', 'common', '150'],
        ['potion', 'Healing potion', 'Restores 50', 'uncommon', '80'], ['bolt', 'Spark charm', '+15% speed', 'rare', '640'],
        ['heart', 'Heart vessel', '+20 max health', 'legendary', '2,400'], ['gem', 'Frost shard', '+12 ice damage', 'rare', 'Owned'],
        ['star', 'Lucky star', '+5% drops', 'uncommon', '320'], ['cross', 'Field kit', 'Heals over time', 'common', '95']];
      const tab = (s, on) => button(s, on ? 128 : 120, on ? 46 : 40, !on, { corners: [1, 1, 0, 0] });
      return [
        at(K.title('Shop', 250, 'left'), 40, 22),
        at(K.currency('gem', '86'), 828, 38, 'end'), at(K.currency('coin', '12,800'), 1004, 38, 'end'), at(K.closeButton(), 1196, 36, 'end'),
        at({ name: 'Shop tabs', w: 500, h: 46, fill: none, layout: { type: 'row', gap: 4, pad: 0, align: 'end', fit: true }, children: [tab('Featured', true), tab('Weapons'), tab('Armor'), tab('Potions')] }, 472, 108, 'center', 'center'),
        at({
          name: 'Featured offer', w: 368, h: 536, ...shape(t.r * 1.4), ...t.panel, children: [
            art('shield', 'legendary', 22, 58, 324, 220, 150, { ax: 'stretch', ay: 'stretch' }),
            chip('legendary', 138, 267, { ax: 'center', ay: 'end' }),
            text('Dragon ward', 22, 300, 324, 40, 30, t.ink, { name: 'Name', ax: 'stretch', ay: 'end' }),
            text('+60 defense\n+15% fire resistance', 22, 342, 324, 50, 17, t.ink, { name: 'Stats', ax: 'stretch', ay: 'end', opacity: .8 }),
            text('Ends in 04:12:33', 22, 404, 324, 24, 16, t.ink, { name: 'Timer', ax: 'stretch', ay: 'end' }),
            priceButton('3,600', 54, 442, 260, 60, { name: 'Buy featured', ax: 'stretch', ay: 'end' }),
            { ...K.banner('Deal of the day', 20), name: 'Ribbon', x: 24, y: -18, ax: 'center' },
          ]
        }, 40, 150, 'center', 'center'),
        at({ name: 'Goods', w: 792, h: 536, ...shape(t.r * 1.4), ...t.panel, layout: { type: 'grid', cols: 4, gap: 16, pad: 20, fit: true }, children: goods.map(([kind, name, stat, rarity, price]) => K.itemCard({ item: kind, name, stat, rarity, price })) }, 448, 150, 'center', 'center'),
      ];
    },

    rpg() {
      const key = (n, i) => ({ ...n, name: `Slot ${i + 1}`, w: 60, h: 60, children: [...n.children, text(String(i + 1), 9, 5, 14, 16, 13, t.ink, { name: 'Key', align: 'left', opacity: .8 })] });
      const skill = kind => slot({}, kind ? [item(kind, 32, 34, 32)] : []), potion = slot({}, [item('potion', 30, 34, 32, { fill: t.alert }), text('5', 28, 38, 26, 20, 14, t.ink, { name: 'Count', align: 'right' })]);
      const active = { ...skill('sword'), outline: { width: 3, align: 'inside', paint: t.accent } };
      return [
        at(K.hud(), 24, 22), at(K.minimap(), 1124, 22, 'end'), at(K.quest(), 984, 176, 'end'),
        at({
          name: 'Boss', w: 460, h: 58, fill: none, children: [
            hud('Warden of the hollow', 0, 0, 460, 28, 21, { name: 'Boss name', ax: 'stretch' }), bar('Boss health', 0, 32, 460, 22, .58, t.bar, { ax: 'stretch' }),
          ]
        }, 410, 24, 'center'),
        at(K.keyHint('Open'), 565, 540, 'center', 'end'),
        at(bar('Experience', 0, 0, 560, 14, .38, t.bar2), 360, 596, 'center', 'end'),
        at({ name: 'Hotbar', w: 560, h: 84, ...shape(t.r), ...t.panel, layout: { type: 'row', gap: 8, pad: 12, align: 'center', fit: true }, children: [active, skill('bolt'), skill('shield'), skill('star'), potion, skill('gem'), skill(), skill()].map(key) }, 360, 616, 'center', 'end'),
        at(K.currency('coin', '2,450'), 1092, 656, 'end', 'end'),
      ];
    },

    shooter() {
      const tick = (name, x, y, w, h) => ({ name, x, y, w, h, fill: t.hudInk, outline: rim });
      const score = (name, s, style, color, fx) => ({ name, w: 64, h: 44, ...shape(Math.min(t.r, 10)), ...style, children: [text(s, 0, 0, 64, 44, 22, color, { name: 'Score', ax: 'stretch', ay: 'stretch', ...fx })] });
      const kill = (a, b) => ({ name: 'Kill', w: 236, h: 32, ...shape(Math.min(t.r, 8) * .8, [1, 1, 1, 1]), ...t.inset, children: [text(a, 12, 0, 86, 32, 15, t.ink, { name: 'Killer', align: 'left', ay: 'center' }), icon('bolt', 111, 7, 13, 18, t.accent), text(b, 138, 0, 86, 32, 15, t.ink, { name: 'Victim', align: 'right', ax: 'end', ay: 'center' })] });
      const ability = (kind, k, left) => ({
        name: 'Ability', w: 64, h: 92, fill: none, children: [
          {
            type: 'ellipse', name: 'Dial', w: 64, h: 64, ...t.inset, children: [
              item(kind, 32, 32, 28, left ? { opacity: .35 } : {}),
              ...(left ? [{ type: 'ring', name: 'Cooldown', x: 4, y: 4, w: 56, h: 56, ringT: .18, ringSweep: 360 * left, ...t.bar }] : []),
            ]
          },
          hud(k, 0, 68, 64, 22, 16, { name: 'Key' }),
        ]
      });
      return [
        at(K.minimap(), 24, 22),
        at({ name: 'Match score', w: 280, h: 48, fill: none, layout: { type: 'row', gap: 8, pad: 0, align: 'center', fit: true }, children: [score('Team A', '42', t.btn, t.label, t.labelFx), { name: 'Clock', w: 136, h: 48, ...shape(Math.min(t.r, 10)), ...t.panel, children: [text('04:32', 0, 0, 136, 48, 24, t.ink, { name: 'Time', ax: 'stretch', ay: 'stretch' })] }, score('Team B', '37', t.btn2, t.label2, t.label2Fx)] }, 500, 22, 'center'),
        at({ name: 'Kill feed', w: 236, h: 108, fill: none, layout: { type: 'column', gap: 6, pad: 0, align: 'end', fit: true }, children: [kill('Raven', 'Kite'), kill('Nova', 'Dusk'), kill('Aria', 'Flint')] }, 1020, 22, 'end'),
        at({ name: 'Crosshair', w: 48, h: 48, fill: none, children: [tick('Top', 23, 0, 2, 14), tick('Bottom', 23, 34, 2, 14), tick('Left', 0, 23, 14, 2), tick('Right', 34, 23, 14, 2), { type: 'ellipse', ...tick('Dot', 22, 22, 4, 4) }] }, 616, 336, 'center', 'center'),
        at(segments('Armor', 'shield', 5, 3, t.bar2, { sw: 47, sh: 10, box: 36 }), 24, 624, 'start', 'end'),
        at(segments('Health', 'heart', 10, 7, t.bar, { sw: 22, sh: 24, box: 36 }), 24, 658, 'start', 'end'),
        at({ name: 'Abilities', w: 224, h: 92, fill: none, layout: { type: 'row', gap: 16, pad: 0, align: 'center', fit: true }, children: [ability('bolt', 'Q'), ability('shield', 'E', .7), ability('star', 'R', .25)] }, 528, 608, 'center', 'end'),
        at({
          name: 'Ammo', w: 268, h: 92, ...shape(t.r * 1.2), ...t.panel, children: [
            text('Vector rifle', 18, 12, 232, 24, 16, t.ink, { name: 'Weapon', align: 'right', ax: 'stretch', opacity: .8 }),
            { name: 'Grenades', x: 18, y: 46, w: 58, h: 26, fill: none, layout: { type: 'row', gap: 6, pad: 0, align: 'center', fit: true }, children: [0, 1].map(() => ({ type: 'ellipse', name: 'Grenade', w: 22, h: 22, ...t.bar2 })) },
            text('24', 96, 34, 96, 46, 40, t.ink, { name: 'Magazine', align: 'right', ax: 'end' }),
            text('/ 96', 198, 42, 52, 34, 21, t.ink, { name: 'Reserve', align: 'right', ax: 'end', opacity: .7 }),
          ]
        }, 988, 604, 'end', 'end'),
      ];
    },
  };
  return { w: 1280, h: 720, bg: t.bg, nodes: build[id]() };
}
