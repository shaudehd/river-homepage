/* AUTO-GENERATED from data/seasons/s01-neon-tokyo.json (offline fallback embedded for file:// play).
 * Regenerate from the JSON — tests/run_tests.py checks this file matches the JSON. */
window.CHAIN_BLAST_SEASONS = {
  "id": "s01-neon-tokyo",
  "season": 1,
  "name": "NEON TOKYO",
  "subtitle": "Season 1 — Neon Tokyo",
  "version": "0.5",
  "status": "active",
  "theme": {
    "background": "#050816",
    "backgroundGlow": "#0f1b3d",
    "boardBg": "#0a1024",
    "cellBg": "#0e1630",
    "cellStroke": "#1b2a55",
    "text": "#e8f4ff",
    "textDim": "#7d92c4",
    "accent": "#00e5ff",
    "fever": "#ffd43b",
    "danger": "#ff3b6b",
    "palette": [
      {
        "id": "cyan",
        "name": "CYAN",
        "base": "#00e5ff",
        "light": "#b5f8ff",
        "dark": "#006b7d",
        "glow": "#00e5ff"
      },
      {
        "id": "magenta",
        "name": "MAGENTA",
        "base": "#ff2bd6",
        "light": "#ffb3f1",
        "dark": "#7a0f65",
        "glow": "#ff2bd6"
      },
      {
        "id": "amber",
        "name": "AMBER",
        "base": "#ffb300",
        "light": "#ffe08a",
        "dark": "#7a5200",
        "glow": "#ffb300"
      },
      {
        "id": "emerald",
        "name": "EMERALD",
        "base": "#00e08a",
        "light": "#a8ffd9",
        "dark": "#00663e",
        "glow": "#00e08a"
      }
    ]
  },
  "rules": {
    "chainMinCluster": 3,
    "chainMaxDepth": 5,
    "chainIntervalMs": 90,
    "comboMultipliers": [
      1,
      2,
      3,
      4,
      6,
      8
    ],
    "comboResetAfterMisses": 3,
    "scorePerCell": 10,
    "lineBonusSquare": 50,
    "chainBonusPerCell": 40,
    "feverMax": 100,
    "feverTurns": 5,
    "feverMultiplier": 2,
    "feverGainPerLineCell": 2,
    "feverGainPerChainCell": 3,
    "feverGainPerMultiLine": 12,
    "hardModeScore": 15000,
    "occupyThresholdMid": 0.5,
    "occupyThresholdHigh": 0.75,
    "minPlaceableMid": 1,
    "minPlaceableHigh": 2,
    "minPlaceableHard": 1,
    "largeChanceNormal": 0.25,
    "largeChanceMid": 0.15,
    "largeChanceHigh": 0.05,
    "chainColorWeightBonus": 0.15,
    "reviveSize": 3,
    "stageTargets": [
      1000,
      3000,
      7000
    ],
    "stageBonusPerStage": 100
  },
  "missions": [
    {
      "id": "s01-m01",
      "type": "score",
      "target": 1000,
      "title": "First Blast"
    },
    {
      "id": "s01-m02",
      "type": "score",
      "target": 5000,
      "title": "Neon Runner"
    },
    {
      "id": "s01-m03",
      "type": "score",
      "target": 15000,
      "title": "Shibuya Overdrive"
    },
    {
      "id": "s01-m04",
      "type": "chain",
      "target": 3,
      "title": "Domino x3"
    },
    {
      "id": "s01-m05",
      "type": "chain",
      "target": 5,
      "title": "Full Cascade"
    },
    {
      "id": "s01-m06",
      "type": "multiline",
      "target": 2,
      "title": "Double Slash"
    },
    {
      "id": "s01-m07",
      "type": "fever",
      "target": 1,
      "title": "First Fever"
    },
    {
      "id": "s01-m08",
      "type": "combo",
      "target": 6,
      "title": "MAX COMBO"
    }
  ]
};
