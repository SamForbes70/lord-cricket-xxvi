#!/usr/bin/env python3
"""OFFLINE ONLY: writes packages/data/worlds/real-nations-08-01.json (owner decisions 274 and 275; docs/pavilion/step13/REAL_NATIONS.md).

    python3 scripts/names/real-nations-pack.py [--register <a cricket people register, CSV with name and unique_name>] [--write]

A starting player's nation is read from the country the third name layer marks for them, and from their club's competition where
it marks none. Nothing is looked up or guessed for anyone by name. With --register, every invented name is checked against the
register: no family name here may be held there by anyone with the same first initial. The register is never committed.
"""
import csv
import hashlib
import json
import re
import sys
from collections import Counter

WORLDS = "packages/data/worlds/"
OUT = WORLDS + "real-nations-08-01.json"
SOURCE = {"published": "2026-05-05", "url": "https://www.icc-cricket.com/media-releases/india-and-australia-retain-top-positions-in-men-s-and-women-s-t20i-team-rankings-after-annual-update"}
# In the order of the ranking. Code in the layer, name, two plain colours, emblem, starting points, home level, venues on existing grounds.
NATIONS = [
    ("IND", "India", ("#1F5FBF", "#F28C28"), "FEATHER", 1105, 67, []),
    ("ENG", "England", ("#16335F", "#D8404A"), "OAK", 1075, 66, [("London", 1), ("Manchester", 4), ("Birmingham", 7)]),
    ("AUS", "Australia", ("#F2C230", "#1E5B3A"), "SUN", 1045, 67, []),
    ("NZ", "New Zealand", ("#1B1F24", "#9FC3CF"), "WAVE", 1015, 65, [("Auckland", 2), ("Wellington", 5), ("Christchurch", 8)]),
    ("SA", "South Africa", ("#12714B", "#F4B41A"), "BAOBAB", 985, 63, [("Cape Town", 3), ("Durban", 6), ("Johannesburg", 17)]),
    ("PAK", "Pakistan", ("#2C9C68", "#F4F7F2"), "PEAK", 955, 65, [("Karachi", 9), ("Lahore", 11), ("Rawalpindi", 13)]),
    ("WI", "West Indies", ("#7A1F35", "#E8B04A"), "SHELL", 925, 60, [("Bridgetown", 18), ("Kingston", 20), ("Port of Spain", 22)]),
    ("BAN", "Bangladesh", ("#0F6E63", "#E4572E"), "BOAT", 895, 61, [("Dhaka", 10), ("Chattogram", 12), ("Sylhet", 15)]),
]
# The owner's 22 stars, guests and named cricketers, best first, shared among the eight (owner item 446). Equal ability: in any order.
FEATURED = [
    ("paul-bracewell", "IND"), ("alex-forbes", "ENG"), ("julian-penwright", "NZ"), ("wade-taylor", "SA"), ("sam-forbes", "WI"), ("lachlan-stuart", "BAN"),
    ("craze-parnham", "PAK"), ("mark-bryn", "AUS"), ("drew-yodel", "IND"), ("neil-newton", "ENG"), ("john-elias", "PAK"),
    ("gene-pahiry", "BAN"), ("stan-mcdougal", "SA"), ("jimmy-temple", "ENG"), ("scott-headbutt", "IND"), ("andrew-yoland", "AUS"),
    ("regenald-kemp", "ENG"), ("chris-thommo", "WI"), ("tone-baley", "BAN"), ("bobby-dazzler", "SA"), ("callum-haggis", "IND"), ("richard-atkins", "ENG"),
]
OUTSIDE = {"AFG": "Afghanistan", "SL": "Sri Lanka"}
# The country of each competition's clubs: what a player with no country mark is taken to be.
CLUB_COUNTRY = {"Big Bash League": "AUS", "Sheffield Shield": "AUS", "Men's Second XI": "AUS", "Cricket Southern Bayside": "AUS", "Indian Premier League": "IND"}
UNMARKED = {("Big Bash League", "Captain"): "BBL_CAPTAIN", ("Big Bash League", "Replacement"): "BBL_REPLACEMENT", ("Indian Premier League", "Captain"): "IPL_CAPTAIN"}
NAMES = {
    "IND": ("Aarit Abhijeet Amogh Anshuman Atharva Balram Chirag Daksh Deepesh Gautam Hemant Ishwar Jaideep Kaushal Lokesh Madhav Milind Nakul Parth Raghav Rajat Sameer Siddhant Tejas Utkarsh Varad Vedant Viraj Yash Yatin",
            "Borkar Chandorkar Deodhar Dhanorkar Doraiswamy Gajendragadkar Gavande Halbe Jambhekar Joglekar Kalyankar Karkhanis Ketkar Khedekar Kirtane Kotwal Lavate Madgulkar Mahishi Moghe Mungekar Nandurkar Padhye Phadke Sahasrabuddhe Samant Tamhankar Thatte"),
    "ENG": ("Alfie Arthur Barnaby Callum Charlie Dominic Edmund Felix Freddie George Gregory Harry Henry Hugo Jack Jamie Jonty Laurie Luke Miles Nicholas Ollie Patrick Ralph Rupert Simon Tobias Toby Wilfred William",
            "Allardyce Applegarth Barraclough Blacklock Bramwell Brocklebank Cattermole Clitheroe Coltman Copperthwaite Cottingley Dunnington Entwistle Fanshawe Featherstone Garside Gathercole Haddock Hallworth Harbottle Heptonstall Hollingworth Kettlewell Lightowler Loxley Micklethwaite Ollerenshaw Oglethorpe Pickersgill Postlethwaite Ramsdale Shuttleworth Smallwood Thistlethwaite Threadgold Umpleby Wigglesworth Winterbottom Wolstenholme Yarborough"),
    "AUS": ("Archer Baxter Bodie Brock Clancy Darby Dusty Eamon Ewan Gus Hayden Jaxon Jed Kai Kip Lenny Mack Nate Ned Otis Paddy Rafe Rusty Sonny Tully Ty Vince Wes Will Zeke",
            "Ballantyne Billinghurst Castlereagh Cobbledick Cowdroy Dunleavy Eastaughffe Farnsworth Frewville Goodchild Hargrave Honeychurch Jellicoe Kingscote Larkspur Macquarrie Millthorpe Nettleton Pemberley Quilter Redfearn Ringwood Shearwater Silverton Stonehaven Thistlewood Tullamore Underhill Whitcombe Woolcott Wyndham Yarrow"),
    "NZ": ("Aaron Ants Baxter Blair Brodie Callum Cam Craig Dane Dion Ethan Fergus Gareth Hamish Hemi Isaac Jarred Josh Keegan Logan Mana Matiu Nikau Regan Rewi Ross Shane Tama Tane Wiremu",
           "Abernethy Aitkenhead Balfour Bannockburn Brightwater Burnside Cargill Corstorphine Dalhousie Dunollie Elphinstone Fairlie Farquharson Galbraithe Glenorchy Kaihanga Karetu Kirkwell Macandrew Mangakahia Ngarimu Parata Pohatu Rangihuna Rewiti Strathmore Takarangi Tamahori Tautari Tipene Waretini Wetere Winterslow Wairau"),
    "SA": ("Andile Bongani Christo Danie Deon Divan Ettienne Francois Gerhard Gideon Hannes Jaco Johan Juan Kobus Lwazi Marnus Mandla Nico Petrus Pieter Riaan Ruan Sibusiso Siyanda Stefan Thabo Themba Werner Zander",
           "Breytenbach Buthelezi Geldenhuys Greyling Hattingh Koekemoer Langenhoven Lombaard Makhathini Ndebele Ngcobo Oberholzer Redelinghuys Scheepers Schoonraad Sithole Wolmarans Zwane Zietsman Zungu"),
    "PAK": ("Adeel Arsalan Asim Bilawal Danish Ehsan Fahad Farhan Ghulam Hamza Haris Hassaan Irfan Jawad Kamran Khurram Mubashir Nabeel Nadeem Obaid Qasim Rehan Rizwan Saad Salman Shahzad Sohaib Taimur Waleed Zeeshan",
            "Achakzai Bugti Chandio Dahri Daudpota Daultana Gabol Gardezi Ghumman Jatoi Junejo Kakar Kasuri Khakwani Khoso Khuhro Leghari Magsi Mahsud Mamdot Marwat Mengal Mirani Orakzai Palijo Qazalbash Rind Sanjrani Soomro Talpur Tareen Tiwana Wattoo Yousafzai"),
    "WI": ("Alric Andre Brandon Carlton Curtis Dario Delroy Denzil Dwight Everton Garvin Jabari Jamal Javon Jevaughn Kadeem Kelvin Kemar Keron Kimani Lennox Malik Marlon Nicholas Omari Rovelle Shaquan Tevin Tyrell Winston",
           "Abbensetts Antrobus Augustin Ballah Beckles Benskin Bispham Blenman Boatswain Cudjoe Dellimore Devonish Hinkson Hippolyte Inniss Laborde Lashington McClean Pantin Phipps Quashie Regis Skeete Trotman Yearwood Zephirin"),
    "BAN": ("Abir Adnan Anik Arafat Ashik Bappi Emon Faisal Farid Hasib Imran Jahid Jubayer Kawsar Mahbub Masud Mehrab Mithun Nafis Nahid Nayeem Niloy Rafiq Rakib Sabbir Sajid Shahin Tanvir Tuhin Zahir",
            "Akanda Badsha Bepari Biswas Dafadar Dewan Fakir Farazi Haldar Howlader Joarder Kabiraj Khandaker Khondoker Laskar Matubbar Miazi Molla Munshi Patwary Pramanik Sarder Shikder Sikder Talukder Tarafder"),
}


