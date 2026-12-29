import datetime as dt
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

import refresh as r


class RefreshTests(unittest.TestCase):
    def test_county_only_moe_and_suppression(self):
        reader = r.table(b'GEO_ID|e|m\n0400000US01|9|3\n0500000US01001|800|20\n0500000US01003|-666666666|0', '|')
        x = r.observations(reader, 'e', 'm')
        self.assertEqual(x, {'01001': (800, 20), '01003': (None, None)})
        self.assertEqual(r.paired(x, {'01001': (200000, None), '01003': (22, None)}, True),
                         {'01001': [800, 200000, 20, None]})

    def test_common_month_and_fips(self):
        rent = r.table(b'StateCodeFIPS,MunicipalCodeFIPS,2024-02-29,2024-03-31\n9,1,1250,1300')
        value = r.table(b'2024-02-29,2024-01-31')
        date = r.common_month([rent, value])
        self.assertEqual(date, '2024-02-29')
        self.assertEqual(r.observations(rent, date), {'09001': (1250, None)})
        with self.assertRaises(ValueError):
            r.common_month([r.table(b'2024-02-28'), r.table(b'2024-02-28')])

    def test_cached_response(self):
        with TemporaryDirectory() as root, patch.object(r, 'CACHE', Path(root)), patch.object(r, 'urlopen') as get:
            get.return_value.__enter__.return_value.headers = {'ETag': '"abc"'}
            get.return_value.__enter__.return_value.read.return_value = b'data'
            r.download(r.CATALOG)
            get.side_effect = HTTPError(r.CATALOG, 304, '', {}, None)
            self.assertEqual(r.download(r.CATALOG), b'data')
            self.assertEqual(get.call_args.args[0].headers['If-none-match'], '"abc"')

    def test_schedule_noop_and_failure(self):
        with TemporaryDirectory() as root, patch.object(r, 'CACHE', Path(root)), patch.object(r, 'DATA', Path(root)), patch.object(r, 'download') as get:
            path = Path(root) / 'acs.json'
            original = '{"vintage":"2024"}'
            path.write_text(original)
            r.refresh('acs', dt.date(2027, 1, 20))
            get.assert_not_called()
            get.return_value = json.dumps({'dataset': [{'c_dataset': ['acs', 'acs5'], 'c_vintage': 2024}]})
            r.refresh('acs', dt.date(2027, 1, 25))
            r.refresh('acs', dt.date(2027, 1, 26))
            get.assert_called_once()
            get.side_effect = OSError('offline')
            with self.assertRaises(OSError):
                r.refresh('acs', dt.date(2027, 2, 1), True)
            self.assertEqual(path.read_text(), original)

    def test_committed_joins_and_coverage(self):
        for mode in ('market', 'acs'):
            rows = json.loads((r.DATA / (mode + '.json')).read_text())['rows']
            r.validate(rows, mode == 'acs', {})
