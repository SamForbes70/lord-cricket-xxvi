"""Stage E slice E1: offline tests of the Test-match extraction fold. Every match here is fabricated, not external evidence.

The same fabricated match is folded by scripts/stage-e/red-ball-metrics.ts in tests/unit/stage-e-red-ball-metrics.test.ts;
both must give the record in tests/fixtures/stage-e/e1-fold-fixture.json.

  python3 -m unittest discover -s tests -p test_e1_real_extract.py -v
"""
import importlib.util
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("e1_real_extract", ROOT / "scripts/stage-e/e1-real-extract.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
FIXTURE = ROOT / "tests/fixtures/stage-e/e1-fold-fixture.json"
PATTERN = [0, 1, 0, 0, 4, 0]
WICKETS = {9: "caught", 119: "bowled", 479: "lbw", 500: "run out"}


def ball(bat, extras=None, wicket=None):
    extras = extras or {}
    d = {"batter": "A", "bowler": "B", "non_striker": "C",
         "runs": {"batter": bat, "extras": sum(extras.values()), "total": bat + sum(extras.values())}}
    if extras:
        d["extras"] = extras
    if wicket:
        d["wickets"] = [{"kind": wicket, "player_out": "A"}]
    return d


def overs_of(balls):
    return [{"over": i // 6, "deliveries": balls[i:i + 6]} for i in range(0, len(balls), 6)]


def fabricated_match():
    """Innings 1 (Alpha): 100 overs of the pattern 0, 1, 0, 0, 4, 0, a wide before the first ball, a bye on legal ball
    131, a no-ball (with a single) in over 86 (505 runs in all), wickets on legal balls 10, 120, 480 and 501, a retirement on ball 151,
    5 penalty runs before the innings; declared. Innings 2 (Beta): ten bowled on the first ten balls. Innings 3 (Beta,
    following on): 100 overs of a six then five dots, then nine caught and one absent hurt. Innings 4 (Alpha): fours
    until the target is passed; Alpha win by 10 wickets."""
    first = []
    for o in range(100):
        if o == 0:
            first.append(ball(0, {"wides": 1}))
        if o == 85:
            first.append(ball(1, {"noballs": 1}))
        for k in range(6):
            i = 6 * o + k
            if i == 130:
                first.append(ball(0, {"byes": 1}))
            elif i == 150:
                first.append(ball(0, wicket="retired hurt"))
            else:
                first.append(ball(PATTERN[k], wicket=WICKETS.get(i)))
    second = [ball(0, wicket="bowled") for _ in range(10)]
    third = [ball(6 if i % 6 == 0 else 0) for i in range(600)] + [ball(0, wicket="caught") for _ in range(9)]
    fourth = [ball(4) for _ in range(24)]
    return {"info": {"dates": ["2016-01-01"], "teams": ["Alpha", "Beta"], "gender": "male", "team_type": "international",
                     "match_type": "Test", "outcome": {"winner": "Alpha", "by": {"wickets": 10}}},
            "innings": [{"team": "Alpha", "overs": overs_of(first), "declared": True, "penalty_runs": {"pre": 5}},
                        {"team": "Beta", "overs": overs_of(second)},
                        {"team": "Beta", "overs": overs_of(third), "absent_hurt": ["Z"]},
                        {"team": "Alpha", "overs": overs_of(fourth)}]}


class E1FoldTest(unittest.TestCase):
    def test_hand_counts(self):
        r = mod.match_record("fab-1", fabricated_match(), "train")
        a, b, c, d = r["innings"]
        self.assertEqual((a["runs"], a["wickets"], a["legalBalls"], a["end"]), (505, 4, 600, "DECLARED"))
        self.assertEqual([p["legal"] for p in a["phases"]], [120, 360, 120])
        self.assertEqual([p["balls"] for p in a["phases"]], [121, 360, 121])
        self.assertEqual([p["wkts"] for p in a["phases"]], [2, 1, 1])
        self.assertEqual(a["fow"], [10, 120, 480, 501])
        self.assertEqual(a["dismissals"], {"caught": 1, "bowled": 1, "lbw": 1, "runOut": 1, "stumped": 0, "other": 0})
        self.assertEqual((b["runs"], b["wickets"], b["end"]), (0, 10, "ALL_OUT"))
        self.assertEqual((c["battingTeam"], c["runs"], c["wickets"], c["end"]), ("Beta", 600, 9, "ALL_OUT"))
        self.assertEqual((d["target"], d["runs"], d["end"]), (96, 96, "TARGET_REACHED"))
        self.assertEqual((r["result"], r["winner"], r["winBy"]), ("WIN", "Alpha", "WICKETS"))

    def test_draw_and_innings_win(self):
        m = fabricated_match()
        m["info"]["outcome"] = {"result": "draw"}
        r = mod.match_record("fab-2", m, "train")
        self.assertEqual((r["result"], r["winBy"], r["innings"][3]["end"]), ("DRAW", None, "MATCH_ENDED"))
        m = fabricated_match()
        m["innings"] = m["innings"][:3]
        m["info"]["outcome"] = {"winner": "Alpha", "by": {"innings": 1, "runs": 1}}
        self.assertEqual(mod.match_record("fab-3", m, "train")["winBy"], "INNINGS")

    def test_splits(self):
        self.assertEqual(mod.split_of("2009-11-23"), "before")
        self.assertEqual(mod.split_of("2009-11-24"), "train")
        self.assertEqual(mod.split_of("2020-12-31"), "train")
        self.assertEqual(mod.split_of("2021-01-01"), "validation")
        self.assertEqual(mod.split_of("2023-12-31"), "validation")
        self.assertEqual(mod.split_of("2024-01-01"), "holdout")

    def test_holdout_refused(self):
        with self.assertRaises(mod.HoldoutRefused):
            mod.match_record("fab-h", fabricated_match(), "holdout")

    def test_fixture_shared_with_typescript(self):
        expected = json.loads(FIXTURE.read_text())["expected"]
        self.assertEqual(mod.match_record("fab-1", fabricated_match(), "train"), expected)


if __name__ == "__main__":
    unittest.main()
