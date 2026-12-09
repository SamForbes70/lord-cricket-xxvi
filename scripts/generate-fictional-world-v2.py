#!/usr/bin/env python3
"""OFFLINE ONLY: frozen fictional-tiers-24-01 world and fictional-nations-08-01 nation pack generator.

LC_FICTIONAL_WORLD_GENERATOR_V2 (plan step 5, stage 2; docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md,
sections 4.1 to 4.3). Never run during a match.

- Reads the frozen eight-team pack (fictional-eight-01.json, checked against its pinned file hash) and copies its
  eight clubs (team-01 to team-08), 160 players (p001 to p160) and eight grounds unchanged, byte for byte in
  content (owner decision Q6, 8 December 2026). They start in tier 1.
- Generates sixteen new clubs (team-09 to team-24, tiers 2 and 3), their 320 players (p161 to p480) and sixteen
  grounds with the V1 rules and the same SHA256_COUNTER_V1 WORLD_GENERATION address, on its own recorded seed. The
  new clubs are generated with a gentle strength gradient: every skill centre is lowered by a fixed number of
  rating points per tier (TIER_SKILL_OFFSET), measured by scripts/step5/tier-gradient-round-robin.ts.
- Writes the nation pack: eight fictional nations, each club's home nation (three clubs a nation, one in each
  starting tier) and each player's nationality (14 home players and 6 foreign players a club, 60 players a nation).

The V1 generator (scripts/generate-fictional-world.py) and its three outputs are not touched. Output is an
authored synthetic fixture, not an empirical cricket dataset.
"""
import argparse
import hashlib
import json
from pathlib import Path

VERSION = "LC_FICTIONAL_WORLD_GENERATOR_V2"
SEED = "lcxxvi-fictional-tiers-24-v2-20261209"
PACK_ID = "fictional-tiers-24-01"
NATION_PACK_ID = "fictional-nations-08-01"
NATION_PACK_VERSION = "LC_NATION_PACK_V1"
SOURCE_PACK_ID = "fictional-eight-01"
SOURCE_FILE_SHA256 = "0136173903ba42a199c84a17407cf711c2caf1b57c52472abb52e9be7a6d8257"
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "packages/data/worlds"
SOURCE = OUT / "fictional-eight-01.json"

# Rating points taken off every skill centre of a generated club, by starting tier. Tier 1 is the carried-over
# eight-team world and is not regenerated. Set from the recorded round robin (docs/pavilion/step5/).
TIER_SKILL_OFFSET = {2: 1, 3: 3}

# Appendix A of the design; each name passed the recorded real-name check (scripts/fictional-name-check.py).
NEW_TEAMS = (
    # name, primary, secondary, ground, starting tier
    ("Brindle Cove", "#6B4F3A", "#E9DCC3", "Brindlecove Park", 2),
    ("Cinder Reach", "#3B3B45", "#E58E4B", "Cinder Lane Oval", 2),
    ("Duskwater", "#2F3C66", "#C9B8E0", "Duskwater Meadow", 2),
    ("Fernhollow", "#2E5E3A", "#DDE8C9", "Fernhollow Fields", 2),
    ("Glasswick", "#4A7C8C", "#F1F1E6", "Glasswick Common", 2),
    ("Hollin Bay", "#7A2E3B", "#EBD2B4", "Hollin Bay Green", 2),
    ("Juniper Sound", "#3E5A4F", "#E2C26E", "Juniper Point Ground", 2),
    ("Kestrel Downs", "#8A5A2B", "#D6E2EA", "Kestrel Downs Park", 2),
    ("Lanternfield", "#B0702A", "#2B2B33", "Lanternfield Oval", 3),
    ("Mistral Point", "#356E9E", "#F2E9D8", "Mistral Headland", 3),
    ("Pebblemoor", "#6E6A63", "#E8D9A8", "Pebblemoor Ground", 3),
    ("Quarry Heath", "#5B4B6E", "#D9CFC0", "Quarry Heath Fields", 3),
    ("Saltmarsh Vale", "#2F6B6B", "#F0E4C8", "Saltmarsh Green", 3),
    ("Umberlee", "#6A3D2E", "#C8D4B8", "Umberlee Oval", 3),
    ("Wrenfield", "#4E6B2F", "#EADFD0", "Wrenfield Park", 3),
    ("Yarrow Bend", "#8C3F5C", "#E6E0C6", "Yarrow Bend Meadow", 3),
)
NATIONS = (
    ("Aldmoor", "#1F4E5F", "#E8D8A8"),
    ("Caradine", "#7B2D26", "#F0E6D2"),
    ("Estravel", "#2C5F2D", "#F2D16B"),
    ("Halvenor", "#3A3F6B", "#D9C3A5"),
    ("Korrisand", "#B5652A", "#1E2A38"),
    ("Lunethra", "#5D3A6E", "#E3E7EC"),
    ("Marrowen", "#4F6D3A", "#E9C9B5"),
    ("Quellan", "#255E7E", "#F4EBD9"),
)
HOME_PLAYERS_PER_CLUB = 14
FOREIGN_PLAYERS_PER_CLUB = 6

