"""Exercise the built wishlist. Run with a local server active at BASE_URL."""
import base64
import json
import io
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urljoin

from PIL import Image
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "qa"
BASE = os.environ.get("BASE_URL", "http://127.0.0.1:4173/")
SIZES = [(375, 812), (390, 844), (430, 932), (820, 1180), (1440, 900)]
results = []
faults = []


def check(condition, detail):
    if not condition:
        raise AssertionError(detail)


def snapshot(page, name):
    page.screenshot(path=str(OUT / (name + ".png")))


def layout(page):
    return page.evaluate("""() => ({
      scroll: document.documentElement.scrollWidth,
      view: document.documentElement.clientWidth,
      imageFailures: [...document.images].filter(i => i.complete && !i.naturalWidth).map(i=>i.src)
    })""")


def run_view(browser, w, h, catalog):
    context = browser.new_context(viewport={"width": w, "height": h}, is_mobile=w<600, has_touch=w<1000)
    page = context.new_page()
    page.set_default_timeout(6500)
    page.on("pageerror", lambda exc: faults.append(str(exc)))
    errors = []
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.url.startswith(BASE) and r.status>=400 else None)
    resp = page.goto(BASE, wait_until="networkidle")
    check(resp and resp.ok, "Homepage response must succeed")
    expect(page.locator(".collection-open")).to_have_count(len(catalog))
    state = layout(page)
    check(state["scroll"] <= state["view"] + 1, f"Home overflow {state}")
    check(not state["imageFailures"], f"Broken home previews {state}")
    snapshot(page, f"home-{w}x{h}")
    expect(page.locator(".collection-open a")).to_have_count(0)
    if w in (390,1440):
        page.locator(".collection").first.scroll_into_view_if_needed()
        snapshot(page, f"collection-{w}")
    counts = {}
    for key, products in catalog.items():
        opener = page.locator(f'.collection[data-id="{key}"] .collection-open')
        opener.scroll_into_view_if_needed()
        before = page.evaluate("scrollY")
        opener.focus()
        opener.press("Enter")
        gallery = page.locator('#gallery[data-phase="open"]')
        expect(gallery).to_be_visible()
        expect(gallery.get_by_role("button", name="Close collection")).to_be_focused()
        cards = gallery.locator(".gallery-product")
        expect(cards).to_have_count(len(products))
        for p in products:
            card = gallery.locator(f'.gallery-product[data-product-id="{p["id"]}"]')
            expect(card.locator("h3")).to_have_text(p["name"])
            if p.get("primaryShoppingUrl"):
                photo = card.locator('a.shop-photo')
                expect(photo).to_have_attribute("href", p["primaryShoppingUrl"])
                expect(photo).to_have_attribute("target", "_blank")
                check("noopener" in photo.get_attribute("rel").split(), "Missing noopener")
                check(bool(photo.get_attribute("aria-label")), "Missing accessible link name")
            if p.get("imageAsset") or p.get("editorialAsset"):
                image = card.locator("img")
                image.evaluate("img => img.decode()")
                check(image.evaluate("el=>el.naturalWidth>0"), f"Undecoded image {p['id']}")
        check(gallery.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), "Open gallery overflow")
        if w in (390,1440):
            snapshot(page,f"open-{key}-{w}")
        if w == 390:
            # Capture the real new browsing context while keeping QA independent
            # from retailer trackers, stock changes and regional network policy.
            for photo in gallery.locator("a.shop-photo").all():
                dest = photo.get_attribute("href")
                context.route(dest, lambda route: route.fulfill(status=200, content_type="text/html", body="<title>Destination captured</title>"))
                with page.expect_popup() as opening:
                    photo.click()
                popup = opening.value
                popup.wait_for_load_state()
                check(popup.url == dest, f"New tab destination mismatch for {dest}")
                popup.close()
                context.unroute(dest)
        counts[key] = cards.count()
        gallery.evaluate("el=>el.scrollTop=el.scrollHeight")
        check(page.evaluate("document.body.style.position==='fixed'"),"Background unlocked in gallery")
        page.keyboard.press("Escape")
        expect(page.locator("dialog#gallery")).not_to_be_visible()
        expect(opener).to_be_focused()
        restored = page.evaluate("scrollY")
        check(abs(restored-before)<=2, f"Scroll lost {before} to {restored}")
    for key in catalog:
        page.locator(f'[data-filter="{key}"]').click()
        expect(page.locator(".collection:visible")).to_have_count(1)
        expect(page.locator(".collection:visible")).to_have_attribute("data-id",key)
    page.locator('[data-filter="all"]').click()
    expect(page.locator(".collection:visible")).to_have_count(len(catalog))
    if w in (390,1440):
        for opener in page.locator(".collection-open").all():
            opener.scroll_into_view_if_needed()
            opener.locator("img").evaluate_all("images => Promise.all(images.map(img => img.decode()))")
        page.evaluate("scrollTo({top:0,behavior:'instant'})")
        Image.open(io.BytesIO(page.screenshot(full_page=True))).save(OUT/f"full-home-{w}.webp",quality=88)
    check(not errors,"Page resource failures "+str(errors))
    results.append({"viewport":[w,h],"productsOpened":counts,"homeOverflow":state["scroll"]-state["view"],"result":"passed"})
    context.close()


