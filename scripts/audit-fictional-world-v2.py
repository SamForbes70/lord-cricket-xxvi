#!/usr/bin/env python3
"""Independent stdlib audit of the three-tier world and its nation pack; no TS production imports.

Plan step 5, stage 2 (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md, section 4.3). Checks fictional-tiers-24-01
and fictional-nations-08-01: counts, squad rules, every player in exactly one squad, the eight carried clubs and 160
carried players identical to fictional-eight-01, initial tiers, every player with exactly one nation, three clubs a
nation (one in each starting tier), 14 home and 6 foreign players a club, 60 players a nation, the real-name check
against the recorded list (packages/data/worlds/real-name-check-list.json), hashes and byte-identical regeneration.

    python3 scripts/audit-fictional-world-v2.py [--output result.json]
"""
import argparse
import hashlib
import json
import pathlib
import re
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
DIR = ROOT / 'packages/data/worlds'
SKILLS = {'defence', 'timing', 'power', 'rotation', 'vsPace', 'vsSpin', 'control', 'movement', 'variation', 'stamina', 'catching', 'groundFielding', 'throwing', 'keeping'}
FORMATS = {'T20', 'ODI', 'RED_BALL'}
STYLES = {'FAST', 'MEDIUM', 'OFF_SPIN', 'LEG_SPIN', 'SLOW_LEFT_ARM', 'LEFT_ARM_WRIST'}
PACK_ID = 'fictional-tiers-24-01'
NATION_PACK_ID = 'fictional-nations-08-01'
# Independent copy of the pinned eight-team file hash (packages/data/src/world-pins.ts).
EIGHT_TEAM_FILE_SHA256 = '0136173903ba42a199c84a17407cf711c2caf1b57c52472abb52e9be7a6d8257'


def parse_strict(data):
    def reject_pairs(pairs):
        out = {}
        for key, val in pairs:
            if key in out: raise ValueError('duplicate JSON key: ' + key)
            out[key] = val
        return out
    return json.loads(data, object_pairs_hook=reject_pairs)


