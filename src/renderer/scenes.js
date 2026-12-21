// Scenes built into WiZ bulbs. The ids are fixed by the firmware.
// "needs" is the least a bulb must support to show the scene.
const scene = (id, name, group, needs, ...colors) => ({ id, name, group, needs, colors });

export const SCENES = [
  scene(6, 'Cozy', 'Static', 'temp', '#ffb45c', '#5a2c12'),
  scene(11, 'Warm white', 'Static', 'temp', '#ffd09a', '#5b3d22'),
  scene(12, 'Daylight', 'Static', 'temp', '#eaf2ff', '#3f5878'),
  scene(13, 'Cool white', 'Static', 'temp', '#d3e4ff', '#34507c'),
  scene(14, 'Night light', 'Static', 'dimming', '#ff9340', '#2b140a'),
  scene(15, 'Focus', 'Static', 'temp', '#dcebff', '#21508c'),
  scene(16, 'Relax', 'Static', 'temp', '#ffc27a', '#54301c'),
  scene(17, 'True colors', 'Static', 'color', '#fff1dc', '#6a4a62'),
  scene(18, 'TV time', 'Static', 'temp', '#8f8cff', '#201c52'),
  scene(19, 'Plant growth', 'Static', 'color', '#e06bff', '#3a1652'),
  scene(1, 'Ocean', 'Dynamic', 'color', '#3fa9ff', '#06305e'),
  scene(2, 'Romance', 'Dynamic', 'color', '#ff5f8f', '#4d1033'),
  scene(3, 'Sunset', 'Dynamic', 'color', '#ff8a4a', '#5b1f4c'),
  scene(4, 'Party', 'Dynamic', 'color', '#c65bff', '#2a1166'),
  scene(5, 'Fireplace', 'Dynamic', 'color', '#ff7a2a', '#4a1206'),
  scene(7, 'Forest', 'Dynamic', 'color', '#6fd66b', '#0f3d24'),
  scene(8, 'Pastel colors', 'Dynamic', 'color', '#f6b7e4', '#4c5a94'),
  scene(20, 'Spring', 'Dynamic', 'color', '#b7ec7a', '#4a4f7a'),
  scene(21, 'Summer', 'Dynamic', 'color', '#ffd84a', '#0f5a72'),
  scene(22, 'Fall', 'Dynamic', 'color', '#ff9d3c', '#5a2410'),
  scene(23, 'Deep dive', 'Dynamic', 'color', '#2a7bff', '#041a4a'),
  scene(24, 'Jungle', 'Dynamic', 'color', '#3fcf7a', '#0a3a2c'),
  scene(25, 'Mojito', 'Dynamic', 'color', '#a4f07a', '#0f4a3a'),
  scene(26, 'Club', 'Dynamic', 'color', '#ff4ad0', '#1a1060'),
  scene(27, 'Christmas', 'Dynamic', 'color', '#ff5a4a', '#0f4a26'),
  scene(28, 'Halloween', 'Dynamic', 'color', '#ff8a1f', '#34104e'),
  scene(29, 'Candlelight', 'Dynamic', 'dimming', '#ffae52', '#43200c'),
  scene(30, 'Golden white', 'Dynamic', 'temp', '#ffd27a', '#5c4016'),
  scene(31, 'Pulse', 'Dynamic', 'dimming', '#ffc9a0', '#4c2a3a'),
  scene(32, 'Steampunk', 'Dynamic', 'dimming', '#e8a05a', '#3c2416'),
];

export const FAVORITES = [6, 15, 18, 3];

export const scenesFor = (features) => SCENES.filter(({ needs }) => features[needs]);
