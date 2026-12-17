import os, shutil
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
 a=b.new_page()
 a.set_default_timeout(4000)
 a.on("pageerror",lambda e: print(e))
 a.goto(os.getenv("SHOP_URL","http://localhost:3100"),wait_until="networkidle")
 def click(s): a.get_by_role('button',name=s,exact=True).first.click()
 for w in [320,390,768,1366]:
  a.set_viewport_size(dict(width=w,height=940))
  assert a.evaluate("document.body.scrollWidth")==w,w
 click("Siguiente")
 a.get_by_role("link",name="Ver producto").click()
 a.wait_for_selector(".product")
 assert "iphone-17-salvia-256" in a.url
 for w in [320,390,768,1366]:
  a.set_viewport_size(dict(width=w,height=940))
  assert a.evaluate("document.body.scrollWidth")==w,w
 a.locator(".variants a").last.click()
 a.wait_for_url("**/*lavanda-512")
 a.locator(".variants a").first.click()
 a.wait_for_url("**/*salvia-256")
 click("Agregar al carrito")
 click("Sumar")
 click("Cerrar")
 click("Favorito iPhone 17")
 a.reload(wait_until="networkidle")
 click("Favoritos")
 assert 'iPhone 17' in a.locator("dialog").inner_text()
 click("Cerrar")
 click("Carrito")
 assert "7,198" in a.locator("dialog").inner_text(),a.locator('dialog').inner_text()
 click("Continuar compra")
 a.locator('dialog input').fill('Alex')
 click('Simular compra')
 assert 'sin cargos' in a.locator('dialog').inner_text()
 click('Cerrar')
 click("Mis pedidos")
 assert "7,198" in a.locator("dialog").inner_text()
 assert "Alex" not in a.locator("dialog").inner_text()
 click("Cerrar")
 a.get_by_role('searchbox').fill('MacBook')
 assert a.locator('article').count()==2
 a.get_by_role("link",name="Ofertas").click()
 a.get_by_role("heading",name="Ofertas").wait_for()
 assert a.locator('article').count()==4
 click("Audio")
 assert a.locator('article').count()==1
 print("PASS")
