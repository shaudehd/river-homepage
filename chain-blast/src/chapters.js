/* AUTO-GENERATED from data/chapters.json (offline fallback embedded for file:// play).
 * Edit the JSON and regenerate — tests/run_tests.py checks this file matches the JSON. */
(function (root) {
  'use strict';
  var data = {
  "version": "0.6",
  "chapters": [
    {
      "id": 1,
      "name": "첫 걸음",
      "tier": "EASY",
      "board": 8,
      "moves": 20,
      "objectives": [
        {
          "type": "score",
          "target": 500
        }
      ],
      "reward": 40,
      "lockedTopRows": 0,
      "ice": []
    },
    {
      "id": 2,
      "name": "줄줄이 팡",
      "tier": "EASY",
      "board": 8,
      "moves": 18,
      "objectives": [
        {
          "type": "lines",
          "target": 3
        }
      ],
      "reward": 50,
      "lockedTopRows": 0,
      "ice": []
    },
    {
      "id": 3,
      "name": "체인 스타트",
      "tier": "EASY",
      "board": 8,
      "moves": 20,
      "objectives": [
        {
          "type": "score",
          "target": 1500
        }
      ],
      "reward": 60,
      "items": {
        "hammer": 1
      },
      "lockedTopRows": 0,
      "ice": []
    },
    {
      "id": 4,
      "name": "시안 사냥",
      "tier": "EASY",
      "board": 8,
      "moves": 16,
      "objectives": [
        {
          "type": "color",
          "color": 1,
          "target": 8
        }
      ],
      "reward": 70,
      "lockedTopRows": 0,
      "ice": []
    },
    {
      "id": 5,
      "name": "연쇄 도미노",
      "tier": "EASY",
      "board": 8,
      "moves": 18,
      "objectives": [
        {
          "type": "chain",
          "target": 3
        },
        {
          "type": "score",
          "target": 1000
        }
      ],
      "reward": 80,
      "lockedTopRows": 0,
      "ice": []
    },
    {
      "id": 6,
      "name": "마젠타 스톰",
      "tier": "NORMAL",
      "board": 8,
      "moves": 18,
      "objectives": [
        {
          "type": "color",
          "color": 2,
          "target": 8
        },
        {
          "type": "lines",
          "target": 2
        }
      ],
      "reward": 90,
      "items": {
        "bomb": 1
      },
      "lockedTopRows": 0,
      "ice": []
    },
    {
      "id": 7,
      "name": "얼음 등장",
      "tier": "NORMAL",
      "board": 8,
      "moves": 22,
      "objectives": [
        {
          "type": "ice",
          "target": 3
        }
      ],
      "reward": 100,
      "lockedTopRows": 0,
      "ice": [
        [
          2,
          2
        ],
        [
          2,
          5
        ],
        [
          5,
          2
        ]
      ]
    },
    {
      "id": 8,
      "name": "얼음 벽",
      "tier": "NORMAL",
      "board": 8,
      "moves": 20,
      "objectives": [
        {
          "type": "ice",
          "target": 4
        },
        {
          "type": "color",
          "color": 3,
          "target": 8
        }
      ],
      "reward": 110,
      "lockedTopRows": 0,
      "ice": [
        [
          3,
          1
        ],
        [
          3,
          4
        ],
        [
          3,
          6
        ],
        [
          6,
          3
        ]
      ]
    },
    {
      "id": 9,
      "name": "빙하 사냥",
      "tier": "NORMAL",
      "board": 8,
      "moves": 22,
      "objectives": [
        {
          "type": "ice",
          "target": 5
        },
        {
          "type": "color",
          "color": 4,
          "target": 10
        }
      ],
      "reward": 130,
      "items": {
        "shuffle": 1
      },
      "lockedTopRows": 0,
      "ice": [
        [
          2,
          3
        ],
        [
          2,
          6
        ],
        [
          5,
          2
        ],
        [
          5,
          5
        ],
        [
          5,
          7
        ]
      ]
    },
    {
      "id": 10,
      "name": "얼음 정밀",
      "tier": "NORMAL",
      "board": 8,
      "moves": 22,
      "objectives": [
        {
          "type": "ice",
          "target": 5
        },
        {
          "type": "lines",
          "target": 3
        }
      ],
      "reward": 150,
      "lockedTopRows": 0,
      "ice": [
        [
          1,
          2
        ],
        [
          3,
          5
        ],
        [
          4,
          1
        ],
        [
          6,
          4
        ],
        [
          6,
          6
        ]
      ]
    },
    {
      "id": 11,
      "name": "색상 스톰",
      "tier": "NORMAL",
      "board": 8,
      "moves": 20,
      "objectives": [
        {
          "type": "color",
          "color": 1,
          "target": 12
        },
        {
          "type": "color",
          "color": 4,
          "target": 10
        }
      ],
      "reward": 170,
      "lockedTopRows": 0,
      "ice": [
        [
          2,
          4
        ],
        [
          4,
          2
        ],
        [
          4,
          5
        ],
        [
          6,
          3
        ]
      ]
    },
    {
      "id": 12,
      "name": "얼음 대폭발",
      "tier": "NORMAL",
      "board": 8,
      "moves": 24,
      "objectives": [
        {
          "type": "ice",
          "target": 6
        },
        {
          "type": "score",
          "target": 2600
        }
      ],
      "reward": 190,
      "items": {
        "bomb": 1
      },
      "lockedTopRows": 0,
      "ice": [
        [
          1,
          1
        ],
        [
          1,
          6
        ],
        [
          3,
          3
        ],
        [
          3,
          5
        ],
        [
          6,
          2
        ],
        [
          6,
          7
        ]
      ]
    },
    {
      "id": 13,
      "name": "하늘의 문",
      "tier": "CHALLENGE",
      "board": 8,
      "moves": 24,
      "objectives": [
        {
          "type": "ice",
          "target": 5
        },
        {
          "type": "lines",
          "target": 3
        }
      ],
      "reward": 230,
      "lockedTopRows": 2,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          3,
          1
        ],
        [
          3,
          4
        ],
        [
          3,
          6
        ],
        [
          6,
          2
        ],
        [
          6,
          5
        ]
      ]
    },
    {
      "id": 14,
      "name": "얼음 요새",
      "tier": "CHALLENGE",
      "board": 8,
      "moves": 24,
      "objectives": [
        {
          "type": "ice",
          "target": 6
        },
        {
          "type": "color",
          "color": 2,
          "target": 10
        }
      ],
      "reward": 250,
      "lockedTopRows": 2,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          2,
          2
        ],
        [
          2,
          5
        ],
        [
          4,
          3
        ],
        [
          4,
          6
        ],
        [
          6,
          1
        ],
        [
          6,
          4
        ]
      ]
    },
    {
      "id": 15,
      "name": "이중 장벽",
      "tier": "CHALLENGE",
      "board": 8,
      "moves": 24,
      "objectives": [
        {
          "type": "ice",
          "target": 6
        },
        {
          "type": "score",
          "target": 2800
        }
      ],
      "reward": 270,
      "items": {
        "hammer": 1
      },
      "lockedTopRows": 2,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          2,
          1
        ],
        [
          2,
          6
        ],
        [
          3,
          3
        ],
        [
          5,
          4
        ],
        [
          6,
          2
        ],
        [
          6,
          5
        ]
      ]
    },
    {
      "id": 16,
      "name": "방패와 창",
      "tier": "CHALLENGE",
      "board": 8,
      "moves": 26,
      "objectives": [
        {
          "type": "ice",
          "target": 7
        },
        {
          "type": "chain",
          "target": 4
        }
      ],
      "reward": 290,
      "lockedTopRows": 2,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          2,
          1
        ],
        [
          2,
          4
        ],
        [
          2,
          6
        ],
        [
          4,
          2
        ],
        [
          4,
          5
        ],
        [
          6,
          3
        ],
        [
          6,
          6
        ]
      ]
    },
    {
      "id": 17,
      "name": "확장의 사다리",
      "tier": "CHALLENGE",
      "board": 8,
      "moves": 26,
      "objectives": [
        {
          "type": "ice",
          "target": 7
        },
        {
          "type": "lines",
          "target": 4
        }
      ],
      "reward": 310,
      "lockedTopRows": 2,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          2,
          2
        ],
        [
          3,
          5
        ],
        [
          3,
          6
        ],
        [
          5,
          1
        ],
        [
          5,
          4
        ],
        [
          6,
          2
        ],
        [
          6,
          7
        ]
      ]
    },
    {
      "id": 18,
      "name": "챌린지의 정점",
      "tier": "CHALLENGE",
      "board": 8,
      "moves": 28,
      "objectives": [
        {
          "type": "ice",
          "target": 8
        },
        {
          "type": "color",
          "color": 3,
          "target": 12
        },
        {
          "type": "score",
          "target": 3200
        }
      ],
      "reward": 350,
      "items": {
        "shuffle": 1
      },
      "lockedTopRows": 2,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          2,
          1
        ],
        [
          2,
          3
        ],
        [
          2,
          6
        ],
        [
          4,
          1
        ],
        [
          4,
          4
        ],
        [
          4,
          7
        ],
        [
          6,
          2
        ],
        [
          6,
          5
        ]
      ]
    },
    {
      "id": 19,
      "name": "와이드 보드",
      "tier": "HARD",
      "board": 10,
      "moves": 26,
      "objectives": [
        {
          "type": "ice",
          "target": 5
        },
        {
          "type": "lines",
          "target": 3
        }
      ],
      "reward": 400,
      "items": {
        "shuffle": 1
      },
      "lockedTopRows": 4,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          5,
          2
        ],
        [
          5,
          5
        ],
        [
          5,
          8
        ],
        [
          7,
          3
        ],
        [
          7,
          7
        ]
      ]
    },
    {
      "id": 20,
      "name": "빙하 돌파",
      "tier": "HARD",
      "board": 10,
      "moves": 26,
      "objectives": [
        {
          "type": "score",
          "target": 3000
        },
        {
          "type": "chain",
          "target": 5
        },
        {
          "type": "ice",
          "target": 5
        }
      ],
      "reward": 430,
      "lockedTopRows": 4,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          6,
          2
        ],
        [
          6,
          5
        ],
        [
          6,
          8
        ],
        [
          8,
          3
        ],
        [
          8,
          7
        ]
      ]
    },
    {
      "id": 21,
      "name": "색의 지평선",
      "tier": "HARD",
      "board": 10,
      "moves": 28,
      "objectives": [
        {
          "type": "color",
          "color": 4,
          "target": 12
        },
        {
          "type": "ice",
          "target": 6
        }
      ],
      "reward": 460,
      "lockedTopRows": 4,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          4,
          1
        ],
        [
          4,
          4
        ],
        [
          4,
          7
        ],
        [
          6,
          2
        ],
        [
          6,
          5
        ],
        [
          8,
          4
        ]
      ]
    },
    {
      "id": 22,
      "name": "연쇄의 파도",
      "tier": "HARD",
      "board": 10,
      "moves": 28,
      "objectives": [
        {
          "type": "chain",
          "target": 6
        },
        {
          "type": "lines",
          "target": 4
        }
      ],
      "reward": 490,
      "items": {
        "hammer": 1
      },
      "lockedTopRows": 4,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          4,
          2
        ],
        [
          4,
          5
        ],
        [
          6,
          1
        ],
        [
          6,
          4
        ],
        [
          6,
          7
        ],
        [
          8,
          3
        ]
      ]
    },
    {
      "id": 23,
      "name": "얼음 미로",
      "tier": "HARD",
      "board": 10,
      "moves": 28,
      "objectives": [
        {
          "type": "ice",
          "target": 7
        },
        {
          "type": "score",
          "target": 3500
        }
      ],
      "reward": 520,
      "lockedTopRows": 4,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          4,
          2
        ],
        [
          4,
          5
        ],
        [
          4,
          8
        ],
        [
          6,
          1
        ],
        [
          6,
          4
        ],
        [
          8,
          2
        ],
        [
          8,
          6
        ]
      ]
    },
    {
      "id": 24,
      "name": "하드의 끝",
      "tier": "HARD",
      "board": 10,
      "moves": 30,
      "objectives": [
        {
          "type": "ice",
          "target": 8
        },
        {
          "type": "lines",
          "target": 5
        },
        {
          "type": "score",
          "target": 4000
        }
      ],
      "reward": 560,
      "items": {
        "bomb": 1
      },
      "lockedTopRows": 4,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          4,
          1
        ],
        [
          4,
          4
        ],
        [
          4,
          7
        ],
        [
          5,
          3
        ],
        [
          5,
          6
        ],
        [
          7,
          2
        ],
        [
          7,
          5
        ],
        [
          8,
          8
        ]
      ]
    },
    {
      "id": 25,
      "name": "마스터의 문",
      "tier": "MASTER",
      "board": 12,
      "moves": 30,
      "objectives": [
        {
          "type": "color",
          "color": 4,
          "target": 10
        },
        {
          "type": "ice",
          "target": 6
        }
      ],
      "reward": 650,
      "lockedTopRows": 6,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          7,
          2
        ],
        [
          7,
          5
        ],
        [
          7,
          8
        ],
        [
          9,
          3
        ],
        [
          9,
          6
        ],
        [
          9,
          9
        ]
      ]
    },
    {
      "id": 26,
      "name": "거대한 얼음",
      "tier": "MASTER",
      "board": 12,
      "moves": 30,
      "objectives": [
        {
          "type": "ice",
          "target": 7
        },
        {
          "type": "lines",
          "target": 4
        }
      ],
      "reward": 720,
      "lockedTopRows": 6,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          6,
          2
        ],
        [
          6,
          5
        ],
        [
          6,
          8
        ],
        [
          8,
          1
        ],
        [
          8,
          4
        ],
        [
          8,
          7
        ],
        [
          10,
          3
        ]
      ]
    },
    {
      "id": 27,
      "name": "체인 마스터",
      "tier": "MASTER",
      "board": 12,
      "moves": 34,
      "objectives": [
        {
          "type": "ice",
          "target": 8
        },
        {
          "type": "lines",
          "target": 4
        },
        {
          "type": "score",
          "target": 4000
        }
      ],
      "reward": 800,
      "lockedTopRows": 6,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          7,
          1
        ],
        [
          7,
          4
        ],
        [
          7,
          7
        ],
        [
          7,
          10
        ],
        [
          9,
          2
        ],
        [
          9,
          5
        ],
        [
          9,
          8
        ],
        [
          9,
          11
        ]
      ]
    },
    {
      "id": 28,
      "name": "심연의 보드",
      "tier": "MASTER",
      "board": 12,
      "moves": 34,
      "objectives": [
        {
          "type": "ice",
          "target": 8
        },
        {
          "type": "chain",
          "target": 6
        },
        {
          "type": "score",
          "target": 4500
        }
      ],
      "reward": 900,
      "items": {
        "hammer": 1
      },
      "lockedTopRows": 6,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          6,
          2
        ],
        [
          6,
          5
        ],
        [
          6,
          8
        ],
        [
          6,
          11
        ],
        [
          8,
          1
        ],
        [
          8,
          4
        ],
        [
          8,
          7
        ],
        [
          8,
          10
        ]
      ]
    },
    {
      "id": 29,
      "name": "보스의 시험",
      "tier": "BOSS",
      "board": 12,
      "moves": 36,
      "objectives": [
        {
          "type": "ice",
          "target": 9
        },
        {
          "type": "color",
          "color": 1,
          "target": 14
        },
        {
          "type": "lines",
          "target": 5
        }
      ],
      "reward": 1000,
      "lockedTopRows": 6,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          6,
          1
        ],
        [
          6,
          4
        ],
        [
          6,
          7
        ],
        [
          6,
          10
        ],
        [
          8,
          2
        ],
        [
          8,
          5
        ],
        [
          8,
          8
        ],
        [
          10,
          3
        ],
        [
          10,
          6
        ]
      ]
    },
    {
      "id": 30,
      "name": "최종 보스",
      "tier": "BOSS",
      "board": 12,
      "moves": 38,
      "objectives": [
        {
          "type": "ice",
          "target": 10
        },
        {
          "type": "lines",
          "target": 6
        },
        {
          "type": "score",
          "target": 5000
        }
      ],
      "reward": 1200,
      "items": {
        "hammer": 1,
        "bomb": 1
      },
      "lockedTopRows": 6,
      "expandEvery": 2,
      "rowsPerExpand": 2,
      "ice": [
        [
          6,
          2
        ],
        [
          6,
          5
        ],
        [
          6,
          8
        ],
        [
          6,
          11
        ],
        [
          7,
          3
        ],
        [
          7,
          6
        ],
        [
          7,
          9
        ],
        [
          9,
          1
        ],
        [
          9,
          4
        ],
        [
          9,
          7
        ]
      ]
    }
  ]
};
  if (typeof module === 'object' && module.exports) module.exports = data;
  root.CHAIN_BLAST_CHAPTERS = data;
})(typeof globalThis !== 'undefined' ? globalThis : this);
