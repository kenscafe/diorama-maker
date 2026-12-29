"""data.json + core.js + scene.js + run.js を1つのHTMLにまとめる。
使い方: python3 build.py <作業フォルダ> [出力先=作業フォルダ/dist/index.html]"""
import sys,json,html,pathlib
d=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]) if len(sys.argv)>2 else d/'dist/index.html'
data=json.loads((d/'data.json').read_text('utf-8'));r=lambda n:(d/n).read_text('utf-8')
app="{\nconst DATA="+json.dumps({k:v for k,v in data.items() if k not in('title','credit')},ensure_ascii=False,separators=(',',':'))+";\n"+r('core.js')+"\n{\n"+r('scene.js')+"\n}\n"+r('run.js')+"\n}"
# credit には地図の出典リンクなどのHTMLを書ける(自分で書いた文字だけを入れる)
page=r('template.html').replace('__TITLE__',html.escape(data['title'])).replace('__CREDIT__',data.get('credit','')).replace('/*APP*/',app.replace('</script','<\\/script'))
out.parent.mkdir(parents=True,exist_ok=True);out.write_text(page,'utf-8');print(out,len(page.encode())//1024,'KB')
