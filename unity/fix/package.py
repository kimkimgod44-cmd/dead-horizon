import pathlib,gzip,base64,shutil
base=pathlib.Path(__file__).parent
build=base/'webgl-build'/'Build'
out=base/'deploy'/'unity'; bout=out/'Build'
if out.exists(): shutil.rmtree(out)
bout.mkdir(parents=True)
counts={}
for name in ['webgl-build.data','webgl-build.wasm']:
    raw=(build/name).read_bytes(); gz=gzip.compress(raw,compresslevel=9,mtime=0); b64=base64.b64encode(gz).decode()
    chunks=[b64[i:i+650000] for i in range(0,len(b64),650000)]; counts[name]=len(chunks)
    for i,c in enumerate(chunks): (bout/f'{name}.gz.b64.{i:02d}.txt').write_text(c+'\n')
    print(name,len(raw),len(gz),len(chunks))
for name in ['webgl-build.framework.js','webgl-build.loader.js']:
    shutil.copy2(build/name,bout/name)
html=(base/'index-template.html').read_text().replace('DATA_PARTS',str(counts['webgl-build.data'])).replace('WASM_PARTS',str(counts['webgl-build.wasm']))
(out/'index.html').write_text(html)
# source copy for repo unity/DeadHorizonUnity minimal? Existing repo has different project; update script+bridge there via separate source dir
src=base/'deploy-src'/'unity'/'DeadHorizonUnity'/'Assets'
if (base/'deploy-src').exists(): shutil.rmtree(base/'deploy-src')
(src/'Scripts').mkdir(parents=True); (src/'Plugins'/'WebGL').mkdir(parents=True)
shutil.copy2(base/'DeadHorizonUnity'/'Assets'/'Scripts'/'DeadHorizon.cs',src/'Scripts'/'DeadHorizon.cs')
shutil.copy2(base/'DeadHorizonUnity'/'Assets'/'Plugins'/'WebGL'/'DHBridge.jslib',src/'Plugins'/'WebGL'/'DHBridge.jslib')
print(counts)
