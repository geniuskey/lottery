import base64
import json
import unittest
from datetime import date, datetime, timezone
from pathlib import Path

from ga4_traffic import collect, game_slugs, report_request, service_account_info

def report(users, views, **metadata):
    return {
        "metadata": {"timeZone": "Asia/Seoul", **metadata},
        "rows": [{"metricValues": [{"value": str(users)}, {"value": str(views)}]}],
    }


class TrafficTests(unittest.TestCase):
    def test_accepts_json_key_with_bom_or_base64(self):
        account = {"type": "service_account", "client_email": "test@example.com",
                   "private_key": "test-placeholder", "token_uri": "https://oauth2.googleapis.com/token"}
        contents = json.dumps(account)
        encodings = {"json": contents, "bom": "\ufeff" + contents, "base64": base64.b64encode(contents.encode()).decode()}
        for encoding, value in encodings.items():
            with self.subTest(encoding=encoding):
                self.assertEqual(service_account_info(value), account)

    def test_bad_secret_message_does_not_reveal_the_input(self):
        with self.assertRaisesRegex(ValueError, "^GA4_CREDENTIALS_JSON"):
            service_account_info("/path/to/a/key.json")

    def test_uses_portal_cards_and_aggregates_each_game_in_one_report(self):
        games = game_slugs(Path(__file__).resolve().parents[1] / "index.html")
        self.assertIn("pinball", games)
        self.assertNotIn("rps-tournament", games)
        current, former = self.address_filters("pinball")
        self.assertEqual([entry["filter"]["inListFilter"]["values"] for entry in current], [
            ["playpick.euiyun.com"], ["/pinball", "/pinball/", "/pinball/index.html"],
        ])
        self.assertEqual([entry["filter"]["inListFilter"]["values"] for entry in former], [
            ["pages.euiyun.com", "geniuskey.github.io"],
            ["/lottery/pinball", "/lottery/pinball/", "/lottery/pinball/index.html"],
        ])

    def test_site_total_spans_the_domain_and_the_former_address(self):
        current, former = self.address_filters()
        self.assertEqual(len(current), 1)
        self.assertEqual(current[0]["filter"]["inListFilter"]["values"], ["playpick.euiyun.com"])
        self.assertEqual(former[1]["filter"]["stringFilter"]["value"], "^/lottery(/|$)")

    def address_filters(self, game=None):
        groups = report_request(game)["dimensionFilter"]["orGroup"]["expressions"]
        return [group["andGroup"]["expressions"] for group in groups]

    def test_uses_property_timezone_and_independent_site_total(self):
        batches = []
        def fetch(requests):
            batches.append(requests)
            return [report(12, 30)] if len(batches) == 1 else [report(11, 20), {"metadata": {"timeZone": "Asia/Seoul"}}]

        result = collect(["pinball", "bingo"], fetch, datetime(2026, 11, 23, 16, tzinfo=timezone.utc), date(2026, 11, 18))
        self.assertEqual([len(batch) for batch in batches], [1, 2])
        self.assertEqual(batches[0][0]["dateRanges"], [{"startDate": "2026-01-15", "endDate": "today"}])
        self.assertEqual(batches[0][0]["metrics"], [{"name": "totalUsers"}, {"name": "screenPageViews"}])
        self.assertEqual(batches[1][0]["dateRanges"], [{"startDate": "2026-10-24", "endDate": "2026-11-22"}])
        self.assertEqual(batches[1][0]["metrics"], [{"name": "activeUsers"}, {"name": "screenPageViews"}])
        self.assertEqual(result["startDate"], "2026-01-15")
        self.assertEqual(result["endDate"], "2026-11-24")
        self.assertEqual(result["rankingEndDate"], "2026-11-22")
        self.assertEqual(result["site"], {"totalUsers": 12, "pageViews": 30})
        self.assertEqual(result["games"]["pinball"], {"activeUsers": 11, "pageViews": 20})
        self.assertEqual(result["games"]["bingo"], {"activeUsers": 0, "pageViews": 0})

    def test_rejects_incomplete_or_thresholded_reports(self):
        now = datetime(2026, 11, 23, tzinfo=timezone.utc)
        with self.assertRaises(ValueError):
            collect(["pinball", "bingo"], lambda requests: [report(12, 30)], now, date(2026, 10, 1))
        with self.assertRaises(ValueError):
            collect([], lambda requests: [report(12, 30, subjectToThresholding=True)], now)

    def test_first_snapshot_ranks_historical_game_traffic(self):
        requests_seen = []

        def fetch(requests):
            requests_seen.extend(requests)
            return [report(12, 30) for _ in requests]

        snapshot = collect(["pinball"], fetch, datetime(2026, 11, 23, tzinfo=timezone.utc))
        self.assertEqual(snapshot["trackingSince"], "2026-11-24")
        self.assertEqual(snapshot["rankingStartDate"], "2026-10-23")
        self.assertEqual(snapshot["rankingEndDate"], "2026-11-21")
        self.assertEqual(snapshot["games"], {"pinball": {"activeUsers": 12, "pageViews": 30}})
        self.assertEqual(len(requests_seen), 2)

    def test_refuses_to_publish_lossy_totals(self):
        now = datetime(2026, 11, 23, tzinfo=timezone.utc)
        with self.assertRaises(ValueError):
            collect([], lambda requests: [report(12, 30, dataLossFromOtherRow=True)], now)