def canonical(obj):
    return json.dumps(obj, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode('utf8')


def sha(b): return hashlib.sha256(b).hexdigest()


def normalise(name):
    return ' '.join(re.sub(r'[^a-z0-9]+', ' ', name.lower()).split())


def contains_words(haystack, needle):
    return f' {needle} ' in f' {haystack} '


def name_clashes(generated, real_names):
    """Whole-word sequence either way, after normalisation (the list's matchRule)."""
    g = normalise(generated)
    return sorted({r for r in real_names if (n := normalise(r)) and (contains_words(g, n) or contains_words(n, g))})


def audit():
    raw = (DIR / f'{PACK_ID}.json').read_bytes()
    nation_raw = (DIR / f'{NATION_PACK_ID}.json').read_bytes()
    eight_raw = (DIR / 'fictional-eight-01.json').read_bytes()
    world = parse_strict(raw)
    nation_pack = parse_strict(nation_raw)
    eight = parse_strict(eight_raw)
    manifest = parse_strict((DIR / f'{PACK_ID}.manifest.json').read_bytes())
    vectors = parse_strict((DIR / 'world-generation-vectors-v2.json').read_bytes())
    real = parse_strict((DIR / 'real-name-check-list.json').read_bytes())
    errors = []

    def check(cond, msg):
        if not cond: errors.append(msg)

    # Hashes and provenance.
    check(len(raw) == manifest['worldByteLength'] and sha(raw) == manifest['worldFileSha256'], 'world file hash/length mismatch')
    check(sha(canonical(world)) == manifest['worldCanonicalSha256'], 'world canonical hash mismatch')
    check(len(nation_raw) == manifest['nationPackByteLength'] and sha(nation_raw) == manifest['nationPackFileSha256'], 'nation pack file hash/length mismatch')
    check(sha(canonical(nation_pack)) == manifest['nationPackCanonicalSha256'], 'nation pack canonical hash mismatch')
    genraw = (ROOT / 'scripts/generate-fictional-world-v2.py').read_bytes()
    check(sha(genraw) == manifest['generatorSourceSha256'], 'generator source mismatch')
    check(manifest['worldGeneratorVersion'] == 'LC_FICTIONAL_WORLD_GENERATOR_V2', 'generator version')
    source = {'generatorVersion': manifest['worldGeneratorVersion'], 'seed': manifest['worldSeed'], 'generatorSourceSha256': manifest['generatorSourceSha256']}
    provenance_hash = sha(canonical(source))
    check(provenance_hash == manifest['provenanceSourceSha256'], 'provenance source hash mismatch')
    check(sha(eight_raw) == EIGHT_TEAM_FILE_SHA256 and manifest['sourceWorldFileSha256'] == EIGHT_TEAM_FILE_SHA256, 'eight-team source pack drifted')
    check(world['packId'] == PACK_ID == manifest['worldPackId'] and world['schemaVersion'] == '1.0.0' == manifest['schemaVersion'], 'pack id/schema')

    # Counts and ids.
    players, teams, grounds = world['players'], world['teams'], world['grounds']
    check((len(players), len(teams), len(grounds)) == (480, 24, 24), 'world must be 480/24/24')
    ids = [p['playerId'] for p in players]
    check(ids == [f'p{i:03d}' for i in range(1, 481)], 'player IDs invalid')
    team_ids = [t['teamId'] for t in teams]
    check(team_ids == [f'team-{i:02d}' for i in range(1, 25)] == manifest['teamIds'], 'team ID convention invalid')
    check([g['groundId'] for g in grounds] == [f'ground-{i:02d}' for i in range(1, 25)] == manifest['groundIds'], 'ground ID convention invalid')
    check(manifest['homeGroundIds'] == {f'team-{i:02d}': f'ground-{i:02d}' for i in range(1, 25)}, 'home ground mapping invalid')
    check(len({p['name'] for p in players}) == 480, 'duplicate synthetic player name')
    check(len({t['name'] for t in teams}) == 24 and len({g['name'] for g in grounds}) == 24, 'duplicate club or ground name')
    check(world['rulesIds'] == manifest['rulesIds'] == ['LC_T20_01', 'LC_ODI_01', 'LC_RED5_01'], 'rules mismatch')

    # Carried clubs, players and grounds: identical content to fictional-eight-01.
    check(json.dumps(players[:160]) == json.dumps(eight['players']), 'carried players differ from fictional-eight-01')
    check(json.dumps(teams[:8]) == json.dumps(eight['teams']), 'carried clubs differ from fictional-eight-01')
    check(json.dumps(grounds[:8]) == json.dumps(eight['grounds']), 'carried grounds differ from fictional-eight-01')
    check(manifest['carriedTeamIds'] == [f'team-{i:02d}' for i in range(1, 9)], 'carried team ids')

    # Initial tiers.
    tiers = manifest['initialTiers']
    check([t['tierId'] for t in tiers] == ['tier-1', 'tier-2', 'tier-3'] and [t['tierNumber'] for t in tiers] == [1, 2, 3], 'tier ids')
    check([t['teamIds'] for t in tiers] == [team_ids[0:8], team_ids[8:16], team_ids[16:24]], 'initial tiers must be team-01..08, 09..16, 17..24')
    offsets = [o['skillOffset'] for o in manifest['tierSkillOffsets']]
    check(offsets[0] == 0 and 0 <= offsets[1] <= offsets[2], 'tier skill offsets must be 0 then non-decreasing')

    # Squads.
    lookup = {p['playerId']: p for p in players}
    assigned = []
    for t in teams:
        squad = t['squadIds']; assigned += squad
        check(len(squad) == 20 and len(set(squad)) == 20, f'{t["teamId"]}: squad size/duplicates')
        check(all(p in lookup for p in squad), f'{t["teamId"]}: missing reference')
        if not all(p in lookup for p in squad): continue
        members = [lookup[x] for x in squad]
        check(sum(p['role'] == 'KEEPER' for p in members) >= 2, f'{t["teamId"]}: keeper count')
        eligible = [p for p in members if p['role'] in ('BOWLER', 'ALLROUNDER') and p['bowlingStyle'] is not None]
        check(len(eligible) >= 6, f'{t["teamId"]}: bowling-capable count')
        check(len({p['role'] for p in members}) >= 3, f'{t["teamId"]}: role variety')
        check({p['batHand'] for p in members} == {'R', 'L'} and {p['bowlHand'] for p in eligible} == {'R', 'L'}, f'{t["teamId"]}: handedness')
        check(len(t['colours']) == 2 and all(re.fullmatch(r'#[0-9A-F]{6}', c) for c in t['colours']), f'{t["teamId"]}: colours')
    check(len(assigned) == 480 and len(set(assigned)) == 480 and set(assigned) == set(ids), 'world: shared or unassigned player')
    for index, p in enumerate(players):
        pid = p['playerId']
        check(set(p['skills']) == FORMATS and set(p['exposureBalls']) == FORMATS, f'{pid}: format missing')
        for label, skill in p['skills'].items():
            check(set(skill) == SKILLS and all(type(v) == int and 10 <= v <= 90 for v in skill.values()), f'{pid}/{label}: bad ratings')
        check(p['variations'] == ['stock'], f'{pid}: variations invalid')
        check(p['bowlingStyle'] is None or p['bowlingStyle'] in STYLES, f'{pid}: style invalid')
        check(len(p['shotSectorWeights']) == 8 and all(type(v) == int and v >= 0 for v in p['shotSectorWeights']), f'{pid}: sector invalid')
        expected_source = ('fictional-eight-01', eight['players'][0]['provenance']['sourceHash']) if index < 160 else (PACK_ID, provenance_hash)
        check(p['provenance'] == {'kind': 'FICTIONAL', 'sourceId': expected_source[0], 'sourceHash': expected_source[1], 'confidenceBp': 3000}, f'{pid}: provenance invalid')
        check(p['exposureBalls'] == {'T20': 0, 'ODI': 0, 'RED_BALL': 0}, f'{pid}: exposure must be synthetic zero')
    for g in grounds:
        check(len(g['sectorRadiiCm']) == 8 and all(type(n) == int and n > 0 for n in g['sectorRadiiCm']), f'{g["groundId"]}: radius invalid')
        check(0 <= g['outfieldSpeedBp'] <= 10000, f'{g["groundId"]}: speed invalid')

    # Nation pack.
    check(nation_pack['nationPackVersion'] == 'LC_NATION_PACK_V1' and nation_pack['nationPackId'] == NATION_PACK_ID == manifest['nationPackId'], 'nation pack version/id')
    check(nation_pack['worldPackId'] == PACK_ID and nation_pack['worldCanonicalSha256'] == manifest['worldCanonicalSha256'], 'nation pack not bound to the world by hash')
    nations = nation_pack['nations']
    nation_ids = [n['nationId'] for n in nations]
    check(nation_ids == [f'nation-{i:02d}' for i in range(1, 9)], 'nation ids')
    check(len({n['name'] for n in nations}) == 8, 'duplicate nation name')
    home = nation_pack['clubHomeNation']
    check(list(home) == team_ids and set(home.values()) <= set(nation_ids), 'club home nation keys')
    for nid in nation_ids:
        clubs = [t for t, n in home.items() if n == nid]
        check(len(clubs) == 3 and sorted(next(i for i, tier in enumerate(tiers) if c in tier['teamIds']) for c in clubs) == [0, 1, 2], f'{nid}: three clubs, one in each starting tier')
    nationality = nation_pack['nationality']
    check(list(nationality) == ids and set(nationality.values()) <= set(nation_ids), 'every player must have exactly one nation')
    for t in teams:
        squad_nations = [nationality.get(pid) for pid in t['squadIds']]
        homes = sum(n == home[t['teamId']] for n in squad_nations)
        foreign = [n for n in squad_nations if n != home[t['teamId']]]
        check(homes == manifest['homePlayersPerClub'] == 14, f'{t["teamId"]}: home players')
        check(len(foreign) == manifest['foreignPlayersPerClub'] == 6 and len(set(foreign)) == 6, f'{t["teamId"]}: six foreign players from six different nations')
    for nid in nation_ids:
        pool = [lookup[pid] for pid, n in nationality.items() if n == nid]
        check(len(pool) == manifest['playersPerNation'] == 60, f'{nid}: 60 players')
        check(sum(p['role'] == 'KEEPER' for p in pool) >= 2 and sum(p['role'] in ('BOWLER', 'ALLROUNDER') and p['bowlingStyle'] is not None for p in pool) >= 6, f'{nid}: squad of 13 needs two keepers and six bowling-capable players')
    for n in nations:
        check(len(n['colours']) == 2 and all(re.fullmatch(r'#[0-9A-F]{6}', c) for c in n['colours']), f'{n["nationId"]}: colours')

    # The real-name check.
    real_names = [name for key in ('nations', 'nationalTeams', 'firstClassTeams', 'professionalT20Teams') for name in real[key]]
    checked = ([('nation', n['name']) for n in nations] + [('club', t['name']) for t in teams] + [('ground', g['name']) for g in grounds]
               + [('player', p['name']) for p in players])
    clashes = [{'kind': kind, 'name': name, 'matches': m} for kind, name in checked if (m := name_clashes(name, real_names))]
    check(not clashes, 'real-name clashes: ' + json.dumps(clashes))

    # Address vectors and regeneration.
    for vector in vectors['vectors']:
        a = vector['address']
        check(a['domain'] == 'WORLD_GENERATION' and a['seed'] == manifest['worldSeed'], 'wrong random domain/seed')
        payload = [a[k] for k in ('seed', 'domain', 'entityId', 'eventOrdinal', 'stageName', 'drawIndex')]
        actual = int.from_bytes(hashlib.sha256(json.dumps(payload, separators=(',', ':')).encode()).digest()[:4], 'big')
        check(actual == vector['expectedUint32'], 'random reference vector mismatched')
    regeneration = subprocess.run(['python3', str(ROOT / 'scripts/generate-fictional-world-v2.py'), '--check'], capture_output=True, text=True)
    check(regeneration.returncode == 0, 'offline tiered world regeneration not byte-identical: ' + regeneration.stderr + regeneration.stdout)
    return {'status': 'PASS' if not errors else 'FAIL', 'errors': errors,
            'counts': {'players': len(players), 'teams': len(teams), 'grounds': len(grounds), 'nations': len(nations), 'assignedPlayers': len(assigned),
                       'carriedPlayers': 160, 'carriedTeams': 8, 'independentAddressVectors': len(vectors['vectors'])},
            'nameCheck': {'listVersion': real['listVersion'], 'realNames': len(real_names), 'namesChecked': len(checked), 'clashes': len(clashes)},
            'hashes': {'worldFile': sha(raw), 'worldCanonical': sha(canonical(world)), 'nationPackFile': sha(nation_raw),
                       'nationPackCanonical': sha(canonical(nation_pack)), 'generatorSource': sha(genraw)},
            'deterministicRegenerationPassed': regeneration.returncode == 0}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=pathlib.Path)
    args = parser.parse_args()
    result = audit()
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(result, indent=2))
    if result['status'] != 'PASS': raise SystemExit(1)
