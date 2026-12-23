(function (global) {
  "use strict";

  const RS = (global.RainShepherd = global.RainShepherd || {});

  RS.WORLD_W = 1000;
  RS.GROUND_Y = 470;
  RS.REF_H = 650;

  RS.SEASONS = [
    {
      id: "spring",
      name: "Spring",
      icon: "🌸",
      duration: 62,
      dialColor: "#42a870",
      skyTop: [120, 194, 232],
      skyMid: [189, 226, 240],
      skyBot: [252, 238, 214],
      sunColor: [255, 244, 198],
      sunAlpha: 0.9,
      hillFar: [144, 196, 178],
      hillMid: [118, 176, 134],
      hillNear: [106, 166, 98],
      treeLeaf: [98, 176, 98],
      treeLeafAlt: [242, 182, 196],
      waterTop: [82, 186, 208],
      waterDeep: [40, 128, 164],
      ambientTint: [255, 248, 230, 0.04],
      evapRate: 2.35,
      growthMult: 1.05,
      windMax: 24,
      gustChance: 0.055,
      lightningInterval: [17, 25],
      autoFillRate: 0,
      ambientRainRate: 0,
      pondLevel: 1.0,
      petalType: "blossom",
      petalColor: "#f7b7ca",
      windowGlow: 0.15,
    },
    {
      id: "summer",
      name: "Summer",
      icon: "☀️",
      duration: 65,
      dialColor: "#e59632",
      skyTop: [74, 172, 232],
      skyMid: [152, 216, 244],
      skyBot: [254, 235, 176],
      sunColor: [255, 234, 146],
      sunAlpha: 1.0,
      hillFar: [132, 188, 152],
      hillMid: [116, 174, 102],
      hillNear: [122, 168, 78],
      treeLeaf: [88, 162, 68],
      treeLeafAlt: [136, 192, 82],
      waterTop: [72, 192, 214],
      waterDeep: [34, 126, 166],
      ambientTint: [255, 224, 142, 0.08],
      evapRate: 3.55,
      growthMult: 1.15,
      windMax: 32,
      gustChance: 0.08,
      lightningInterval: [10, 16],
      autoFillRate: 0,
      ambientRainRate: 0,
      pondLevel: 0.72,
      petalType: "pollen",
      petalColor: "#fff1a8",
      windowGlow: 0.08,
    },
    {
      id: "monsoon",
      name: "Monsoon",
      icon: "🌧️",
      duration: 68,
      dialColor: "#4689b8",
      skyTop: [54, 88, 114],
      skyMid: [86, 122, 146],
      skyBot: [148, 178, 188],
      sunColor: [212, 228, 232],
      sunAlpha: 0.25,
      hillFar: [72, 112, 116],
      hillMid: [58, 106, 94],
      hillNear: [52, 108, 76],
      treeLeaf: [46, 126, 78],
      treeLeafAlt: [68, 150, 96],
      waterTop: [62, 144, 168],
      waterDeep: [26, 86, 114],
      ambientTint: [46, 86, 116, 0.14],
      evapRate: 1.15,
      growthMult: 1.2,
      windMax: 52,
      gustChance: 0.14,
      lightningInterval: [7.5, 12.5],
      autoFillRate: 10.5, // Sky moisture fills cloud — vent over river/cliff!
      ambientRainRate: 2.1, // Gentle natural monsoon drizzle across valley
      pondLevel: 1.18,
      petalType: "mist",
      petalColor: "rgba(220,242,248,0.5)",
      windowGlow: 0.92,
    },
    {
      id: "autumn",
      name: "Autumn",
      icon: "🍂",
      duration: 64,
      dialColor: "#d67136",
      skyTop: [104, 126, 174],
      skyMid: [222, 166, 144],
      skyBot: [252, 212, 146],
      sunColor: [255, 206, 134],
      sunAlpha: 0.95,
      hillFar: [146, 132, 148],
      hillMid: [158, 122, 98],
      hillNear: [148, 130, 74],
      treeLeaf: [214, 116, 54],
      treeLeafAlt: [232, 166, 62],
      waterTop: [96, 158, 184],
      waterDeep: [48, 96, 132],
      ambientTint: [255, 176, 102, 0.1],
      evapRate: 2.6,
      growthMult: 1.5, // Golden harvest rush!
      windMax: 58,
      gustChance: 0.13,
      lightningInterval: [12, 19],
      autoFillRate: 0,
      ambientRainRate: 0,
      pondLevel: 0.95,
      petalType: "leaf",
      petalColor: "#df6c34",
      windowGlow: 0.6,
    },
  ];

  RS.CLOUD_SKINS = [
    {
      id: "cumulus",
      name: "Cumulus",
      unlockText: "Default",
      dot: "#e8f3f8",
      emptyTop: [255, 255, 255],
      emptyBot: [226, 238, 246],
      fullTop: [142, 172, 198],
      fullBot: [86, 114, 142],
      rim: "#fffdf5",
      cheek: "rgba(244, 158, 154, 0.45)",
      glow: null,
    },
    {
      id: "blossom",
      name: "Sakura",
      unlockText: "800 pts",
      dot: "#f9c5d5",
      emptyTop: [255, 244, 248],
      emptyBot: [246, 212, 224],
      fullTop: [198, 152, 186],
      fullBot: [134, 92, 128],
      rim: "#fff4f8",
      cheek: "rgba(240, 124, 148, 0.55)",
      glow: "rgba(255, 192, 214, 0.25)",
    },
    {
      id: "nimbus",
      name: "Golden",
      unlockText: "Reach Autumn",
      dot: "#f6c96e",
      emptyTop: [255, 250, 232],
      emptyBot: [246, 222, 172],
      fullTop: [194, 152, 108],
      fullBot: [132, 94, 68],
      rim: "#fff3c2",
      cheek: "rgba(244, 148, 112, 0.5)",
      glow: "rgba(255, 214, 122, 0.28)",
    },
    {
      id: "lantern",
      name: "Spirit",
      unlockText: "Reach Year 2",
      dot: "#7ce8d8",
      emptyTop: [232, 255, 250],
      emptyBot: [176, 232, 226],
      fullTop: [88, 166, 174],
      fullBot: [46, 104, 120],
      rim: "#d6fff7",
      cheek: "rgba(122, 238, 214, 0.5)",
      glow: "rgba(116, 238, 218, 0.34)",
    },
  ];

  RS.lerp = function (a, b, t) {
    return a + (b - a) * t;
  };

  RS.clamp = function (v, min, max) {
    return v < min ? min : v > max ? max : v;
  };

  RS.lerpColor = function (c1, c2, t) {
    return [
      Math.round(c1[0] + (c2[0] - c1[0]) * t),
      Math.round(c1[1] + (c2[1] - c1[1]) * t),
      Math.round(c1[2] + (c2[2] - c1[2]) * t),
    ];
  };

  RS.rgb = function (c, a) {
    if (a === undefined) return "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")";
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
  };

  RS.blendSeasons = function (a, b, t) {
    const k = t * t * (3 - 2 * t);
    return {
      skyTop: RS.lerpColor(a.skyTop, b.skyTop, k),
      skyMid: RS.lerpColor(a.skyMid, b.skyMid, k),
      skyBot: RS.lerpColor(a.skyBot, b.skyBot, k),
      sunColor: RS.lerpColor(a.sunColor, b.sunColor, k),
      sunAlpha: RS.lerp(a.sunAlpha, b.sunAlpha, k),
      hillFar: RS.lerpColor(a.hillFar, b.hillFar, k),
      hillMid: RS.lerpColor(a.hillMid, b.hillMid, k),
      hillNear: RS.lerpColor(a.hillNear, b.hillNear, k),
      treeLeaf: RS.lerpColor(a.treeLeaf, b.treeLeaf, k),
      treeLeafAlt: RS.lerpColor(a.treeLeafAlt, b.treeLeafAlt, k),
      waterTop: RS.lerpColor(a.waterTop, b.waterTop, k),
      waterDeep: RS.lerpColor(a.waterDeep, b.waterDeep, k),
      ambientTint: [
        Math.round(RS.lerp(a.ambientTint[0], b.ambientTint[0], k)),
        Math.round(RS.lerp(a.ambientTint[1], b.ambientTint[1], k)),
        Math.round(RS.lerp(a.ambientTint[2], b.ambientTint[2], k)),
        RS.lerp(a.ambientTint[3], b.ambientTint[3], k),
      ],
      evapRate: RS.lerp(a.evapRate, b.evapRate, k),
      growthMult: RS.lerp(a.growthMult, b.growthMult, k),
      windMax: RS.lerp(a.windMax, b.windMax, k),
      gustChance: RS.lerp(a.gustChance, b.gustChance, k),
      autoFillRate: RS.lerp(a.autoFillRate, b.autoFillRate, k),
      ambientRainRate: RS.lerp(a.ambientRainRate, b.ambientRainRate, k),
      pondLevel: RS.lerp(a.pondLevel, b.pondLevel, k),
      windowGlow: RS.lerp(a.windowGlow, b.windowGlow, k),
      petalType: k < 0.5 ? a.petalType : b.petalType,
      petalColor: k < 0.5 ? a.petalColor : b.petalColor,
      dialColor: k < 0.5 ? a.dialColor : b.dialColor,
    };
  };
})(window);
