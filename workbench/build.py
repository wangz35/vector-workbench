"""Bundle the offline analysis page from the precomputed gun models."""
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
GUNS = HERE / 'guns'
OUTPUT = ROOT / '改枪分析台.html'


def bundle():
    guns = [json.loads(p.read_text(encoding='utf-8-sig')) for p in sorted(GUNS.glob('*.json'))]
    assert guns and len(set(g['id'] for g in guns)) == len(guns)
    guns.sort(key=lambda g:{'as-val':0,'thompson':1,'k416':2,'svch':3,'tenglong':4,'mk47':5,'mk47-aozhan':6,'k437':7}.get(g['id'],8))
    page = (HERE / 'index.html').read_text(encoding='utf-8')
    for name in ('style.css','asval.svg','thompson.svg','k416.svg','svch.svg','tenglong.svg','mk47.svg','k437.svg','engine.js','app.js'):
        page = page.replace('<!--'+name+'-->', (HERE/name).read_text(encoding='utf-8'))
    page = page.replace('<!--guns-->',json.dumps(guns,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c'))
    OUTPUT.write_text(page, encoding='utf-8')
    print(OUTPUT.name, len(guns), 'models,',OUTPUT.stat().st_size, 'bytes')


if __name__ == '__main__':
    bundle()
