"""Verify theme, language and cart continuity with a fresh browser profile."""
import os
import shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(color_scheme="dark")
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(os.getenv("SHOP_URL", "http://localhost:3100"), wait_until="networkidle")

    def click(name):
        page.get_by_role("button", name=name, exact=True).first.click()

    root = page.locator("html")
    expect(root).to_have_attribute("data-theme", "dark")
    click("EN")
    expect(root).to_have_attribute("lang", "en")
    for width in (320, 390, 760, 761, 940, 981, 1121, 1366):
        page.set_viewport_size({"width": width, "height": 920})
        assert page.evaluate("document.body.scrollWidth") == width, width
        assert page.locator(".search input").evaluate("n=>n.clientWidth") > 85, width
    if os.getenv("CAPTURE"):
        page.screenshot(path="docs/dark-en.jpg", quality=90)
    click("Use light mode")
    page.reload(wait_until="networkidle")
    expect(root).to_have_attribute("data-theme", "light")
    expect(root).to_have_attribute("lang", "en")
    page.get_by_role("searchbox").fill("iphone sage")
    expect(page.locator("article")).to_have_count(1)
    click("ES")
    expect(page.locator("article")).to_have_count(1)
    page.get_by_role("searchbox").fill("iphone salvia")
    click("Agregar iPhone 17")
    click("Cerrar")
    click("EN")
    page.get_by_role("link", name="iPhone 17", exact=True).click()
    expect(page.locator(".summary")).to_contain_text("Sage")
    click("Use dark mode")
    page.set_viewport_size({"width": 390, "height": 844})
    click("Cart")
    click("Continue to checkout")
    page.get_by_label("Pickup name").fill("Alex")
    click("Simulate purchase")
    click("Back to store")
    click("ES")
    click("Mis pedidos")
    expect(page.locator(".order")).to_contain_text("Verde salvia")
    assert not errors, errors
    browser.close()
    print("PASS")