GIVEN = ("Arven", "Belan", "Caro", "Deren", "Elio", "Fenn", "Galen", "Halen", "Isen", "Jora", "Kaelen", "Leron", "Miran", "Nerin", "Oren", "Pavan", "Quill", "Rilan", "Saren", "Tavin", "Ulen", "Vero", "Walen", "Yoran", "Zerin", "Nalo", "Eren", "Nave", "Borin", "Sela", "Ari", "Talor")
FAMILY_A = ("Ash", "Briar", "Cor", "Dun", "Elm", "Falk", "Glen", "Har", "Iver", "Jor", "Kel", "Lorn", "Moss", "Nor", "Orin", "Pell", "Quen", "Rook", "Sable", "Tern", "Vale", "Wren", "Yew", "Zorn")
FAMILY_B = ("ford", "mere", "brook", "den", "wick", "fell", "thorne", "croft", "stone", "field", "stead", "well", "combe", "bridge", "holt", "ridge")
SKILLS = ("defence", "timing", "power", "rotation", "vsPace", "vsSpin", "control", "movement", "variation", "stamina", "catching", "groundFielding", "throwing", "keeping")
BATTING = {"defence", "timing", "power", "rotation", "vsPace", "vsSpin"}
BOWLING = {"control", "movement", "variation", "stamina"}
FORMATS = ("T20", "ODI", "RED_BALL")
ROLES = ("KEEPER", "KEEPER", "BOWLER", "BOWLER", "BOWLER", "BOWLER", "BOWLER", "BOWLER", "ALLROUNDER", "ALLROUNDER", "ALLROUNDER", "BATTER", "BATTER", "BATTER", "BATTER", "BATTER", "BATTER", "BATTER", "BATTER", "BATTER")
STYLES = ("FAST", "MEDIUM", "OFF_SPIN", "LEG_SPIN", "SLOW_LEFT_ARM", "LEFT_ARM_WRIST")


def hash_bytes(data):
    return hashlib.sha256(data).hexdigest()


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def canonical_bytes(value):
    # All published values and keys are ASCII; Python sorted keys match UTF-16 key order.
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def uint32(entity_id, ordinal, stage, draw_index=0):
    address = [SEED, "WORLD_GENERATION", entity_id, ordinal, stage, draw_index]
    digest = hashlib.sha256(json.dumps(address, ensure_ascii=True, separators=(",", ":")).encode("utf8")).digest()
    return int.from_bytes(digest[:4], "big")


