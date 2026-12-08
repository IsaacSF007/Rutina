"""Smoke test de la app en un iPhone simulado. Uso: python3 tests/smoke.py [url]"""
import json, subprocess, sys, time, os, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
FIX = json.loads((ROOT / "tests" / "fixture.json").read_text())
SHOTS = ROOT / ".superpowers" / "shots"; SHOTS.mkdir(parents=True, exist_ok=True)
server = None
url = sys.argv[1] if len(sys.argv) > 1 else None
if not url:
    server = subprocess.Popen([sys.executable, "-m", "http.server", "8765", "-d", str(ROOT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8); url = "http://localhost:8765/"
fails = []
def check(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond: fails.append(msg)
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width":393,"height":852}, device_scale_factor=2, is_mobile=True, has_touch=True, timezone_id="America/Santo_Domingo", service_workers="block")
        page = ctx.new_page(); errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errs.append(m.text))
        page.clock.install(time="2026-12-08T22:00:00Z")
        page.goto(url)
        page.evaluate("f => { localStorage.setItem('gym-isaac-v2', JSON.stringify(f)); }", FIX)
        page.reload(); page.wait_for_timeout(400)
        h1 = page.locator("h1").first.inner_text()
        check("pull" in h1.lower(), f"Hoy muestra Pull como próximo (h1={h1!r})")
        body = page.locator("body").inner_text()
        check("esta semana" in body.lower() and "1 de 5" in body.lower(), "contador 'Esta semana 1 de 5'")
        page.screenshot(path=str(SHOTS / "hoy.png"))
        STEPS = os.environ.get("STEPS", "")
        if "3" in STEPS:
            page.locator("[data-act=pick][data-k='1']").click(); page.wait_for_timeout(300)
            lat = page.locator("article.card", has_text="Elevaciones laterales").first
            check(lat.locator(".bump").count() == 1, "badge 'Sube el peso' en elevaciones laterales")
            check(page.locator("#bodycard").count() == 1, "tarjeta de peso y cintura visible")
            page.fill("#bodycard #bw", "178"); page.fill("#bodycard #bc", "90")
            page.locator("#bodycard [data-act=body]").click(); page.wait_for_timeout(300)
            check(page.locator("#bodycard").count() == 0, "tarjeta desaparece al guardar")
            seen = []
            page.once("dialog", lambda d: (seen.append(d.message), d.dismiss()))
            page.fill("#in-press_hombro_maq-0-w", "400"); page.fill("#in-press_hombro_maq-0-r", "10")
            page.locator("button.ok[data-id=press_hombro_maq][data-i='0']").click(); page.wait_for_timeout(300)
            check(len(seen) == 1 and "400" in seen[0], f"pregunta antes de guardar un peso raro {seen}")
            check(page.locator("button.ok[data-id=press_hombro_maq][data-i='0'][aria-pressed=false]").count() == 1, "no guarda si cancelas")
        if "4" in STEPS:
            page.fill("#in-press_hombro_maq-0-w", "40"); page.fill("#in-press_hombro_maq-0-r", "10")
            page.locator("button.ok[data-id=press_hombro_maq][data-i='0']").click(); page.wait_for_timeout(600)
            check(page.locator("#tring").is_visible(), "anillo del descanso visible")
            page.screenshot(path=str(SHOTS / "timer.png"))
            page.locator(".tab[data-tab=progreso]").click(); page.wait_for_timeout(400); page.screenshot(path=str(SHOTS / "progreso.png"), full_page=True)
            page.locator(".tab[data-tab=guia]").click(); page.wait_for_timeout(400)
            check("creatina" not in page.locator("body").inner_text().lower(), "sin creatina en la guía")
        if "5" in STEPS:
            page.locator(".tab[data-tab=hoy]").click(); page.wait_for_timeout(300)
            page.locator("[data-act=pick][data-k='1']").click(); page.wait_for_timeout(300)
            page.locator("article.card", has_text="Elevaciones laterales").first.locator(".chead").click(); page.wait_for_timeout(300)
            check("sube" in page.locator("article.card.open .go").inner_text().lower(), "texto del ejercicio coincide con el badge")
            page.clock.fast_forward("48:00:00")
            page.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); page.wait_for_timeout(1200)
            eb = page.locator(".eyebrow").first.inner_text().lower()
            check("10 dic" in eb, f"al volver otro día la fecha se actualiza ({eb!r})")
        check(not errs, f"sin errores de consola {errs[:3]}")
        if "5" in STEPS:
            pg = ctx.new_page(); pg.route("**/logic.js", lambda r: r.abort())
            pg.goto(url); pg.wait_for_timeout(400)
            check("logic.js" in pg.locator("body").inner_text(), "sin logic.js muestra un aviso en vez de pantalla en blanco")
        b.close()
finally:
    if server: server.terminate()
sys.exit(1 if fails else 0)