def read(name):
    with open(WORLDS + name, encoding="utf-8") as f:
        return json.load(f)


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def plain(text):
    return " ".join(re.sub(r"[^a-z0-9]+", " ", text.lower()).split())


def check_names(layer, register):
    everyone = [f"{g} {f}" for given, family in NAMES.values() for f in family.split() for g in given.split()]
    assert len(set(map(str.lower, everyone))) == len(everyone), "one name in two nations"
    shown = {plain(p["name"]) for p in layer["players"]}
    created = {f.lower() for g in layer["createdNames"] for f in g["family"]}
    families = {f.lower() for _, family in NAMES.values() for f in family.split()}
    assert not families & created and not families & {n.split()[-1] for n in shown}, "a family name the layer uses"
    listed = [plain(n) for key in ("nations", "nationalTeams", "firstClassTeams", "professionalT20Teams") for n in read("real-name-check-list.json")[key]]
    assert not [(a, b) for a in map(plain, everyone) for b in listed if f" {b} " in f" {a} " or f" {a} " in f" {b} "], "a listed name"
    if not register:
        return "NOT RUN (no register given)"
    initials = {}
    with open(register, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            for key in ("name", "unique_name"):
                words = plain(re.sub(r"\(.*\)", "", row[key])).split()
                initials.setdefault(words[-1], set()).add(words[0][0])
    held = [(g, f) for given, family in NAMES.values() for f in family.split() for g in given.split() if g[0].lower() in initials.get(f.lower(), ())]
    assert not held, f"held in the register: {held[:5]}"
    return f"PASS, {len(everyone)} names, none held in the register"


def main():
    layer, world_hash = read("australian-indian-names-24-03.json"), read("fictional-tiers-24-01.manifest.json")["worldCanonicalSha256"]
    ids = {code: f"nation-{i + 1:02d}" for i, (code, *_rest) in enumerate(NATIONS)}
    nationality, outside, unmarked = {}, {}, {}
    for p in layer["players"]:
        mark = re.search(r"\b(AFG|AUS|BAN|ENG|NZ|PAK|SA|SL|WI)\b", p["contractStatus"])
        assert mark or "Overseas" not in p["contractStatus"], p["contractStatus"]
        code = mark.group(1) if mark else CLUB_COUNTRY[p["competition"]]
        if code in OUTSIDE:
            outside[p["playerId"]] = OUTSIDE[code]
        else:
            nationality[p["playerId"]] = ids[code]
        if rule := UNMARKED.get((p["competition"], p["contractStatus"])):
            unmarked[p["playerId"]] = rule
    counts = Counter(nationality.values())
    home = {c["teamId"]: ids[CLUB_COUNTRY[c["competition"]]] for c in layer["clubs"]}
    hosts = {"AUS": "Big Bash League", "IND": "Indian Premier League"}
    nations = [{
        "nationId": ids[code], "name": name, "colours": list(colours), "emblem": emblem, "startingPoints": points, "startingClubPlayers": counts[ids[code]], "homeLevel": level,
        "hostClubTeamIds": [c["teamId"] for c in layer["clubs"] if c["competition"] == hosts.get(code)],
        "venues": [{"groundId": f"venue-{ids[code]}-{i + 1}", "name": city, "basedOnGroundId": f"ground-{ground:02d}"} for i, (city, ground) in enumerate(venues)],
        "given": NAMES[code][0].split(), "family": NAMES[code][1].split(),
    } for code, name, colours, emblem, points, level, venues in NATIONS]
    pack = {
        "nationPackVersion": "LC_NATION_PACK_V2", "nationPackId": "real-nations-08-01", "worldPackId": "fictional-tiers-24-01", "worldCanonicalSha256": world_hash,
        "nameLayerCanonicalSha256": hashlib.sha256(canonical(layer)).hexdigest(), "rankingSource": SOURCE, "nations": nations,
        "clubHomeNation": home, "nationality": nationality, "outside": outside, "unmarked": unmarked,
        "featuredNationality": {name: ids[code] for name, code in FEATURED},
    }
    print("names:", check_names(layer, sys.argv[sys.argv.index("--register") + 1] if "--register" in sys.argv else None))
    data = (json.dumps(pack, ensure_ascii=False, separators=(",", ":")) + "\n").encode()
    print({n["name"]: n["startingClubPlayers"] for n in nations}, "outside", Counter(outside.values()), "unmarked", Counter(unmarked.values()))
    print("file", hashlib.sha256(data).hexdigest(), "canonical", hashlib.sha256(canonical(pack)).hexdigest(), "bytes", len(data))
    if "--write" in sys.argv:
        with open(OUT, "wb") as f:
            f.write(data)


main()
