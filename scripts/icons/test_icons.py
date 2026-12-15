"""Exercise the importer with generated fixtures in an isolated directory."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from PIL import Image
import import_icons as icons
import remote


class Icons(unittest.TestCase):
    def test_gem_pages(self):
        links = list(remote.gem_links('''
            <a href="/us/Snipers_Mark">Sniper&#39;s Mark</a>
            <a href="Liquid_Despair">Despair</a>
            <a href="Despair">Despair</a>
            <a href="../Despair">Despair</a>
            <a href="https://example.org/Despair">Despair</a>'''))
        self.assertEqual(links, [("Sniper's Mark", 'Snipers_Mark'), ('Despair', 'Despair')])
        root = icons.ROOT
        pin = json.loads((root / 'scripts/icons/remote.json').read_bytes())
        manifest = json.loads((root / 'data/normalized/icons.json').read_bytes())
        pages = json.loads((root / 'data/normalized/gem-pages.json').read_bytes())
        self.assertEqual(pages, {k: pin[k] for k in ('patch', 'build', 'gemPages')})
        self.assertNotIn('gemPages', json.loads((root / 'apps/web/lib/icons.json').read_bytes()))
        refs = remote.resolve(pin, manifest['meta'], manifest['items'])
        gems = {k for k, row in manifest['items'].items() if row['classId'] in remote.GEM_CLASSES}
        self.assertEqual(set(pin['gemPages']), gems - refs.keys())
        key = 'Metadata/Items/Gems/SkillGemLeapSlam'
        self.assertEqual(pin['gemPages'][key]['page'], 'Leap_Slam')
        for invalid in ({'page': '../Leap_Slam'}, {'art': 'Art/2DArt/SkillIcons/LeapSlam.dds'}):
            bad = pin | {'gemPages': {key: pin['gemPages'][key] | invalid}}
            with self.assertRaises(ValueError):
                remote.resolve(bad, manifest['meta'], manifest['items'])

    def test_public_sources(self):
        root = icons.ROOT
        pin = json.loads((root / 'scripts/icons/remote.json').read_bytes())
        manifest = json.loads((root / 'data/normalized/icons.json').read_bytes())
        result = remote.resolve(pin, manifest['meta'], manifest['items'])
        self.assertEqual(len(result), manifest['total']['official'] + manifest['total']['optional'])
        self.assertEqual(pin['rejected'].keys() & result.keys(), pin['reviewed'].keys())
        for key, review in pin['reviewed'].items():
            self.assertNotEqual(pin['rejected'][key], result[key])
            self.assertTrue(result[key].startswith(remote.CDN))
            self.assertEqual(result[key], review['url'])
            self.assertNotIn(key, remote.resolve(pin | {'reviewed': {}}, manifest['meta'], manifest['items']))
        self.assertEqual(len(pin['sample']), len(remote.SAMPLE))
        for key in pin['sample']:
            self.assertIn(key, result)
        key = 'Metadata/Items/Currency/CurrencyGreaterEssenceAlly'
        self.assertTrue(result[key].startswith(remote.GGG))
        self.assertTrue(result['Metadata/Items/Weapons/OneHandWeapons/Sceptres/FourSceptre1'].endswith('/Sceptre01.webp'))
        for bad_url in ('https://web.poecdn.com.invalid/img.png', result['Metadata/Items/Currency/CurrencyEssenceAlly']):
            pin['official'][key] = bad_url
            with self.assertRaises(ValueError):
                remote.resolve(pin, manifest['meta'], manifest['items'])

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
                self.assertEqual(json.loads((web / 'lib/icons.json').read_bytes())['keys'], {})
                write('approved.json', [valid])
                icons.main()
                argv.append('--check')
                icons.main()
                result = json.loads((web / 'lib/icons.json').read_bytes())
                index = result['keys']
                self.assertEqual(index['A'], index['B'])
                self.assertEqual(len(list(public.iterdir())), 1)
                (public / result['urls'][index['A']]).write_bytes(b'corrupt')
                with self.assertRaises(ValueError):
                    icons.main()


if __name__ == '__main__':
    unittest.main()
