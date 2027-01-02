"""Use a private browser profile and local synthetic Drive to test offline recovery."""
import functools
import http.server
import hashlib
import json
import os
from pathlib import Path
import shutil
import threading
from playwright.sync_api import expect, sync_playwright

DOCS = Path(__file__).resolve().parents[1] / "docs"


class FixtureServer(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        # Only the test server injects a synthetic cloud transport. The app,
        # IndexedDB, service worker, PDF engine and photo viewer run normally.
        if self.path.partition("?")[0] != "/drive.mjs":
            return super().do_GET()
        shim = """
DriveStore.prototype.request=async function(){await window.fixtureUnexpectedRequest();throw Error("Unexpected real Drive request in synthetic fixture");};
DriveStore.prototype.connect=async function(){this.token='fixture';this.expires=Date.now()+3600000;this.root='fixture-root';};
DriveStore.prototype.list=async function(){return [];};
DriveStore.prototype.families=async function(){return [];};
DriveStore.prototype.reserve=async function(){return crypto.randomUUID();};
DriveStore.prototype.upload=async function(){return {id:crypto.randomUUID()};};
DriveStore.prototype.save=async function(data,remote,role,reserved){
 const id=remote?.id||reserved;await window.fixtureWrite(id,JSON.stringify(data));return {id,version:'1'};
};
DriveStore.prototype.load=async function(id){
 const data=JSON.parse(await window.fixtureRead(id));return {data,base:await digest(data),version:'1',etag:null};
};
"""
        data = (DOCS.joinpath("drive.mjs").read_text() + shim).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


def main():
    handler = functools.partial(FixtureServer, directory=str(DOCS))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    cloud = {}
    unexpected_requests = []
    with sync_playwright() as engine:
        chrome = os.environ.get("CHROME_BIN") or shutil.which("google-chrome") or shutil.which("chromium")
        browser = engine.chromium.launch(executable_path=chrome, args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        ctx.expose_function("fixtureWrite", lambda k,v: cloud.__setitem__(k,v))
        ctx.expose_function("fixtureRead", lambda k: cloud[k])
        ctx.expose_function("fixtureUnexpectedRequest", lambda: unexpected_requests.append(True))
        ctx.route("https://accounts.google.com/**", lambda route: route.abort())
        p = ctx.new_page()
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        button = lambda name: p.get_by_role("button", name=name, exact=True)
        p.goto(f"http://127.0.0.1:{server.server_port}/")
        p.evaluate("navigator.serviceWorker.ready.then(()=>true)")
        p.wait_for_function("!!navigator.serviceWorker.controller")
        button("新增家庭").click()
        # Current intake derives the household name from the confirmed pet.
        p.get_by_label("毛寶名字（必填）", exact=True).fill("Demo Cat")
        p.locator(".intake-pet select").select_option("cat")
        button("建立家庭・開始填寫").click()
        expect(p.get_by_role("heading", name="Demo Cat家", exact=True)).to_be_visible()
        expect(p.get_by_text("Demo Cat", exact=True).first).to_be_visible()
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        button("連接 Google Drive").click()
        # A valid configured OAuth client opens the connection in one click.
        expect(p.locator("#saveState")).to_contain_text("已同步至 Google Drive",timeout=15000)
        ctx.set_offline(True)
        button("預約與到府").click()
        button("編輯家庭資料").click()
        p.get_by_label("聯絡電話", exact=True).fill("0000000032")
        button("保存家庭基本資訊").click()
        expect(p.locator("#saveState")).to_contain_text("離線 · 已存本機")
        button("內部照片").click()
        p.locator("#photoFiles").set_input_files(str(DOCS/"assets"/"cat.png"))
        p.get_by_label("說明（可留白）").fill("private test caption")
        expect(p.locator("#saveState")).to_contain_text("離線 · 已存本機")
        p.reload(wait_until="domcontentloaded")
        expect(p.get_by_role("heading",name="Demo Cat家", exact=True)).to_be_visible()
        button("預約與到府").click()
        button("編輯家庭資料").click()
        expect(p.get_by_label("聯絡電話",exact=True)).to_have_value("0000000032")
        button("保存家庭基本資訊").click()
        button("內部照片").click()
        expect(p.get_by_label("說明（可留白）")).to_have_value("private test caption")
        button("放大照片 private test caption").click()
        expect(p.locator("#fullPhoto")).to_be_visible()
        # Verify the offline-reloaded original, not merely a thumbnail or dialog.
        actual_hash = p.locator("#fullPhoto").evaluate("""async img => {
          const bytes = await (await fetch(img.src)).arrayBuffer();
          return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
            b=>b.toString(16).padStart(2,'0')).join('');
        }""")
        assert actual_hash == hashlib.sha256((DOCS / "assets" / "cat.png").read_bytes()).hexdigest()
        p.get_by_label("關閉照片").click()
        button("A4 計畫書").click()
        button("產生／更新 A4 預覽").click()
        button("仍產生預覽").click()
        expect(p.locator(".preview img").first).to_be_visible()
        assert p.locator(".preview img").first.evaluate("async img => {await img.decode(); return img.naturalWidth > 0 && img.naturalHeight > 0;}")
        ctx.set_offline(False)
        expect(p.locator("#saveState")).to_contain_text("已同步至 Google Drive",timeout=20000)
        # Verify the same synthetic household, pet, phone and photo metadata.
        families = [json.loads(v) for v in cloud.values() if json.loads(v).get("name") == "Demo Cat家"]
        assert len(families) == 1, families
        household = families[0]
        assert household["contact"]["phone"] == "0000000032"
        assert [pet["name"] for pet in household["groups"]["cat"]["pets"]] == ["Demo Cat"]
        assert len(household["photos"]) == 1
        assert household["photos"][0]["caption"] == "private test caption"
        assert household["photos"][0]["driveId"]
        assert not unexpected_requests, unexpected_requests
        assert not errors,errors
        print("PASS 390px cat layout, local edits, original photo and caption, offline reload, PDF preview, automatic catch-up to synthetic Drive")
        browser.close()
    server.shutdown()


if __name__ == "__main__":
    main()