def recording(page, opener):
    session = page.context.new_cdp_session(page)
    marks = []
    with tempfile.TemporaryDirectory() as temp:
        def frame(data):
            session.send("Page.screencastFrameAck",{"sessionId":data["sessionId"]})
            dest=Path(temp)/f"frame-{len(marks):04}.jpg"
            dest.write_bytes(base64.b64decode(data["data"]))
            marks.append((data["metadata"]["timestamp"],dest))
        session.on("Page.screencastFrame",frame)
        session.send("Page.startScreencast", {"format":"jpeg","quality":83,"everyNthFrame":1})
        page.wait_for_timeout(160)
        opener.tap()
        expect(page.locator('#gallery[data-phase="open"]')).to_be_visible()
        page.wait_for_timeout(250)
        page.locator(".gallery-close").tap()
        expect(page.locator("#gallery")).not_to_be_visible()
        page.wait_for_timeout(200)
        session.send("Page.stopScreencast")
        check(len(marks)>=5, "Insufficient motion samples")
        concat=Path(temp)/"frames.txt"
        lines=[]
        for i,(t,dest) in enumerate(marks):
            duration = max(.008,marks[i+1][0]-t) if i<len(marks)-1 else .18
            lines.extend([f"file '{dest}'",f"duration {duration:.4f}"])
        lines.append(f"file '{marks[-1][1]}'")
        concat.write_text("\n".join(lines))
        subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-f","concat","-safe","0","-i",str(concat),
                        "-vf","fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2","-c:v","libx264","-pix_fmt","yuv420p",
                        "-movflags","+faststart",str(OUT/"collection-transition.mp4")],check=True)
        results.append({"capturedTransitionFrames":len(marks),"elapsedSeconds":round(marks[-1][0]-marks[0][0],2)})
    session.detach()


def scenarios(browser):
    context = browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
    page=context.new_page()
    page.set_default_timeout(6500)
    page.goto(BASE,wait_until="networkidle")
    first=page.locator('.collection-open').first
    first.scroll_into_view_if_needed()
    recording(page,first)
    first.evaluate("b=>{b.click(); b.click()}")
    expect(page.locator('#gallery[open]')).to_have_count(1)
    page.evaluate("document.querySelector('.gallery-close').click()")
    expect(page.locator("#gallery")).not_to_be_visible()
    first.click()
    page.set_viewport_size({"width":844,"height":390})
    expect(page.locator('#gallery[data-phase="open"]')).to_be_visible()
    page.go_back()
    expect(page.locator("#gallery")).not_to_be_visible()
    page.go_forward()
    expect(page.locator('#gallery[data-phase="open"]')).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator("#gallery")).not_to_be_visible()
    page.emulate_media(reduced_motion="reduce")
    first.evaluate("b=>b.click()")
    expect(page.locator('#gallery[data-phase="open"]')).to_be_visible()
    expect(page.locator(".gallery-flight")).to_have_count(0)
    page.keyboard.press("Escape")
    expect(page.locator("#gallery")).not_to_be_visible()
    # Distinguish the site's event handlers from browser/OS share and permission UI.
    page.evaluate("""Object.defineProperty(navigator,'share',{configurable:true,value: async d=>window.shared=d})""")
    page.locator("#share").click()
    check(page.evaluate("shared.title")== "My Wishlist", "Native sharing payload")
    page.evaluate("""() => { Object.defineProperty(navigator,'share',{value:undefined});
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>window.copied=t}}) }""")
    page.locator("#share").click()
    check(bool(page.evaluate("window.copied")), "Copy-link fallback")
    page.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('denied')}}})")
    page.locator("#share").click()
    expect(page.locator("#share-dialog")).to_be_visible()
    check(page.locator("#share-url").input_value()==page.evaluate("window.copied"),"Manual link fallback")
    page.locator("#dismiss-share").click()
    expect(page.locator('meta[property="og:title"]')).to_have_attribute("content","My Wishlist")
    preview=page.locator('meta[property="og:image"]').get_attribute("content")
    image=context.request.get(urljoin(BASE,preview))
    check(image.ok and image.headers["content-type"].startswith("image/"),"Open Graph image")
    results.append({"historyOrientationRapidTapsReducedMotion":"passed","shareBranchesSimulated":"passed","socialPreviewLocal":"passed"})
    context.close()


def main():
    OUT.mkdir(exist_ok=True)
    catalog={}
    for c in json.loads((ROOT/"data/collections.json").read_text()):
        catalog[c["id"]]=[p for p in json.loads((ROOT/"data"/c["file"]).read_text()) if p["status"]=="Confirmed"]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which("chromium"),args=["--no-sandbox","--disable-dev-shm-usage"])
        try:
            for w,h in SIZES:
                try:
                    run_view(browser,w,h,catalog)
                except Exception as exc:
                    faults.append(f"{w}x{h}: {exc}")
            try:
                scenarios(browser)
            except Exception as exc:
                faults.append(f"scenarios: {exc}")
        finally:
            version=browser.version
            browser.close()
    report={"engine":"Chromium "+version,"checks":results,"failures":faults}
    (OUT/"chromium-results.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))
    raise SystemExit(bool(faults))


if __name__=="__main__":
    main()
