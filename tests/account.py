"""Browser integration with simulated Auth and REST responses. No real messages."""
import json,os,shutil,time
from playwright.sync_api import sync_playwright
user=dict(id="308f79dd-ddcc-4ff0-88cc-524ced9d7a12",aud="authenticated",email="demo@example.test",app_metadata={},user_metadata={"display_name":"Alex"})
orders=[]
def api(route):
 r=route.request
 path=r.url.split("?")[0]
 def send(data,status=200):
  route.fulfill(status=status,json=data,headers={"Access-Control-Allow-Origin":"*","Access-Control-Expose-Headers":"*"})
 if r.method=="OPTIONS":
  route.fulfill(status=200,headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"GET,POST,PUT,OPTIONS"})
 elif path.endswith("/signup"):send(user)
 elif path.endswith("/token"):send(dict(access_token="mock",refresh_token="mock",expires_in=3600,expires_at=int(time.time())+3600,user=user,token_type="bearer"))
 elif path.endswith("/user"):
  if r.method=="PUT":user["user_metadata"]=r.post_data_json["data"]
  send(user)
 elif path.endswith("/logout"):send({})
 elif path.endswith("/demo_orders"):
  if r.method=="POST":
   data=r.post_data_json
   assert data["items"]=={"airpods-max":1}
   orders.append(dict(pickup=data["pickup"],created_at="2026-12-16T10:00:00Z",items=[dict(name="AirPods Max",slug="airpods-max",detail="Medianoche",qty=1,price=2199)]))
   send({},201)
  else:send(orders)
 else:send({},404)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which("chromium"),args=["--no-sandbox"])
 a=b.new_page()
 a.set_default_timeout(7000)
 a.route("https://*.supabase.co/**",api)
 a.on("pageerror",lambda e:print(e))
 a.goto(os.getenv("SHOP_URL","http://localhost:3102"),wait_until="networkidle")
 def click(s):a.get_by_role("button",name=s,exact=True).first.click()
 for w in [320,390,761,800,990,1121,1366]:
  a.set_viewport_size(dict(width=w,height=900))
  assert a.evaluate("document.body.scrollWidth")==w,w
 click("Mi cuenta")
 click("Crear cuenta")
 if os.getenv("CAPTURE"):a.screenshot(path="../Volta-cuenta.png")
 a.get_by_label("Nombre",exact=True).fill("Alex")
 a.get_by_label("Correo electrónico").fill(user["email"])
 a.get_by_label("Contraseña").fill("ejemplo-local")
 click("Crear cuenta")
 a.get_by_text("Revisa tu correo",exact=False).wait_for()
 a.get_by_label("Contraseña").fill("ejemplo-local")
 click("Iniciar sesión")
 a.get_by_label("Nombre",exact=True).fill("Paula")
 click("Guardar perfil")
 a.get_by_text("Perfil actualizado.").wait_for()
 click("Cerrar")
 click("Agregar AirPods Max")
 click("Continuar compra")
 assert a.locator('dialog input').input_value()=="Paula"
 click("Simular compra")
 a.get_by_text("sin cargos",exact=False).wait_for()
 click("Cerrar")
 a.reload(wait_until="networkidle")
 click("Mis pedidos")
 a.locator("dialog .order").wait_for()
 click("Cerrar")
 click("Mi cuenta")
 click("Cerrar sesión")
 a.get_by_text("Iniciar sesión",exact=True).wait_for()
 click("Cerrar")
 click("Mis pedidos")
 assert a.locator(".order").count()==0
 print("PASS")