def draw(entity_id, ordinal, stage, ceiling):
    """Rejection sampling eliminates modulo bias; each retry has its own drawIndex (as V1)."""
    if ceiling < 1:
        raise ValueError("positive ceiling required")
    limit = (2 ** 32 // ceiling) * ceiling
    for draw_index in range(256):
        number = uint32(entity_id, ordinal, stage, draw_index)
        if number < limit:
            return number % ceiling
    raise ValueError("rejection bound exceeded")


def shuffled(items, entity_id, stage):
    """Fisher-Yates over a copy, one recorded draw per position."""
    out = list(items)
    for index in range(len(out) - 1, 0, -1):
        other = draw(entity_id, index, stage, index + 1)
        out[index], out[other] = out[other], out[index]
    return out


def synthetic_skill(role, style, name, format_index):
    """The V1 centres, unchanged."""
    if name in BATTING:
        centre = {"KEEPER": 49, "BOWLER": 34, "ALLROUNDER": 53, "BATTER": 65}[role]
    elif name in BOWLING:
        centre = {"KEEPER": 27, "BOWLER": 65, "ALLROUNDER": 52, "BATTER": 29}[role]
    elif name == "keeping":
        centre = 71 if role == "KEEPER" else 26
    else:
        centre = {"KEEPER": 56, "BOWLER": 54, "ALLROUNDER": 57, "BATTER": 52}[role]
    if format_index == 0 and name == "power": centre += 4
    if format_index == 2 and name == "defence": centre += 5
    if format_index == 2 and name == "power": centre -= 3
    if style and name == "vsSpin" and style.endswith("SPIN"): centre += 2
    return centre


def load_source():
    raw = SOURCE.read_bytes()
    if hash_bytes(raw) != SOURCE_FILE_SHA256:
        raise SystemExit("FAILED: fictional-eight-01.json does not match its pinned file hash")
    source = json.loads(raw)
    if source["packId"] != SOURCE_PACK_ID or len(source["teams"]) != 8 or len(source["players"]) != 160 or len(source["grounds"]) != 8:
        raise SystemExit("FAILED: unexpected eight-team source pack")
    return source


def unique_name(player_id, used_names):
    """V1's name draw; a clash with any earlier name (carried or generated) redraws on the next ordinal."""
    for ordinal in range(64):
        first = GIVEN[draw(player_id, ordinal, "GIVEN_NAME", len(GIVEN))]
        family = FAMILY_A[draw(player_id, ordinal, "FAMILY_A", len(FAMILY_A))] + FAMILY_B[draw(player_id, ordinal, "FAMILY_B", len(FAMILY_B))]
        full_name = f"{first} {family}"
        if full_name not in used_names:
            used_names.add(full_name)
            return full_name
    raise ValueError("name redraw bound exceeded: " + player_id)


def build():
    source = load_source()
    source_hash = hash_bytes(Path(__file__).read_bytes())
    source_id = {"generatorVersion": VERSION, "seed": SEED, "generatorSourceSha256": source_hash}
    provenance_hash = hash_bytes(canonical_bytes(source_id))
    players = list(source["players"])
    teams = list(source["teams"])
    grounds = list(source["grounds"])
    used_names = {p["name"] for p in players}
    tiers = {1: [t["teamId"] for t in teams], 2: [], 3: []}
    for offset, (name, primary, secondary, ground_name, tier) in enumerate(NEW_TEAMS):
        t = 8 + offset
        team_id = f"team-{t+1:02}"
        ground_id = f"ground-{t+1:02}"
        tiers[tier].append(team_id)
        skill_offset = TIER_SKILL_OFFSET[tier]
        squad = []
        for i, role in enumerate(ROLES):
            player_number = t * 20 + i + 1
            player_id = f"p{player_number:03}"
            full_name = unique_name(player_id, used_names)
            style = None
            if role in ("BOWLER", "ALLROUNDER"):
                style = STYLES[(i - 2) % len(STYLES)] if role == "BOWLER" else STYLES[(i + t) % len(STYLES)]
            bat_hand = "L" if i % 5 in (0, 3) else "R"
            bowl_hand = "L" if i % 4 == 0 else "R"
            skills = {}
            for format_index, fmt in enumerate(FORMATS):
                traits = {}
                for skill in SKILLS:
                    centre = synthetic_skill(role, style, skill, format_index) - skill_offset
                    jitter = draw(player_id, format_index, "SKILL_" + skill.upper(), 31) - 15
                    traits[skill] = max(10, min(90, centre + jitter))
                skills[fmt] = traits
            shot_weights = [200 + draw(player_id, sector, "SECTOR_WEIGHT", 801) for sector in range(8)]
            players.append({
                "playerId": player_id,
                "name": full_name,
                "birthDate": f"{1987 + draw(player_id, 0, 'BIRTH_YEAR', 21):04}-{1 + draw(player_id, 0, 'BIRTH_MONTH', 12):02}-{1 + draw(player_id, 0, 'BIRTH_DAY', 28):02}",
                "batHand": bat_hand,
                "bowlHand": bowl_hand,
                "bowlingStyle": style,
                "role": role,
                "skills": skills,
                "variations": ["stock"],
                "shotSectorWeights": shot_weights,
                "exposureBalls": {"T20": 0, "ODI": 0, "RED_BALL": 0},
                "provenance": {"kind": "FICTIONAL", "sourceId": PACK_ID, "sourceHash": provenance_hash, "confidenceBp": 3000},
            })
            squad.append(player_id)
        teams.append({"teamId": team_id, "name": name, "squadIds": squad, "colours": [primary, secondary]})
        pitch = {
            "seamBp": 3500 + draw(ground_id, 0, "SEAM", 4001),
            "turnBp": 3500 + draw(ground_id, 0, "TURN", 4001),
            "variabilityBp": 3500 + draw(ground_id, 0, "VARIABILITY", 3001),
            "moistureBp": 3500 + draw(ground_id, 0, "MOISTURE", 3001),
            "wearPoints": 0,
        }
        grounds.append({
            "groundId": ground_id,
            "name": ground_name,
            "pitchPrior": pitch,
            "sectorRadiiCm": [6700 + draw(ground_id, sector, "BOUNDARY_RADIUS", 1701) for sector in range(8)],
            "outfieldSpeedBp": 4000 + draw(ground_id, 0, "OUTFIELD", 2001),
        })
    world = {"packId": PACK_ID, "schemaVersion": "1.0.0", "players": players, "teams": teams, "grounds": grounds,
             "rulesIds": ["LC_T20_01", "LC_ODI_01", "LC_RED5_01"],
             "provenance": "FICTIONAL: tier 1 is fictional-eight-01 unchanged; tiers 2 and 3 from a one-time offline SHA256_COUNTER_V1 WORLD_GENERATION seed (LC_FICTIONAL_WORLD_GENERATOR_V2); provisional SYNTHETIC_ALPHA skills, not empirical cricket."}
    world_bytes = json_bytes(world)
    world_canonical = hash_bytes(canonical_bytes(world))

    # Nations: tier 1 club n is home to nation n; tiers 2 and 3 are a recorded permutation each.
    nation_ids = [f"nation-{n+1:02}" for n in range(8)]
    home = {}
    for index, team_id in enumerate(tiers[1]):
        home[team_id] = nation_ids[index]
    for tier in (2, 3):
        for team_id, nation_id in zip(tiers[tier], shuffled(nation_ids, f"tier-{tier}", "HOME_NATION")):
            home[team_id] = nation_id
    nationality = {}
    for team in teams:
        h = nation_ids.index(home[team["teamId"]])
        foreign_slots = sorted(shuffled(range(20), team["teamId"], "FOREIGN_SLOTS")[:FOREIGN_PLAYERS_PER_CLUB])
        for slot, player_id in enumerate(team["squadIds"]):
            nationality[player_id] = home[team["teamId"]]
        for k, slot in enumerate(foreign_slots):
            nationality[team["squadIds"][slot]] = nation_ids[(h + k + 1) % 8]
    nation_pack = {
        "nationPackVersion": NATION_PACK_VERSION,
        "nationPackId": NATION_PACK_ID,
        "worldPackId": PACK_ID,
        "worldCanonicalSha256": world_canonical,
        "nations": [{"nationId": nation_ids[i], "name": name, "colours": [primary, secondary]} for i, (name, primary, secondary) in enumerate(NATIONS)],
        "clubHomeNation": {t["teamId"]: home[t["teamId"]] for t in teams},
        "nationality": {p["playerId"]: nationality[p["playerId"]] for p in players},
    }
    nation_bytes = json_bytes(nation_pack)
    by_player = {p["playerId"]: p for p in players}
    for nation_id in nation_ids:
        pool = [by_player[pid] for pid, nid in nationality.items() if nid == nation_id]
        keepers = sum(p["role"] == "KEEPER" for p in pool)
        bowling = sum(p["role"] in ("BOWLER", "ALLROUNDER") and p["bowlingStyle"] is not None for p in pool)
        if len(pool) != 60 or keepers < 2 or bowling < 6:
            raise SystemExit(f"FAILED: nation pool {nation_id} has {len(pool)} players, {keepers} keepers, {bowling} bowling-capable")

    manifest = {
        "worldPackId": PACK_ID,
        "schemaVersion": "1.0.0",
        "worldGeneratorVersion": VERSION,
        "worldSeed": SEED,
        "generatorSourceSha256": source_hash,
        "provenanceSourceSha256": provenance_hash,
        "worldFileSha256": hash_bytes(world_bytes),
        "worldCanonicalSha256": world_canonical,
        "worldByteLength": len(world_bytes),
        "rulesIds": world["rulesIds"],
        "modelId": "synthetic-alpha-01",
        "modelHash": "d47d5caca955b7a374b0052d712b1674bca6d855e222194ce9f0587d8580b7ab",
        "stagePackId": "synthetic-alpha-01-delivery-v1",
        "stagePackHash": "34efa3037702e44a134ea38b414eab3e97c6f79f10b3e5458bc2ab05412e5d7a",
        "randomId": "SHA256_COUNTER_V1",
        "variationIds": ["stock"],
        "provenance": "FICTIONAL",
        "modelStatus": "SYNTHETIC_ALPHA",
        "teamIds": [t["teamId"] for t in teams],
        "groundIds": [g["groundId"] for g in grounds],
        "homeGroundIds": {t["teamId"]: grounds[index]["groundId"] for index, t in enumerate(teams)},
        "sourceWorldPackId": SOURCE_PACK_ID,
        "sourceWorldFileSha256": SOURCE_FILE_SHA256,
        "carriedTeamIds": tiers[1],
        "initialTiers": [{"tierId": f"tier-{tier}", "tierNumber": tier, "teamIds": tiers[tier]} for tier in (1, 2, 3)],
        "tierSkillOffsets": [{"tierId": f"tier-{tier}", "skillOffset": 0 if tier == 1 else TIER_SKILL_OFFSET[tier]} for tier in (1, 2, 3)],
        "nationPackVersion": NATION_PACK_VERSION,
        "nationPackId": NATION_PACK_ID,
        "nationPackFileSha256": hash_bytes(nation_bytes),
        "nationPackCanonicalSha256": hash_bytes(canonical_bytes(nation_pack)),
        "nationPackByteLength": len(nation_bytes),
        "homePlayersPerClub": HOME_PLAYERS_PER_CLUB,
        "foreignPlayersPerClub": FOREIGN_PLAYERS_PER_CLUB,
        "playersPerNation": 60,
    }
    vectors = {"randomVersion": "SHA256_COUNTER_V1", "generatorVersion": VERSION, "seed": SEED, "vectors": []}
    for player in ("p161", "p240", "p321", "p480"):
        for stage, ordinal in (("GIVEN_NAME", 0), ("SKILL_DEFENCE", 0), ("SKILL_KEEPING", 2)):
            address = {"seed": SEED, "domain": "WORLD_GENERATION", "entityId": player,
                       "eventOrdinal": ordinal, "stageName": stage, "drawIndex": 0}
            vectors["vectors"].append({"address": address, "expectedUint32": uint32(player, ordinal, stage)})
    return {
        "fictional-tiers-24-01.json": world_bytes,
        "fictional-tiers-24-01.manifest.json": json_bytes(manifest),
        "fictional-nations-08-01.json": nation_bytes,
        "world-generation-vectors-v2.json": json_bytes(vectors),
    }


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--write", action="store_true", help="author new frozen output; explicit only")
    p.add_argument("--check", action="store_true", help="regenerate in memory and compare bytes")
    p.add_argument("--out", type=Path, default=OUT, help="write files to a separate test directory")
    args = p.parse_args()
    if args.write == args.check:
        p.error("select exactly one of --write or --check")
    files = build()
    if args.check:
        for name, data in files.items():
            target = args.out / name
            if target.read_bytes() != data:
                raise SystemExit(f"FAILED deterministic regeneration: {target}")
        print("PASS: four frozen tiered world assets regenerated byte-identically")
    else:
        args.out.mkdir(parents=True, exist_ok=True)
        for name, data in files.items():
            (args.out / name).write_bytes(data)
        print("WROTE: frozen tiered world, manifest, nation pack and independent address reference vectors")
    manifest = json.loads(files["fictional-tiers-24-01.manifest.json"])
    print("WORLD FILE SHA256", manifest["worldFileSha256"])
    print("WORLD CANONICAL SHA256", manifest["worldCanonicalSha256"])
    print("NATION PACK FILE SHA256", manifest["nationPackFileSha256"])
    print("NATION PACK CANONICAL SHA256", manifest["nationPackCanonicalSha256"])


if __name__ == "__main__":
    main()
