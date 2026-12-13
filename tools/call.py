import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx=await b.new_context(viewport={"width":390,"height":844},permissions=["microphone"])
        pg=await ctx.new_page(); logs=[]
        pg.on("console",lambda m:logs.append(m.text[:200]) if 'ReadPixels' not in m.text else None); pg.on("pageerror",lambda e:logs.append("ERR "+str(e)[:300]))
        await pg.goto("https://probe-production-2872e057.up.railway.app/k/prueba-max-2026?debug&ws"); await pg.wait_for_timeout(2500)
        await pg.check("#c1"); await pg.check("#c2"); await pg.click("#go")
        for i in range(11):
            await pg.wait_for_timeout(1500)
            print(i, repr(await pg.inner_text("#status")), '|', (await pg.inner_text("pre")).replace("\n"," ~ ")[:330])
        try: await pg.click("#stop", timeout=2000)
        except Exception as e: print("nostop")
        await pg.wait_for_timeout(1500)
        print("LOGS", logs[:12]); await b.close()
asyncio.run(main())
