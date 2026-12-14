"""Regression checks. Only the isolated page fixture below uses synthetic data."""
import json
from fractions import Fraction
from unittest import TestCase

from scripts.weights.poe2db import APPROVED, CATALOG, estimate, matches, universe, validate, view


class Extractor(TestCase):
    def setUp(self):
        self.table = {"opt": {"ItemClassesCode": "Test", "tags": "alpha"}}
        self.mod = {"side": "prefix", "groups": ["Speed"]}
        self.tier = {"id": "id", "level": 5, "affix": "Foo", "text": "(8-4)% reduced cost\n+3 Speed"}
        self.group = {"slug": "Test", "bases": [{"id": "b", "name": "example", "classId": "Test", "tags": ["alpha"]}],
                      "tiers": {"id": (self.mod, self.tier)}}
        self.raw = {"id": {"spawn_weights": [{"tag": "alpha", "weight": 1}],
                           "implicit_tags": ["speed"]}}
        self.row = {"Name": "Foo", "ModFamilyList": ["Speed"], "Level": "5",
                    "ModGenerationTypeID": "1", "spawn_no": ["alpha"], "fossil_no": ["speed"],
                    "str": "<span>+3</span> Speed<br>(4—8)% reduced cost", "DropChance": "200"}

    def lookup(self, *rows):
        return matches(self.group, self.table, rows, self.raw)

    def test_json_and_text_normalization(self):
        data = dict(self.table, normal=[self.row])
        raw = ("new ModsView(" + json.dumps(data) + ");").encode()
        self.assertEqual(view(raw), (data, [self.row]))
        self.assertEqual(self.lookup(self.row), {"id": 200})

    def test_flags_have_no_mass(self):
        for flag in (0, 1, "0", "1"):
            self.assertEqual(self.lookup(dict(self.row, DropChance=flag)), {})
        for bad in (False, None, "-2", "2.5", "unknown", 200):
            with self.assertRaises(ValueError):
                estimate({"DropChance": bad})

    def test_ambiguous_or_incompatible_rows_fail(self):
        with self.assertRaises(ValueError):
            self.lookup(self.row, self.row)
        for field, replacement in [("str", "+5 Speed"), ("ModGenerationTypeID", "2"),
                                   ("ModFamilyList", ["Other"]), ("Level", "6"),
                                   ("Name", "Bar"), ("spawn_no", ["beta"]), ("fossil_no", [])]:
            with self.assertRaises(ValueError):
                self.lookup({**self.row, field: replacement})
        self.table["opt"]["tags"] = "other"
        with self.assertRaises(ValueError):
            self.lookup(self.row)


class ActiveCatalog(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = json.loads(CATALOG.read_text())
        cls.groups = universe(cls.catalog)
        cls.snapshot = json.loads(APPROVED.read_text())

    def test_every_base_and_version(self):
        validate(self.catalog, self.groups, self.snapshot)
        with self.assertRaises(ValueError):
            validate(self.catalog, self.groups, dict(self.snapshot, build="old"))

    def test_special_crossbow_is_separate(self):
        for base in self.catalog["bases"]:
            if base["classId"] == "Crossbow":
                expected = "Trarthan_Cannon" if "cannon" in base["tags"] else "Crossbows"
                self.assertEqual(self.snapshot["basePools"][base["id"]], expected)

    def test_sceptre_at_level_55_with_minion_prefix_already_present(self):
        weights = self.snapshot["pools"]["Sceptres"]["weights"]
        tiers = self.groups["Sceptres"]["tiers"]
        self.assertEqual(set(tiers) - weights.keys(), {
            "GlobalMinionSpellSkillGemLevelWeaponPrefix" + str(i) for i in range(1, 5)
        })
        pool = {k: weights[k] for k, (mod, tier) in tiers.items()
                if tier["level"] <= 55 and "IncreaseSocketedGemLevel" not in mod["groups"]}
        self.assertEqual((len(pool), sum(pool.values())), (103, 79200))
        spirit = sum(weight * Fraction(max(0, tier["max"] - max(tier["min"], 40) + 1),
                                       tier["max"] - tier["min"] + 1)
                     for k, weight in pool.items()
                     for mod, tier in [tiers[k]] if "LocalIncreasedSpiritPercent" in mod["groups"])
        self.assertEqual(spirit / sum(pool.values()), Fraction(1, 88))
