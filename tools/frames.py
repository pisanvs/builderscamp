import asyncio,sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else "http://localhost:3997/"
TS=[-1,.5,.8,1.1,1.4,1.7,2.0,2.2,2.4,2.6,2.8,3.0,3.2,3.9]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg=await b.new_page(viewport={"width":390,"height":844},device_scale_factor=1); logs=[]
        pg.on("pageerror",lambda e:logs.append("ERR "+str(e)[:200])); pg.on("console",lambda m: logs.append(m.text[:150]) if m.type=="error" else None)
        await pg.goto(URL); await pg.wait_for_timeout(3500)
        for i,t in enumerate(TS):
            await pg.evaluate("""t=>{ if(t>=0){document.body.classList.add('found'); document.getElementById('who').textContent='Tomás,';}
              if(t>=3.1){document.body.classList.add('named'); window.__look||(window.__look=1);} window.bcDoor.seek(t); }""",t)
            await pg.wait_for_timeout(700 if t in(.5,3.2) else 250); await pg.screenshot(path=f"fr{i:02d}.png")
        print(logs[:5]); await b.close()
asyncio.run(main())
