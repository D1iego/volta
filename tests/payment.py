"""Simulate the hosted checkout round trip without Stripe credentials."""
import os,shutil
from playwright.sync_api import sync_playwright
base=os.getenv("SHOP_URL","http://localhost:3103")
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which("chromium"),args=['--no-sandbox'])
 a=b.new_page(viewport={"width":390,"height":1050})
 a.set_default_timeout(5500)
 def click(label): a.get_by_role("button",name=label,exact=True).first.click()
 def api(route):
  if route.request.method=="GET":
   route.fulfill(json={"enabled":True})
   return
  data=route.request.post_data_json
  assert data['items']=={"airpods-max":1}
  assert data['pickup']=="Miraflores"
  if "session" in data:
   route.fulfill(json={"paid":result=="paid"})
  else:
   route.fulfill(json={"id":"cs_test_abc","url":"https://checkout.stripe.com/test"})
 a.route("**/api/checkout",api)
 a.route("https://checkout.stripe.com/**",lambda r:r.fulfill(content_type="text/html",body="<p>Simulated</p>"))
 a.goto(base,wait_until="networkidle")
 click("Agregar AirPods Max")
 for result in ["cancel","unpaid","paid"]:
  click("Continuar compra")
  a.locator("dialog input").fill("Alex")
  if os.getenv("CAPTURE") and result=="cancel":
   a.locator("dialog").screenshot(path="../Volta-checkout.png")
  click("Probar pago con Stripe")
  a.wait_for_url("https://checkout.stripe.com/test")
  a.goto(base+("/?volta=cancel" if result=="cancel" else "/?volta=ok&session=cs_test_abc"))
  if result=="cancel":
   a.get_by_text("Compra cancelada",exact=True).wait_for()
   click("Volver al carrito")
  elif result=="unpaid":
   a.get_by_text("Reintentar verificación").wait_for()
   click("Cerrar")
   click("Carrito")
  else:
   a.get_by_text("Pago de prueba confirmado",exact=True).wait_for()
   a.reload(wait_until="networkidle")
   click("Mis pedidos")
   assert a.locator(".order").count()==1
   click("Cerrar")
   click("Carrito")
   a.get_by_text("Tu carrito está vacío.",exact=False).wait_for()
 print("PASS")
