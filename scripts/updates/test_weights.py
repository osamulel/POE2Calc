import unittest
from scripts.updates.diff import compare_estimates


class TestEstimates(unittest.TestCase):
    def test_pool_key_and_unknowns(self):
        # Teste sintético. O mesmo ID tem pesos diferentes em duas bases.
        def snapshot(base, left, right):
            return dict(build="test", basePools={"base":base},
                        pools={"A":{"weights":left}, "B":{"weights":right}})
        result = compare_estimates(snapshot("A", {"m":100, "n":250}, {"m":300}),
                                   snapshot("B", {"m":100, "p":50}, {"m":450}))
        self.assertEqual(result["bases"]["changed"], {"base":["A","B"]})
        self.assertEqual(result["poolTiers"], {"added":["A/p"],"removed":["A/n"],
                                               "changed":{"B/m":[300,450]}})
