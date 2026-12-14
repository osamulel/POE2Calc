"""Exercise the importer with generated fixtures in an isolated directory."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from PIL import Image
import import_icons as icons


class Icons(unittest.TestCase):
    def test_import(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            web = root / 'web'
            public = web / 'public/items'
            metadata = root / 'raw.json'
            approved = root / 'approved.json'
            bases = [{'id': k, 'name': k, 'classId': 'test'} for k in ['A', 'B']]
            write = lambda path, value: icons.save(root / path, value, False)
            write('raw.json', {k: {'item_class': 'test', 'visual_identity': {
                'id': k, 'dds_file': 'shared.dds'}} for k in ['A', 'B']})
            write('data/current/catalog.json', {'meta': {'patch': 'test', 'build': 'fixture'}, 'bases': bases})
            write('data/reference/sources.json', {'build': 'fixture', 'files': {
                'base_items.json': {'sha256': icons.digest(metadata.read_bytes())}}})
            argv = ['icons', '--metadata', str(metadata), '--approved', str(approved)]
            with patch.multiple(icons, ROOT=root, WEB=web, PUBLIC=public), patch('sys.argv', argv):
                def fixture(width):
                    file = root / f'{width}.png'
                    Image.new('RGB', (width, 8)).save(file)
                    return dict(id='A', variant='A', art='shared.dds', source='fixture', scope='art',
                                permission='test', patch='test', date='2026-12-14', file=file.name,
                                sha256=icons.digest(file.read_bytes()))

                valid = fixture(16)
                for bad in (fixture(1025), valid | {'art': 'wrong'}, valid | {'sha256': 'bad'}):
                    write('approved.json', [bad])
                    with self.assertRaises(ValueError):
                        icons.main()
                write('approved.json', [valid, fixture(32)])
                icons.main()
                self.assertEqual(json.loads((web / 'lib/icons.json').read_bytes()), {})
                write('approved.json', [valid])
                icons.main()
                argv.append('--check')
                icons.main()
                index = json.loads((web / 'lib/icons.json').read_bytes())
                self.assertEqual(index['A'], index['B'])
                self.assertEqual(len(list(public.iterdir())), 1)
                (public / index['A']).write_bytes(b'corrupt')
                with self.assertRaises(ValueError):
                    icons.main()


if __name__ == '__main__':
    unittest.main()
