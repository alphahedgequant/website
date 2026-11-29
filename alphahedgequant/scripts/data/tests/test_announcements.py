"""Announcements output of ahq_build.py on synthetic rows (made-up subjects and links)."""
import datetime as dt, json, sys, tempfile, unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ahq_build as B  # noqa: E402


class AnnouncementTests(unittest.TestCase):
    def test_build(self):
        now = pd.Timestamp(dt.date.today()) + pd.Timedelta(hours=10)
        rows = [
            dict(symbol="AAA", company="Aaa Ltd", broadcast_at=now, category="Analysts/Institutional Investor Meet/Con. Call Updates",
                 subject="Transcript of earnings call", url="https://nsearchives.nseindia.com/corporate/a.pdf", kind="concall", concall="transcript"),
            dict(symbol="AAA", company="Aaa Ltd", broadcast_at=now - pd.Timedelta(days=1), category="Financial Result Updates",
                 subject="Results", url="https://evil.example/x.pdf", kind="results", concall=None),
            dict(symbol="AAA", company="Aaa Ltd", broadcast_at=now - pd.Timedelta(days=2), category="Copy of Newspaper Publication",
                 subject="Newspaper", url=None, kind="routine", concall=None),
            dict(symbol="AAA", company="Aaa Ltd", broadcast_at=now - pd.DateOffset(years=4), category="Updates",
                 subject="Too old", url=None, kind="other", concall=None),
            dict(symbol="BBB", company="Bbb Ltd", broadcast_at=now - pd.Timedelta(days=3), category="Updates",
                 subject="Something", url=None, kind="made_up_kind", concall=None),
        ]
        with tempfile.TemporaryDirectory() as t:
            t = Path(t); src = t / "ann.parquet"; pd.DataFrame(rows).to_parquet(src)
            meta = {"asOf": dt.date.today().isoformat(), "symbols": {}}
            B.REPORT.update({"errors": [], "warnings": [], "files": [], "unmapped_labels": {}})
            B.build_announcements(src, t, meta)
            a = json.load(open(t / "announcements" / "AAA.json"))
            b = json.load(open(t / "announcements" / "BBB.json"))
            latest = json.load(open(t / "announcements" / "latest.json"))
        self.assertEqual(a["schema"], "ahq.announcements.v1")
        self.assertEqual(a["name"], "Aaa Ltd")
        self.assertEqual([i["s"] for i in a["items"]], ["Transcript of earnings call", "Results", "Newspaper"])  # newest first, >3y dropped
        self.assertEqual(a["items"][0]["c"], "transcript")
        self.assertTrue(a["items"][0]["t"].endswith("+05:30"))
        self.assertEqual(a["items"][0]["u"], "https://nsearchives.nseindia.com/corporate/a.pdf")
        self.assertNotIn("u", a["items"][1])                     # non-NSE link removed
        self.assertEqual(b["items"][0]["k"], "other")            # unknown kind normalised
        self.assertEqual(meta["symbols"]["AAA"]["announcements"]["concalls"], 1)
        self.assertNotIn("Newspaper", [i["s"] for i in latest["items"]])   # routine left out of the market feed
        self.assertEqual({i["sym"] for i in latest["items"]}, {"AAA", "BBB"})


class SubjectTests(unittest.TestCase):
    def test_clean_subject(self):
        self.assertEqual(B.clean_subject("Tata Consultancy Services Limited has informed the Exchange about Transcript"), "Transcript")
        self.assertEqual(B.clean_subject("Abc Ltd has informed the Exchange regarding 'Press Release - new order'"), "Press Release - new order")
        self.assertEqual(B.clean_subject("Xyz Limited has informed the Exchange that the board approved a dividend"), "The board approved a dividend")
        self.assertEqual(B.clean_subject("Plain subject with no prefix"), "Plain subject with no prefix")
        self.assertEqual(B.clean_subject(""), "")
        self.assertEqual(B.clean_subject("Abc Ltd has informed the Exchange regarding 'Press Release - TCS ranked a leader'."), "Press Release - TCS ranked a leader")


if __name__ == "__main__":
    unittest.main()
