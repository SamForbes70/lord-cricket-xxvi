"""Stage D slice D1: offline tests of the ODI extraction fold. Every match here is fabricated, not external evidence.

The same fabricated match is folded by scripts/stage-d/odi-metrics.ts in tests/unit/stage-d-odi-metrics.test.ts; both
must give the record in tests/fixtures/stage-d/d1-fold-fixture.json.

  python3 -m unittest discover -s tests -p test_d1_real_extract.py -v
"""
import importlib.util
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("d1_real_extract", ROOT / "scripts/stage-d/d1-real-extract.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
FIXTURE = ROOT / "tests/fixtures/stage-d/d1-fold-fixture.json"
PATTERN = [0, 1, 4, 0, 2, 6]
WICKETS = {9: "caught", 99: "bowled", 249: "lbw", 255: "run out"}


def ball(bat, extras=None, wicket=None):
    extras = extras or {}
    d = {"batter": "A", "bowler": "B", "non_striker": "C",
         "runs": {"batter": bat, "extras": sum(extras.values()), "total": bat + sum(extras.values())}}
    if extras:
        d["extras"] = extras
    if wicket:
        d["wickets"] = [{"kind": wicket, "player_out": "A"}]
    return d


def fabricated_match():
    """Innings 1: 50 overs of the pattern 0, 1, 4, 0, 2, 6, a wide before the first ball, a bye on legal ball 61,
    a no-ball (with a single) in over 46, wickets on legal balls 10, 100, 250 and 256 and a retirement on ball 151.
    Innings 2: ten bowled on the first ten balls."""
    overs = []
    for o in range(50):
        deliveries = []
        if o == 0:
            deliveries.append(ball(0, {"wides": 1}))
        if o == 45:
            deliveries.append(ball(1, {"noballs": 1}))
        for k in range(6):
            i = 6 * o + k
            if i == 60:
                deliveries.append(ball(0, {"byes": 1}))
            elif i == 150:
                deliveries.append(ball(0, wicket="retired hurt"))
            else:
                deliveries.append(ball(PATTERN[k], wicket=WICKETS.get(i)))
        overs.append({"over": o, "deliveries": deliveries})
    second = [{"over": 0, "deliveries": [ball(0, wicket="bowled") for _ in range(6)]},
              {"over": 1, "deliveries": [ball(0, wicket="bowled") for _ in range(4)]}]
    return {"info": {"dates": ["2016-01-01"], "teams": ["Alpha", "Beta"], "gender": "male", "team_type": "international",
                     "match_type": "ODI", "overs": 50, "outcome": {"winner": "Alpha", "by": {"runs": 654}}},
            "innings": [{"team": "Alpha", "overs": overs},
                        {"team": "Beta", "overs": second, "target": {"overs": 50, "runs": 655}}]}


class D1FoldTest(unittest.TestCase):
    def test_hand_counts(self):
        r = mod.match_record("fab-1", fabricated_match())
        a, b = r["innings"]
        self.assertEqual((a["runs"], a["wickets"], a["legalBalls"], a["allOut"], a["counted"]), (654, 4, 300, False, True))
        self.assertEqual([p["runs"] for p in a["phases"]], [131, 391, 132])
        self.assertEqual([p["legal"] for p in a["phases"]], [60, 180, 60])
        self.assertEqual([p["balls"] for p in a["phases"]], [61, 180, 61])
        self.assertEqual([p["wkts"] for p in a["phases"]], [1, 1, 2])
        self.assertEqual(sum(p["dots"] for p in a["phases"]), 99)
        self.assertEqual(sum(p["fours"] for p in a["phases"]), 50)
        self.assertEqual(sum(p["sixes"] for p in a["phases"]), 50)
        self.assertEqual(a["fow"], [10, 100, 250, 256])
        self.assertEqual(a["dismissals"], {"caught": 1, "bowled": 1, "lbw": 1, "runOut": 1, "stumped": 0, "other": 0})
        self.assertEqual((b["runs"], b["wickets"], b["legalBalls"], b["allOut"], b["counted"], b["target"]), (0, 10, 10, True, True, 655))
        self.assertEqual(b["fow"], list(range(1, 11)))
        self.assertEqual((r["result"], r["winner"]), ("WIN", "Alpha"))

    def test_counting_rules(self):
        m = fabricated_match()
        m["info"]["outcome"] = {"winner": "Alpha", "by": {"runs": 100}, "method": "D/L"}
        r = mod.match_record("fab-2", m)
        self.assertEqual((r["innings"][0]["counted"], r["innings"][1]["counted"]), (True, False))
        m = fabricated_match()
        m["innings"][1]["target"]["overs"] = 40
        self.assertFalse(mod.match_record("fab-3", m)["innings"][1]["counted"])
        m = fabricated_match()
        m["innings"][0]["overs"] = m["innings"][0]["overs"][:40]
        r = mod.match_record("fab-4", m)
        self.assertEqual((r["innings"][0]["counted"], r["innings"][1]["counted"]), (False, False))

    def test_splits(self):
        self.assertEqual(mod.split_of("2015-07-04"), "before")
        self.assertEqual(mod.split_of("2015-07-05"), "train")
        self.assertEqual(mod.split_of("2022-12-31"), "train")
        self.assertEqual(mod.split_of("2023-01-01"), "validation")
        self.assertEqual(mod.split_of("2024-12-31"), "validation")
        self.assertEqual(mod.split_of("2025-01-01"), "holdout")

    def test_fixture_shared_with_typescript(self):
        expected = json.loads(FIXTURE.read_text())["expected"]
        self.assertEqual(mod.match_record("fab-1", fabricated_match()), expected)


if __name__ == "__main__":
    unittest.main()
