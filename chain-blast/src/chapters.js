/* AUTO-GENERATED from data/chapters.json (offline fallback embedded for file:// play).
 * Edit the JSON and regenerate — tests/run_tests.py checks this file matches the JSON. */
(function (root) {
  'use strict';
  var data = {
  "version": "0.4",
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
      "tier": "NORMAL",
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
      "tier": "NORMAL",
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
      "tier": "CHALLENGE",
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
      "tier": "CHALLENGE",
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
          3
        ]
      ]
    },
    {
      "id": 9,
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
      "reward": 160,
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
      "id": 10,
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
      "reward": 200,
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
      "id": 11,
      "name": "마스터의 문",
      "tier": "BOSS",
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
      "reward": 300,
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
      "id": 12,
      "name": "체인 마스터",
      "tier": "BOSS",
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
      "reward": 500,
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
    }
  ]
};
  if (typeof module === 'object' && module.exports) module.exports = data;
  root.CHAIN_BLAST_CHAPTERS = data;
})(typeof globalThis !== 'undefined' ? globalThis : this);
